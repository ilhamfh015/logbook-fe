import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("proxy", () => {
  it("meloloskan /login tanpa sesi", () => {
    const res = proxy(request("/login"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("meloloskan halaman privat bila cookie sesi ada", () => {
    const res = proxy(request("/ringkasan", "LOGBOOK_SESSION=abc"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("mengalihkan halaman privat ke /login tanpa sesi", () => {
    const res = proxy(request("/atasan/tim"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });
});
