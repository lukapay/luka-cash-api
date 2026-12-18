import { afterEach, describe, expect, it, vi } from "vitest";
import { verificarTurnstile } from "../src/lib/turnstile";

const responde = (cuerpo: unknown, status = 200) => vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));

describe("verificarTurnstile (18-dic, rastreo automático)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sin secreto no pide nada (la API se publica antes que el widget)", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    expect(await verificarTurnstile(undefined, "1.2.3.4", "")).toEqual({ ok: true, omitido: "sin_secreto" });
    expect(f).not.toHaveBeenCalled();
  });
  it("con secreto y sin token, no pasa", async () => {
    expect(await verificarTurnstile("", "1.2.3.4", "s")).toEqual({ ok: false, motivo: "sin_token" });
  });
  it("token aceptado pasa y manda la IP", async () => {
    const f = responde({ success: true });
    expect(await verificarTurnstile("tok", "1.2.3.4", "s")).toEqual({ ok: true });
    expect(JSON.parse(String(f.mock.calls[0]![1]!.body))).toEqual({ secret: "s", response: "tok", remoteip: "1.2.3.4" });
  });
  it("token rechazado no pasa y dice por qué", async () => {
    responde({ success: false, "error-codes": ["invalid-input-response"] });
    expect(await verificarTurnstile("tok", null, "s")).toEqual({ ok: false, motivo: "invalid-input-response" });
  });
  it("si Cloudflare no responde, pasa y lo marca", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"));
    expect(await verificarTurnstile("tok", null, "s")).toEqual({ ok: true, omitido: "cloudflare_no_responde" });
    responde({}, 500);
    expect(await verificarTurnstile("tok", null, "s")).toEqual({ ok: true, omitido: "cloudflare_no_responde" });
  });
});
