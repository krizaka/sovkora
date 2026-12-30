import type { NextRequest } from "next/server";
import { backendToken } from "@/core/auth/backend-token";
import { upstreamFailure } from "@/core/server/bff-boundary";

export interface SseProxy {
  /** Gateway path after the base URL, e.g. `/api/v1/code`. */
  path: string;
  /** The JSON sent upstream, from the prompt, the model and the whole client body. */
  payload: (parts: {
    prompt: string;
    model: string | undefined;
    body: Record<string, unknown>;
  }) => Record<string, unknown>;
  /** How a failed call is named in the server log (`SSE <log>`); the client gets a log id only. */
  log: string;
}

/**
 * The BFF proxy of a token-streaming request, shared by the chat and code routes: validates the JSON and the prompt, requires the
 * session, forwards to the gateway with the session JWT as the bearer, and pipes the Server-Sent Events back without buffering.
 * Runs strictly server-side.
 */
export async function proxyEventStream(req: NextRequest, { path, payload, log }: SseProxy): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response("Invalid JSON payload", { status: 400 });
  }
  const prompt = body.prompt as string;
  const model = body.model as string | undefined;

  if (!prompt) {
    return new Response("Missing prompt parameter", { status: 400 });
  }

  const token = await backendToken(req);
  if (!token) {
    return new Response("Unauthorized: Missing active security context", {
      status: 401,
    });
  }

  const gatewayUrl = process.env.ROUTER_URL || process.env.GATEWAY_URL || "http://localhost:8080";

  try {
    const response = await fetch(`${gatewayUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(payload({ prompt, model, body })),
      signal: req.signal,
    });

    if (!response.ok) {
      return new Response(`Gateway stream error: ${response.statusText}`, {
        status: response.status,
      });
    }

    // Wrap the response body in a ReadableStream to stream chunks immediately without buffering
    const reader = response.body?.getReader();
    const stream = new ReadableStream({
      async pull(controller) {
        if (!reader) {
          controller.close();
          return;
        }
        try {
          const { done, value } = await reader.read();
          if (done) controller.close();
          else controller.enqueue(value);
        } catch (err) {
          controller.error(err);
        }
      },
      // The client left: free the upstream stream at once.
      async cancel(reason) {
        await reader?.cancel(reason);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no", // Prevent Nginx proxy buffering
      },
    });
  } catch (error: unknown) {
    return upstreamFailure(`SSE ${log} ${path}`, error);
  }
}
