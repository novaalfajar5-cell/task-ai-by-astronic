/**
 * Executor tool — Fase 1 Universal Skill Engine (proposal §3.3, §7.3).
 *
 * SATU-SATUNYA tempat tool dijalankan. Urutan pengaman (server-side):
 *  1. tool dikenal? (registry)
 *  2. skill pemilik tool AKTIF di percakapan ini? (isolasi skill)
 *  3. argumen valid terhadap skema kanonis? (validasi server)
 *  4. butuh approval? → token approval sekali pakai wajib valid
 *  5. jalankan dengan batas waktu 25 detik
 *  6. catat eksekusi (evaluator — tanpa isi pesan)
 *
 * Hasil tool selalu dibungkus marker "DATA, BUKAN INSTRUKSI" sebelum
 * dikembalikan ke model (lapis 3 pertahanan injection).
 */

import { getTool } from "./tools.js";
import { getSkill, SKILLS } from "./registry.js";
import { validateToolArgs } from "../model-adapter.js";
import { requiresApproval, verifyApprovalToken, createApprovalToken, approvalSummary, argsHash } from "../approval/policy.js";
import { checkConnectorLimits, recordConnectorRun } from "./connector-limits.js";
import { scanText, wrapToolResult } from "../security/injection.js";
import { pdfExtractToolImpl } from "./pdf-tool.js";
import { webSearchToolImpl } from "./web-search-tool.js";
import { spreadsheetAnalyzeToolImpl, spreadsheetCreateFileToolImpl } from "./spreadsheet-tool.js";
import { writingCreateDocxToolImpl, writingEditDocxToolImpl } from "./word-tool.js";
import { pptxCreateFileToolImpl } from "./pptx-tool.js";
import { GMAIL_TOOL_IMPLS } from "../connectors/gmail.js";
import { DRIVE_TOOL_IMPLS } from "../connectors/drive.js";
import { SHEETS_TOOL_IMPLS } from "../connectors/sheets.js";
import { DOCS_TOOL_IMPLS } from "../connectors/docs.js";
import { FORMS_TOOL_IMPLS } from "../connectors/forms.js";
import { NOTION_TOOL_IMPLS } from "../connectors/notion.js";
import { CALENDAR_TOOL_IMPLS } from "../connectors/calendar.js";
import { CODE_TOOL_IMPLS } from "../connectors/code.js";
import { recordExecution } from "./evaluator.js";

export const EXECUTOR_TIMEOUT_MS = 25_000;

// Timeout per tool: semua tool memakai EXECUTOR_TIMEOUT_MS (25 detik);
// tidak ada lagi pengecualian per-tool sejak Flux dihapus (30 Nov 2026).
export const TOOL_TIMEOUT_MS = {};
export function timeoutForTool(name) { return TOOL_TIMEOUT_MS[name] || EXECUTOR_TIMEOUT_MS; }

// Pesan error tool yang ramah (Bahasa Indonesia) — JANGAN tampilkan
// e.message mentah ke pengguna: bisa berisi teks teknis Inggris, stack
// trace, atau JSON mentah. Pesan ramah dari implementasi tool (sudah
// Bahasa Indonesia, tanpa penanda teknis) diteruskan apa adanya.
export function friendlyToolError(e) {
  const m = String((e && e.message) || e || "");
  if (/fetch failed|Failed to fetch|network|ECONN|ENOTFOUND|EAI_AGAIN|socket hang up/i.test(m)) return "Tidak bisa terhubung ke layanan. Coba lagi sebentar lagi.";
  if (/401|unauthorized/i.test(m)) return "Izin konektor sudah tidak berlaku. Hubungkan lagi konektormu.";
  if (/403|forbidden/i.test(m)) return "Akses ditolak oleh layanan. Periksa izin konektormu.";
  if (/404|not found/i.test(m)) return "Data yang dicari tidak ditemukan.";
  if (/429|too many requests/i.test(m)) return "Terlalu banyak permintaan. Coba lagi sebentar lagi.";
  if (/50[0-9]|bad gateway|service unavailable|gateway timeout/i.test(m)) return "Layanan sedang bermasalah. Coba lagi sebentar lagi.";
  if (/timeout|timed out/i.test(m)) return "Layanan terlalu lama merespons. Coba lagi sebentar lagi.";
  if (m && m.length <= 200 && !/(Error|Exception|undefined|null|TypeError|ReferenceError|SyntaxError| at |\.js:|https?:\/\/|^\s*\{)/.test(m)) return m;
  return "Terjadi kesalahan saat menjalankan aksi ini. Coba lagi sebentar lagi.";
}

export const TOOL_IMPLS = {
  "pdf.extract_text": pdfExtractToolImpl,
  "web.search": webSearchToolImpl,
  "spreadsheet.analyze": spreadsheetAnalyzeToolImpl,
  "spreadsheet.create_file": spreadsheetCreateFileToolImpl,
  "writing.create_docx": writingCreateDocxToolImpl,
  "writing.edit_docx": writingEditDocxToolImpl,
  "pptx.create_file": pptxCreateFileToolImpl,
  ...GMAIL_TOOL_IMPLS,
  ...DRIVE_TOOL_IMPLS,
  ...SHEETS_TOOL_IMPLS,
  ...DOCS_TOOL_IMPLS,
  ...FORMS_TOOL_IMPLS,
  ...NOTION_TOOL_IMPLS,
  ...CALENDAR_TOOL_IMPLS,
  ...CODE_TOOL_IMPLS,
};

/**
 * Jalankan satu pemanggilan tool.
 * @param {Object} opts
 * @param {string} opts.name - nama tool kanonis (mis. "pdf.extract_text")
 * @param {Object} [opts.args]
 * @param {Object} [opts.context] - { activeSkills: string[], files: [], parse?, model?, tier? }
 * @param {string} [opts.approvalToken] - token approval (untuk tool berisiko)
 * @returns {Promise<{ ok: boolean, result?: any, error?: string, approvalRequired?: Object }>}
 */
export async function executeTool({ name, args = {}, context = {}, approvalToken } = {}) {
  const started = Date.now();
  const tool = getTool(name);
  if (!tool) {
    return { ok: false, error: `tool "${name}" tidak dikenal` };
  }
  const skill = getSkill(tool.skill);
  const activeSkills = context.activeSkills || [];
  // Tool boleh dipakai bila ada skill AKTIF yang mengizinkannya — satu
  // tool kanonis bisa dipakai bersama oleh beberapa skill (mis.
  // web.search dipakai research dan web-search). Isolasi tetap berlaku:
  // skill yang tidak aktif tidak bisa memakai tool apa pun.
  const allowedByActive = SKILLS.filter(
    (s) => activeSkills.includes(s.name) && (s.allowedTools || []).includes(name)
  );
  if (!allowedByActive.length) {
    return {
      ok: false,
      error: `skill "${tool.skill}" tidak aktif di percakapan ini — tool tidak boleh dipakai`,
    };
  }
  // Skill yang dikreditkan = skill aktif BERPRIORITAS TERTINGGI (urutan
  // discovery) yang mengizinkan tool ini — supaya badge skill di UI
  // menunjukkan skill yang diminta pengguna (mis. research), bukan
  // sekadar pemilik tool (web-search).
  const validation = validateToolArgs(tool, args);
  if (!validation.ok) {
    recordExecution({ skill: tool.skill, tool: name, model: context.model || "", status: "error", latencyMs: Date.now() - started, errorReason: "validation" });
    return { ok: false, error: `parameter tidak valid: ${validation.errors.join("; ")}` };
  }
  // === ATURAN KERAS FAJAR (26 Nov): aksi konektor TIDAK PERNAH jalan
  // tanpa Izinkan eksplisit. Gerbang ini TIDAK tergantung pada
  // tool.requiresApproval — walau definisi tool diubah di masa depan,
  // tool konektor (punya field `connector`) tetap wajib token approval
  // sekali pakai untuk argumen persis. Tanpa token valid: DIBLOKIR,
  // impl TIDAK dipanggil, tidak ada jalur lain yang menjalankannya.
  // Pengecualian `approvalExempt: true` — sejak Flux dihapus (FAJAR,
  // 30 Nov 2026) TIDAK ADA lagi tool yang dikecualikan. SEMUA aktivitas
  // ekosistem Google (Gmail, Drive, Sheets, Docs, Forms, Notion,
  // Calendar — termasuk BACA agenda/data) tetap wajib pop Izinkan/Tolak,
  // supaya data pribadi pengguna aman.
  const isConnector = Boolean(tool.connector);
  // web.search ikut dibatasi walau bukan konektor (1 Des 2026):
  // kuota Tavily 1.000/bulan bersama semua pengguna. Approval TIDAK
  // berlaku untuk web.search — hanya batas anti-spam di sini.
  // Tanpa IP (konteks tes/mock) tidak bisa dibatasi per pengguna —
  // lewati saja; produksi selalu membawa IP dari request.
  const isLimited = isConnector || (name === "web.search" && Boolean(context.ip));
  if (isLimited) {
    // Batas anti-spam (cooldown + cap harian) diperiksa SEBELUM pop
    // izin diminta — aksi yang sudah kena batas tidak perlu pop izin.
    const ranThisRequest = context._connectorRan || (context._connectorRan = new Set());
    const limit = checkConnectorLimits({ ip: context.ip, tool: name, ranThisRequest });
    if (!limit.ok) {
      recordExecution({ skill: tool.skill, tool: name, model: context.model || "", status: "error", latencyMs: Date.now() - started, errorReason: "connector_limit" });
      return { ok: false, error: limit.message };
    }
  }
  if ((isConnector || requiresApproval(tool)) && !tool.approvalExempt) {
    const check = verifyApprovalToken(approvalToken, { skill: tool.skill, tool: name, args });
    if (!check.ok) {
      const { token, expiresAt } = createApprovalToken({ skill: tool.skill, tool: name, args });
      return {
        ok: false,
        approvalRequired: {
          skill: tool.skill,
          tool: name,
          args,
          summary: approvalSummary({ skill: skill ? skill.name : tool.skill, tool: name, args }),
          token,
          expiresAt,
        },
        error: `butuh persetujuan pengguna: ${check.reason}`,
      };
    }
  }
  const usedSkill =
    (context.activeSkills || []).find((n) => {
      const s = getSkill(n);
      return s && (s.allowedTools || []).includes(name);
    }) || tool.skill;
  const impl = TOOL_IMPLS[name];
  if (!impl) {
    return { ok: false, error: `tool "${name}" belum punya implementasi` };
  }
  // Pembatalan saat timeout (T2, 1 Des 2026): dulu withTimeout hanya
  // Promise.race — tool yang kehabisan waktu TETAP jalan di belakang
  // dan aksinya bisa terlanjur terjadi (email terkirim 2x, file ganda).
  // Sekarang impl menerima context.signal (AbortSignal): saat timeout,
  // signal di-abort supaya fetch ke layanan ikut dibatalkan. Impl yang
  // belum memakai signal tidak berubah perilakunya.
  const ctl = new AbortController();
  const toolContext = { ...context, signal: ctl.signal };
  try {
    let result = await withTimeout(impl(args, toolContext), timeoutForTool(name));
    const latencyMs = Date.now() - started;
    // Aksi konektor yang BERHASIL dicatat untuk batas anti-spam
    // (cooldown + cap harian). Yang gagal/diblokir tidak dihitung.
    // web.search ikut dicatat (1 Des 2026, kuota Tavily bersama) —
    // hanya bila ada IP (tanpa IP tidak bisa dibatasi per pengguna).
    if (isConnector || (name === "web.search" && Boolean(context.ip))) {
      recordConnectorRun({ ip: context.ip, tool: name });
      (context._connectorRan || (context._connectorRan = new Set())).add(name);
    }
    recordExecution({ skill: tool.skill, tool: name, model: context.model || "", status: "ok", latencyMs });
    // Gambar hasil tool (base64) TIDAK BOLEH sampai ke model — akan
    // menghabiskan kuota token Groq dan membengkakkan riwayat chat.
    // Dipisah ke imageCreated (dikumpulkan tool-loop, dikirim ke client
    // lewat respons (seperti images); teks yang dilihat model hanya
    // kalimat human-nya. `raw` juga dibersihkan dari base64 supaya
    // tidak bocor lewat jalur lain.
    let imageCreated = null;
    let resultText;
    if (result && typeof result === "object" && typeof result.imageDataUri === "string" && result.imageDataUri) {
      const imageId = "img-" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      imageCreated = {
        id: imageId,
        dataUri: result.imageDataUri,
        caption: String(result.caption || "Gambar hasil AI").slice(0, 160),
      };
      resultText = String(result.human || "Gambarnya udah jadi.");
      result = { ...result, imageDataUri: "[gambar disembunyikan dari teks]" };
    } else {
      resultText = typeof result === "string" ? result : JSON.stringify(result);
    }
    // Hasil tool dibungkus sebagai DATA (lapis 3). Kalau hasil mengandung
    // pola injection, catat di audit (evaluator) — model tetap menerima
    // hasilnya, tapi dengan peringatan eksplisit di pembungkus.
    const scan = scanText(resultText);
    if (scan.flagged) {
      recordExecution({ skill: tool.skill, tool: name, model: context.model || "", status: "ok", latencyMs, injectionFlagged: true });
    }
    return { ok: true, result: wrapToolResult(name, resultText), raw: result, skill: usedSkill, ...(imageCreated ? { imageCreated } : {}) };
  } catch (e) {
    const latencyMs = Date.now() - started;
    const isTimeout = e && e.message === "TOOL_TIMEOUT";
    // Batalkan kerja yang tertinggal saat timeout (T2) — tanpa ini,
    // fetch yang masih berjalan bisa menyelesaikan aksinya setelah
    // tool dilaporkan gagal (duplikat).
    if (isTimeout) {
      try { ctl.abort(); } catch (_) {}
    }
    recordExecution({ skill: tool.skill, tool: name, model: context.model || "", status: isTimeout ? "timeout" : "error", latencyMs, errorReason: isTimeout ? "timeout" : "impl_error" });
    // Timeout pada tool konektor (outbound) JANGAN dilaporkan sebagai
    // "gagal" definitif (T2): aksinya mungkin sudah jalan di layanan,
    // mungkin juga belum — model harus menyuruh pengguna mengecek dulu
    // sebelum mengulang, supaya tidak duplikat.
    if (isTimeout && isConnector) {
      return { ok: false, error: "Waktu habis saat menjalankan aksi ini — aksinya mungkin sudah jalan di layanan, mungkin juga belum. Cek dulu di layanan sebelum mengulang, supaya tidak duplikat." };
    }
    return { ok: false, error: isTimeout ? ("tool kehabisan waktu (" + Math.round(timeoutForTool(name) / 1000) + " detik)") : friendlyToolError(e) };
  }
}

// Batas waktu tool (25 detik). Timer HARUS dibersihkan setelah promise
// selesai/gagal — tanpa clearTimeout, timer yang sudah tidak dibutuhkan
// menahan event loop sampai 25 detik (timer leak: proses/test lambat
// keluar walau tool sudah selesai dalam milidetik).
export function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("TOOL_TIMEOUT")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
