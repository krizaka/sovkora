/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/v1/[...path]/route";
import { UNSAFE_SEGMENTS, expectHiddenFailure, upstreamDown } from "@/__tests__/helpers/bff-proxy";

jest.mock("@/core/auth/backend-token", () => ({ backendToken: jest.fn().mockResolvedValue("u1") }));

const get = (path: string[]) => GET(new NextRequest("http://web/api/v1/x"), { params: Promise.resolve({ path }) });

describe("BFF proxy: path segments", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue(new Response("{}", { status: 200 })) as never;
  });

  it.each(UNSAFE_SEGMENTS.map((path) => [path]))("refuses %j with a 400 and never calls the edge", async (path) => {
    const res = await get(path);
    expect(res.status).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("still forwards a plain path", async () => {
    const res = await get(["jobs", "j-1"]);
    expect(res.status).toBe(200);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe("http://localhost:8088/api/v1/jobs/j-1");
  });
});

describe("BFF proxy: errors to the client", () => {
  it("hides the internal message and gives a log id", async () => {
    upstreamDown();
    await expectHiddenFailure(() => get(["jobs"]));
  });
});
