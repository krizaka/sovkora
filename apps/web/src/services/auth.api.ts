/**
 * @file auth.api.ts
 * @description Stateless outbound adapter for authentication operations.
 * Extracts network logic previously inlined inside `RegisterForm.tsx` and `verify/page.tsx`.
 */

import { z } from "zod";

// ── Types ────────────────────────────────────────────────────────────────────

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  language: string;
}

/** The identity service explains a refused password in `{ error }`; anything else (a rate limit, an outage) has no words for a person. */
async function refusalOf(response: Response): Promise<string | undefined> {
  if (response.status !== 400) {
    return undefined;
  }
  const body: unknown = await response.json().catch(() => null);
  return z.object({ error: z.string().min(1) }).safeParse(body).data?.error;
}

/**
 * Stateless adapter exposing authentication network operations.
 */
export const AuthApi = {
  /**
   * Submits a new user registration to the BFF REST proxy.
   *
   * @param payload - The registration form data.
   * @returns The parsed response data from the server.
   * @throws An error object with `status` and `error` fields on failure.
   */
  register: async (payload: RegisterPayload): Promise<unknown> => {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      const error = new Error(data.error || `Registration failed with status ${response.status}`);
      (error as Error & { status: number }).status = response.status;
      throw error;
    }

    return data;
  },

  /**
   * Verifies an email activation token via the unauthenticated BFF REST proxy
   * (`POST /api/auth/verify` → Router `/api/v1/auth/verify`).
   *
   * @param token - The verification token string.
   * @returns `true` if verification succeeded.
   * @throws {Error} If the token is invalid, expired, or the request fails.
   */
  verifyEmail: async (token: string): Promise<boolean> => {
    const response = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });

    if (!response.ok) {
      throw new Error("Invalid or expired verification token.");
    }

    return true;
  },

  /**
   * Asks for the reset e-mail, without a session (`POST /api/auth/forgot`).
   *
   * @returns whether the request is accepted, with the service's words when it explained its refusal.
   * @throws when the request does not reach the site.
   */
  forgotPassword: async (email: string): Promise<{ accepted: boolean; refusal?: string }> => {
    const response = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    return response.ok ? { accepted: true } : { accepted: false, refusal: await refusalOf(response) };
  },

  /**
   * Sets a new password with the token of the reset e-mail, without a session (`POST /api/auth/reset`).
   *
   * @returns whether it is changed, with the service's words when it explained its refusal.
   * @throws when the request does not reach the site.
   */
  resetPassword: async (token: string, newPassword: string): Promise<{ changed: boolean; refusal?: string }> => {
    const response = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    return response.ok ? { changed: true } : { changed: false, refusal: await refusalOf(response) };
  },
} as const;
