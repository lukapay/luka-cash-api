import { describe, expect, it } from "vitest";
import { app } from "../src/app";

describe("IPs bloqueadas", () => {
  it("responde 403 a la IP del ataque del 18-dic", async () => {
    const r = await app.request("/health", { headers: { "x-real-ip": "144.22.187.219" } });
    expect(r.status).toBe(403);
  });
});
