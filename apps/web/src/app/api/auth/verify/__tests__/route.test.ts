/** @jest-environment node */
import { POST } from "@/app/api/auth/verify/route";
import { expectHiddenFailure, upstreamDown } from "@/__tests__/helpers/bff-proxy";

describe("BFF verify proxy: errors to the client", () => {
  it("hides the internal message and gives a log id", async () => {
    upstreamDown();
    const verify = () => POST(new Request("http://web/api/auth/verify", { method: "POST", body: '{"token":"t"}' }));
    await expectHiddenFailure(verify, 502);
  });
});
