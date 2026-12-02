import { stableStringify } from "../approval/policy.js";

/**
 * Tool loop server-side — Fase 1 Universal Skill Engine (proposal §3.3).
 *
 * Pola: model minta tool → server validasi + jalankan (executor) →
 * hasil dikirim balik ke model → model menjawab. Maksimal 5 langkah
 * per request; setelah itu loop berhenti dengan pesan sopan.
 *
 * Loop ini provider-agnostik: pemanggil menyuntikkan dua fungsi:
 *  - callModel(conversation) -> { text, toolCalls: [{ id?, name, args }], modelParts? }
 *  - appendResults(conversation, modelParts, toolCalls, results) -> conversation baru
 * (Groq dan Gemini punya implementasi masing-masing di adapters/.)
 */

export const TOOL_LOOP_MAX_STEPS = 5;

// Batas tool call per langkah (T6, 1 Des 2026): maxSteps hanya membatasi
// JUMLAH langkah — satu langkah bisa membawa 30 tool call sekaligus
// dan semuanya dieksekusi (30x web.search = 30x kuota Tavily).
// Kelebihan TIDAK dieksekusi; model diberi tahu supaya meminta lagi
// dengan lebih sedikit langkah.
export const TOOL_LOOP_MAX_CALLS_PER_STEP = 5;

export const TOOL_LOOP_TOO_MANY_STEPS_TEXT =
  "Aku sudah mencoba beberapa langkah untuk menyelesaikan permintaanmu, tapi belum selesai. Coba persempit permintaannya, ya.";

// Aturan keras FAJAR (26 Nov): aksi konektor tanpa Izinkan DIBLOKIR —
// pesan penolakan menyebut aksi yang diblokir + alasannya (izin belum
// diberikan), dan menegaskan tidak ada data yang diakses/diubah.
export const TOOL_LOOP_DENIED_TEXT =
  "Baik, aksi itu diblokir — aku tidak melanjutkannya tanpa izinmu, dan tidak ada data yang diakses atau diubah. Kalau kamu berubah pikiran, kirim lagi permintaannya.";

function deniedText(approval) {
  const tool = (approval && approval.tool) || "";
  if (!tool) return TOOL_LOOP_DENIED_TEXT;
  return `Baik — aksi "${tool}" diblokir: aku tidak melanjutkannya tanpa izinmu, dan tidak ada data yang diakses atau diubah. Kalau kamu berubah pikiran, kirim lagi permintaannya.`;
}

/**
 * @param {Object} opts
 * @param {Array} opts.conversation - riwayat percakapan (format provider)
 * @param {Function} opts.callModel - async (conversation) => { text, toolCalls, modelParts }
 * @param {Function} opts.appendResults - (conversation, modelParts, toolCalls, results) => conversation
 * @param {Function} opts.executeTool - async ({ name, args, approvalToken }) => hasil executor
 * @param {Function} [opts.onApprovalRequired] - (approvalRequired) => Promise<{ token } | null>
 *   Dipanggil saat executor meminta approval. Mengembalikan token yang
 *   disetujui pengguna, atau null kalau pengguna menolak.
 * @param {number} [opts.maxSteps]
 * @param {Array} [opts.completed] - aksi yang sudah dieksekusi di request
 *   sebelumnya (resume multi-aksi, 1 Des 2026): [{ tool, args, result, imageCreated? }]
 * @returns {Promise<{ text, skillsUsed: string[], images: Array, sources: Array, steps: number, done: boolean, truncated?: boolean, approvalDenied?: boolean, completed: Array }>}
 */
export async function runToolLoop({
  conversation,
  callModel,
  appendResults,
  executeTool,
  onApprovalRequired,
  maxSteps = TOOL_LOOP_MAX_STEPS,
  completed = [],
}) {
  const skillsUsed = new Set();
  const images = [];
  // Sumber web (chip sumber ala ChatGPT, 30 Nov 2026): hasil tool
  // web.search dikumpulkan di sini (judul + URL, tanpa duplikat, maks 6)
  // lalu dikirim ke client lewat respons — BUKAN lewat teks model.
  const sources = [];
  const seenSourceUrls = new Set();
  let conv = conversation;
  // Resume multi-aksi (1 Des 2026): aksi yang sudah dieksekusi di
  // request sebelumnya (disetujui lewat pop Izinkan) dikirim balik
  // client sebagai `completed` dan diputar ulang ke percakapan —
  // model melanjutkan dari sana, BUKAN mengulang dari awal.
  // Tanpa ini, tiap resend me-restart loop: model meminta aksi
  // pertama lagi, token yang dibawa tidak cocok, pop muncul lagi,
  // dan aksi pertama dieksekusi BERULANG (duplikat).
  const completedActions = [];
  const completedKey = (tool, args) => `${tool}::${stableStringify(args || {})}`;
  const findCompleted = (tool, args) => {
    const k = completedKey(tool, args);
    return completedActions.find((a) => completedKey(a.tool, a.args) === k) || null;
  };
  if (Array.isArray(completed) && completed.length) {
    const replayCalls = completed.map((c, i) => ({ id: `resume-${i}`, name: c.tool, args: c.args || {} }));
    const replayResults = completed.map((c, i) => ({ call: replayCalls[i], result: c.result || "" }));
    conv = appendResults(conv, null, replayCalls, replayResults);
    for (const c of completed) {
      if (!c || !c.tool) continue;
      completedActions.push({ tool: c.tool, args: c.args || {}, result: c.result || "", ...(c.imageCreated ? { imageCreated: c.imageCreated } : {}) });
      skillsUsed.add(String(c.tool).split(".")[0]);
      if (c.imageCreated) images.push(c.imageCreated);
    }
  }
  let lastText = "";
  for (let step = 1; step <= maxSteps; step++) {
    const resp = await callModel(conv);
    lastText = resp.text || "";
    const allCalls = resp.toolCalls || [];
    if (allCalls.length === 0) {
      return { text: lastText, skillsUsed: [...skillsUsed], images, sources, steps: step, done: true, completed: completedActions };
    }
    // Batas per langkah (T6): hanya 5 pertama yang dijalankan; sisanya
    // dikembalikan sebagai hasil "tidak dijalankan" supaya model tahu
    // dan bisa meminta lagi dengan lebih sedikit tool sekaligus.
    const toolCalls = allCalls.slice(0, TOOL_LOOP_MAX_CALLS_PER_STEP);
    const skippedCalls = allCalls.slice(TOOL_LOOP_MAX_CALLS_PER_STEP);
    const results = [];
    let denied = false;
    let deniedApproval = null;
    for (const call of toolCalls) {
      // Anti-duplikat (1 Des 2026): model meminta lagi aksi yang sudah
      // selesai (tool + argumen persis sama) — kembalikan hasil simpanan
      // TANPA mengeksekusi ulang dan TANPA pop Izinkan baru.
      const done = findCompleted(call.name, call.args || {});
      if (done) {
        results.push({ call, result: done.result });
        continue;
      }
      let usedArgs = call.args || {};
      let res = await executeTool({ name: call.name, args: call.args || {} });
      if (res.approvalRequired) {
        deniedApproval = res.approvalRequired;
        const approved = onApprovalRequired
          ? await onApprovalRequired(res.approvalRequired)
          : null;
        if (!approved || !approved.token) {
          denied = true;
          break;
        }
        // Eksekusi ulang memakai ARGUMEN YANG DISETUJUI (approved.args),
        // bukan argumen hasil regenerasi model: retry di client
        // menjalankan ulang model dari awal, dan model menulis ulang
        // argumennya (mis. argumen tool yang ditulis ulang model). Token approval
        // terikat ke hash argumen persis yang disetujui — argumen baru
        // selalu gagal verifikasi ("parameter berubah setelah disetujui"),
        // tool mengembalikan kegagalan, lalu model bilang ke pengguna
        // bahwa izin masih dibutuhkan padahal Izinkan sudah diklik
        // (bug 29 Nov 15:15, gambar kopi+buku). Argumen yang disetujui
        // adalah persis yang tampil di pop dan disetujui pengguna;
        // executor tetap memverifikasi hash-nya, jadi argumen yang
        // diubah/dipalsukan tetap ditolak (fail-closed).
        res = await executeTool({
          name: call.name,
          args: (approved && approved.args) || call.args || {},
          approvalToken: approved.token,
        });
        usedArgs = (approved && approved.args) || call.args || {};
        // Eksekusi ulang pun bisa mengembalikan approvalRequired lagi
        // (mis. token sudah kedaluwarsa saat retry): kembalikan ke
        // client sebagai approvalDenied dengan token BARU supaya pop
        // Izinkan muncul lagi — JANGAN beri kegagalan ke model,
        // karena model akan bilang ke pengguna bahwa izin masih
        // dibutuhkan padahal belum ada pop kedua (30 Nov 2026).
        if (res.approvalRequired) {
          denied = true;
          deniedApproval = res.approvalRequired;
          break;
        }
      }
      if (res.ok) {
        // Nama skill dari executor (definisi tool); fallback ke prefix
        // nama tool kalau executor-nya mock tanpa field skill.
        skillsUsed.add(res.skill || call.name.split(".")[0]);
        completedActions.push({ tool: call.name, args: usedArgs, result: res.result, ...(res.imageCreated ? { imageCreated: res.imageCreated } : {}) });
        if (res.imageCreated) images.push(res.imageCreated);
        // Kumpulkan sumber web.search untuk chip sumber di client.
        // Executor asli mengembalikan hasil tool sebagai TEKS di
        // res.result (wrapToolResult, untuk dibaca model) dan objek
        // aslinya di res.raw — baca dari res.raw dulu (bug 1 Des 2026:
        // baca res.result.results selalu gagal karena result itu string,
        // jadi chip sumber tidak pernah muncul di HP).
        const rawResults = (res.raw && Array.isArray(res.raw.results))
          ? res.raw.results
          : (res.result && Array.isArray(res.result.results) ? res.result.results : null);
        if (call.name === "web.search" && rawResults) {
          for (const r of rawResults) {
            const u = String((r && r.url) || "").trim();
            if (!u || seenSourceUrls.has(u)) continue;
            seenSourceUrls.add(u);
            if (sources.length < 6) sources.push({ t: String((r && r.title) || u).slice(0, 120), u });
          }
        }
        results.push({ call, result: res.result });
      } else {
        results.push({ call, result: `Tool ${call.name} gagal: ${res.error || "error tidak diketahui"}` });
      }
    }
    if (denied) {
      return { text: deniedText(deniedApproval), skillsUsed: [...skillsUsed], images, sources, steps: step, done: true, approvalDenied: true, approvalRequired: deniedApproval, completed: completedActions };
    }
    // Hasil untuk tool call yang dilewati batas per langkah (T6) —
    // model melihatnya sebagai hasil tool biasa dan bisa menyesuaikan.
    for (const call of skippedCalls) {
      results.push({ call, result: `Tool ${call.name} tidak dijalankan: batas ${TOOL_LOOP_MAX_CALLS_PER_STEP} pemanggilan tool per langkah — minta lagi dengan lebih sedikit tool sekaligus.` });
    }
    conv = appendResults(conv, resp.modelParts, [...toolCalls, ...skippedCalls], results);
  }
  return { text: lastText || TOOL_LOOP_TOO_MANY_STEPS_TEXT, skillsUsed: [...skillsUsed], images, sources, steps: maxSteps, done: false, truncated: true, completed: completedActions };
}
