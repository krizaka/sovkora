/** @jest-environment node */
import { clientIp, namingVisitor } from "@/core/server/visitor-address";

const read = new Headers({ "do-connecting-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" });
const written = new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" });

describe("the visitor's address", () => {
  it("gives the address the hosting's edge read, never the one the visitor wrote", () => {
    expect(clientIp(read, true)).toBe("203.0.113.9");
    expect(clientIp(written, true)).toBeNull();
  });

  it("locally, where no edge reads it, gives the first hop", () => {
    expect(clientIp(written, false)).toBe("198.51.100.1");
    expect(clientIp(new Headers(), false)).toBe("127.0.0.1");
  });

  it("names the visitor in the header the services read, and nobody when it is not known", () => {
    expect(namingVisitor(read)).toEqual({ "X-Forwarded-For": "203.0.113.9" });
    const mode = jest.replaceProperty(process, "env", { ...process.env, NODE_ENV: "production" });
    expect(namingVisitor(written)).toEqual({});
    mode.restore();
  });
});
