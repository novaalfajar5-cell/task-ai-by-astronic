/**
 * Evaluator — Fase 1 Universal Skill Engine (proposal §3.6).
 *
 * Mencatat setiap eksekusi tool ke log server (console.log JSON) TANPA
 * isi pesan pengguna dan TANPA isi hasil tool — hanya metadata:
 * skill, tool, model, status, latensi, dan alasan error.
 * Log ini dipakai untuk mengukur kualitas dan keandalan skill antar
 * model, dan untuk audit keamanan (Sentinel).
 */

export function recordExecution({ skill, tool, model, status, latencyMs, errorReason, injectionFlagged } = {}) {
  const entry = {
    skill_exec: true,
    skill: skill || "",
    tool: tool || "",
    model: model || "",
    status: status || "ok",
    latency_ms: latencyMs || 0,
    ...(errorReason ? { error_reason: errorReason } : {}),
    ...(injectionFlagged ? { injection_flagged: true } : {}),
  };
  try {
    console.log(JSON.stringify(entry));
  } catch (_) {}
  return entry;
}
