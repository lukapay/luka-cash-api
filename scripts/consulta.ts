// Consultas fijas de SOLO LECTURA a la base de producción, para revisar abuso y seguridad.
// Corre en el droplet desde el workflow "consulta" (CONSULTA y HORAS por entorno); imprime JSON por stdout.
// El workflow lo cifra con deploy/consulta.pub.pem antes de guardarlo: este repo es público y nada en claro
// puede ir al log. Aquí no se escribe nada: la transacción se abre en modo read only.
import { closeDb, sql } from "../src/db";

process.env["DATABASE_POOL_MAX"] = "1";

const CONSULTAS = ["codigos", "eventos", "por_ip"] as const;
type Consulta = (typeof CONSULTAS)[number];

const consulta = process.env["CONSULTA"] as Consulta;
const horas = Number(process.env["HORAS"] ?? "24");
if (!CONSULTAS.includes(consulta)) throw new Error(`CONSULTA debe ser una de: ${CONSULTAS.join(", ")}`);
if (!Number.isInteger(horas) || horas < 1 || horas > 720) throw new Error("HORAS debe ser un entero entre 1 y 720");

try {
  const filas = await sql().begin(async (tx) => {
    await tx`set transaction read only`;
    const desde = new Date(Date.now() - horas * 3600_000);
    if (consulta === "codigos") {
      // Cada código emitido con su correo, y la IP del evento codigo_enviado más cercano (mismo segundo).
      return tx`
        select c.created_at, c.email, c.proposito, c.usado_at is not null as usado, c.intentos, e.ip
        from luka_cash.luka_cash_codes c
        left join lateral (
          select ip from luka_cash.luka_cash_events
          where tipo = 'codigo_enviado' and created_at between c.created_at and c.created_at + interval '30 seconds'
          order by created_at limit 1
        ) e on true
        where c.created_at >= ${desde}
        order by c.created_at desc
        limit 500`;
    }
    if (consulta === "eventos") {
      return tx`
        select created_at, tipo, ip, affiliation_id, detalle->>'proposito' as proposito, detalle->>'motivo' as motivo
        from luka_cash.luka_cash_events
        where created_at >= ${desde}
        order by created_at desc
        limit 2000`;
    }
    return tx`
      select ip, tipo, count(*)::int as n, min(created_at) as primero, max(created_at) as ultimo
      from luka_cash.luka_cash_events
      where created_at >= ${desde}
      group by ip, tipo
      order by n desc
      limit 500`;
  });
  process.stdout.write(JSON.stringify({ consulta, horas, generado: new Date().toISOString(), filas }, null, 2));
} finally {
  await closeDb();
}
