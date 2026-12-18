/**
 * Anti-robots (Cloudflare Turnstile) para los formularios públicos: pedir código y registrar interesados.
 * 18-dic-2026, rastreo automático (owner: "Sí, prepáralo"). Se enciende solo cuando existe TURNSTILE_SECRET en
 * /etc/luka-cash/env: sin ella todo sigue como antes, para que la API pueda publicarse antes que la web lleve el widget.
 * Encendido: token ausente o rechazado → no pasa. Si Cloudflare no responde, pasa y queda la traza (un robot no puede
 * provocar esa caída, y dejar a los clientes sin entrar sería peor que el robot).
 */
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type ResultadoTurnstile = { ok: true; omitido?: "sin_secreto" | "cloudflare_no_responde" } | { ok: false; motivo: string };

export async function verificarTurnstile(token: unknown, ip: string | null, secreto = process.env["TURNSTILE_SECRET"]): Promise<ResultadoTurnstile> {
  if (!secreto) return { ok: true, omitido: "sin_secreto" };
  const t = typeof token === "string" ? token.trim() : "";
  if (!t || t.length > 2048) return { ok: false, motivo: "sin_token" };
  try {
    const res = await fetch(SITEVERIFY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: secreto, response: t, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ok: true, omitido: "cloudflare_no_responde" };
    const d = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    return d.success === true ? { ok: true } : { ok: false, motivo: (d["error-codes"] ?? []).join(",") || "rechazado" };
  } catch {
    return { ok: true, omitido: "cloudflare_no_responde" };
  }
}
