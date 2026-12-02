// Task AI — Konektor "code": baca file repo GitHub publik + jalankan kode JS/Python.
// Dibangun 29 Nov 2026 (tool eksekusi "no. 2", bagian 2 dari 2).
//
// DUA tool, keduanya milik skill "coding", keduanya butuh klik Izinkan
// (risk high, requiresApproval true — lihat connector-tools.js):
//   github.read_file — baca SATU file dari repo GitHub PUBLIK lewat URL
//     yang ditempel pengguna (github.com/.../blob/... atau
//     raw.githubusercontent.com langsung). Tanpa token, tanpa akses
//     privat. URL di luar kedua host itu DITOLAK.
//   code.execute — jalankan kode JavaScript atau Python lewat Piston API
//     publik (POST https://emkc.org/api/v2/piston/execute, gratis,
//     tanpa key, tanpa SLA). Hasil ditampilkan apa adanya.
//
// LARANGAN KERAS (RCE): kode pengguna TIDAK PERNAH dijalankan di server
// Vercel Task AI. File ini TIDAK memakai child_process, eval, Function,
// atau modul vm — dan tidak boleh ditambah di kemudian hari. Satu-satunya
// jalur eksekusi adalah POST ke Piston; server hanya meneruskan source +
// stdin + args, lalu menampilkan hasilnya. Jangan pernah mengirim secret
// atau environment variable apa pun ke Piston.
//
// PRIVASI: github.read_file fetch TANPA header Authorization apa pun
// (publik saja); code.execute hanya mengirim source + stdin + args.

export const PISTON_URL = "https://emkc.org/api/v2/piston/execute";
export const GITHUB_RAW_HOST = "raw.githubusercontent.com";

// Batas: file GitHub maks ~100 KB teks; output eksekusi maks ~10 KB;
// eksekusi maks 10 detik per run; source maks 20.000 karakter.
export const MAX_FILE_CHARS = 100 * 1024;
export const MAX_OUTPUT_CHARS = 10 * 1024;
export const CODE_TIMEOUT_MS = 10_000;
export const MAX_SOURCE_CHARS = 20_000;
export const MAX_STDIN_CHARS = 5_000;

const PISTON_FILE_NAMES = { javascript: "main.js", python: "main.py" };

// Tipe konten yang jelas-jelas BUKAN teks/kode — ditolak tanpa dibaca.
const BINARY_CONTENT_TYPES = [
  /^image\//i,
  /^video\//i,
  /^audio\//i,
  /^font\//i,
  /^application\/octet-stream/i,
  /^application\/zip/i,
  /^application\/x-(gzip|tar|7z-compressed|rar-compressed)/i,
  /^application\/pdf/i,
  /^application\/vnd\./i,
];

function isBinaryContentType(contentType) {
  const ct = String(contentType || "");
  return BINARY_CONTENT_TYPES.some((re) => re.test(ct));
}

/**
 * Ubah URL file GitHub yang ditempel pengguna menjadi URL raw.
 * Terima:
 *   https://github.com/<owner>/<repo>/blob/<branch>/<path...>
 *   https://raw.githubusercontent.com/<owner>/<repo>/<branch>/<path...>
 * Selain itu (termasuk URL repo tanpa /blob/, URL privat, dan host lain)
 * DITOLAK dengan pesan jujur.
 * @returns {{ rawUrl: string, owner: string, repo: string, branch: string, path: string }}
 */
export function githubUrlToRaw(url) {
  const input = String(url || "").trim();
  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error("URL GitHub-nya tidak bisa dibaca. Tempel URL file dari github.com atau raw.githubusercontent.com ya.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("URL GitHub harus memakai https.");
  }
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  let owner;
  let repo;
  let branch;
  let pathParts;
  if (host === "github.com") {
    // /<owner>/<repo>/blob/<branch>/<path...>
    if (segments.length < 5 || segments[2] !== "blob") {
      throw new Error(
        "URL GitHub ini bukan URL file (harus bentuk github.com/<owner>/<repo>/blob/<branch>/<path>). " +
        "Buka dulu file-nya di GitHub, lalu tempel URL dari halaman file itu ya."
      );
    }
    [owner, repo] = segments;
    branch = segments[3];
    pathParts = segments.slice(4);
  } else if (host === GITHUB_RAW_HOST) {
    // /<owner>/<repo>/<branch>/<path...>
    if (segments.length < 4) {
      throw new Error("URL raw.githubusercontent.com ini tidak lengkap (harus <owner>/<repo>/<branch>/<path>).");
    }
    [owner, repo, branch] = segments;
    pathParts = segments.slice(3);
  } else {
    throw new Error(
      "URL ini bukan dari github.com atau raw.githubusercontent.com — hanya kedua alamat itu yang boleh dibaca."
    );
  }
  if (!owner || !repo || !branch || !pathParts.length) {
    throw new Error("URL GitHub ini tidak lengkap (owner, repo, branch, dan path file harus ada).");
  }
  if (pathParts.some((p) => p === ".." || p === "." || p === "")) {
    throw new Error("Path file GitHub tidak boleh mengandung \"..\" atau \".\".");
  }
  const enc = (s) => encodeURIComponent(s);
  const path = pathParts.join("/");
  const rawUrl =
    `https://${GITHUB_RAW_HOST}/${enc(owner)}/${enc(repo)}/${enc(branch)}/` +
    pathParts.map(enc).join("/");
  return { rawUrl, owner, repo, branch, path };
}

/**
 * Baca SATU file dari repo GitHub PUBLIK. args: { url }
 * Mengembalikan { url, rawUrl, owner, repo, branch, path, content,
 * chars, truncated, human }.
 * TANPA token: repo/file privat dan file yang tidak ada sama-sama
 * mengembalikan 404 dari GitHub — keduanya TIDAK bisa dibedakan, dan
 * pesan error mengatakan itu dengan jujur.
 */
export async function githubReadFile(args, context = {}) {
  const url = String((args && args.url) || "").trim();
  if (!url) throw new Error("url tidak boleh kosong");
  if (url.length > 2000) throw new Error("url terlalu panjang (maks 2.000 karakter)");
  const { rawUrl, owner, repo, branch, path } = githubUrlToRaw(url);
  const fetchImpl = (context && context.connectorFetch) || fetch;
  let r;
  try {
    // TANPA header Authorization — publik saja, jangan pernah kirim token.
    // Sinyal pembatalan executor (T2, 1 Des 2026).
    r = await fetchImpl(rawUrl, { method: "GET", signal: (context && context.signal) || undefined });
  } catch {
    throw new Error("Tidak bisa menghubungi GitHub. Coba lagi sebentar lagi.");
  }
  if (!r.ok) {
    if (r.status === 404) {
      throw new Error(
        "File atau repo ini tidak ditemukan, atau repo-nya privat. " +
        "Tanpa token, keduanya terlihat sama (GitHub mengembalikan 404 untuk keduanya), " +
        "jadi aku tidak bisa membedakan apakah file-nya tidak ada atau repo-nya privat."
      );
    }
    if (r.status === 403) {
      throw new Error("GitHub menolak permintaan ini (403) — mungkin batas akses anonim sedang habis. Coba lagi nanti.");
    }
    throw new Error(`GitHub mengembalikan error ${r.status}. Coba lagi sebentar lagi.`);
  }
  const contentType = typeof r.headers?.get === "function" ? r.headers.get("content-type") || "" : "";
  if (isBinaryContentType(contentType)) {
    throw new Error(`File ini bukan teks/kode (tipe ${contentType || "binary"}), jadi tidak bisa dibaca sebagai teks.`);
  }
  // Jangan unduh file raksasa dulu baru dipotong (1 Des 2026): tolak
  // lebih awal bila server sudah memberi tahu ukurannya.
  const contentLength = Number((typeof r.headers?.get === "function" ? r.headers.get("content-length") : null) || 0);
  if (contentLength > 200 * 1024) {
    throw new Error(`File ini terlalu besar (${Math.round(contentLength / 1024)} KB, maks ~200 KB) untuk dibaca. Minta file yang lebih kecil, atau potongan bagiannya.`);
  }
  const text = await r.text().catch(() => "");
  // File binary yang lolos dari content-type ketahuan dari byte NUL.
  if (text.includes("\0")) {
    throw new Error("File ini bukan teks/kode (isinya binary), jadi tidak bisa dibaca sebagai teks.");
  }
  let content = text;
  let truncated = false;
  if (content.length > MAX_FILE_CHARS) {
    content = content.slice(0, MAX_FILE_CHARS);
    truncated = true;
  }
  const human =
    `Ini isi ${path} dari repo ${owner}/${repo} (branch ${branch}, ${text.length.toLocaleString("id-ID")} karakter` +
    (truncated ? ", dipotong di ~100 KB — file aslinya lebih panjang" : "") +
    `).`;
  return { url, rawUrl, owner, repo, branch, path, content, chars: text.length, truncated, human };
}

/**
 * Jalankan kode JavaScript atau Python lewat Piston API publik.
 * args: { language: "javascript" | "python", source, stdin?, args? }
 * Mengembalikan { language, stdout, stderr, output, exitCode,
 * truncated, human } — hasil apa adanya, TIDAK pernah dikarang.
 * Piston adalah API publik gratis tanpa SLA: kalau Piston sedang down,
 * tool gagal dengan pesan jujur.
 */
export async function codeExecute(args, context = {}) {
  const language = String((args && args.language) || "").toLowerCase();
  if (language !== "javascript" && language !== "python") {
    throw new Error('language harus "javascript" atau "python" — bahasa lain belum bisa dijalankan.');
  }
  const source = String((args && args.source) || "");
  if (!source.trim()) throw new Error("source tidak boleh kosong");
  if (source.length > MAX_SOURCE_CHARS) {
    throw new Error("source terlalu panjang (maks 20.000 karakter)");
  }
  const stdin = args && args.stdin !== undefined && args.stdin !== null ? String(args.stdin) : "";
  if (stdin.length > MAX_STDIN_CHARS) {
    throw new Error("stdin terlalu panjang (maks 5.000 karakter)");
  }
  const runArgs = Array.isArray(args && args.args)
    ? args.args.slice(0, 20).map((a) => String(a).slice(0, 500))
    : [];
  // Timeout boleh disuntik tes lewat context.codeTimeoutMs; default 10 detik.
  const timeoutMs =
    context && Number.isFinite(Number(context.codeTimeoutMs)) && Number(context.codeTimeoutMs) > 0
      ? Number(context.codeTimeoutMs)
      : CODE_TIMEOUT_MS;
  const timeoutSec = timeoutMs / 1000;
  const fetchImpl = (context && context.connectorFetch) || fetch;
  const controller = new AbortController();
  // Sinyal pembatalan executor (T2, 1 Des 2026): bila executor timeout,
  // batalkan juga fetch ke Piston supaya eksekusi tidak jalan diam-diam.
  if (context && context.signal) {
    if (context.signal.aborted) controller.abort();
    else context.signal.addEventListener("abort", () => { try { controller.abort(); } catch {} }, { once: true });
  }
  const timeoutError = new Error(`Eksekusi melebihi batas ${timeoutSec} detik — dihentikan.`);
  timeoutError.name = "TimeoutError";
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { controller.abort(); } catch { /* abaikan */ }
      reject(timeoutError);
    }, timeoutMs);
  });
  let r;
  try {
    r = await Promise.race([
      fetchImpl(PISTON_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // HANYA source + stdin + args yang dikirim — jangan pernah
        // kirim secret, environment variable, atau data lain.
        body: JSON.stringify({
          language,
          version: "*",
          files: [{ name: PISTON_FILE_NAMES[language], content: source }],
          stdin,
          args: runArgs,
          compile_timeout: CODE_TIMEOUT_MS,
          run_timeout: CODE_TIMEOUT_MS,
        }),
        signal: controller.signal,
      }),
      timeoutPromise,
    ]);
  } catch (e) {
    if (e === timeoutError || (e && e.name === "TimeoutError")) throw e;
    if (e && e.name === "AbortError") throw timeoutError;
    throw new Error("Tidak bisa menghubungi Piston (API eksekusi kode). Piston mungkin sedang down — coba lagi sebentar lagi.");
  } finally {
    if (timer) clearTimeout(timer);
  }
  const text = await r.text().catch(() => "");
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!r.ok) {
    throw new Error(`Piston mengembalikan error ${r.status}. Coba lagi sebentar lagi.`);
  }
  const run = (data && data.run) || {};
  const stdoutRaw = String(run.stdout ?? "");
  const stderrRaw = String(run.stderr ?? "");
  const exitCode = typeof run.code === "number" ? run.code : null;
  // Batas output ~10 KB GABUNGAN (stdout + stderr): potong + beri tahu.
  const stdout = stdoutRaw.slice(0, MAX_OUTPUT_CHARS);
  const remaining = Math.max(0, MAX_OUTPUT_CHARS - stdout.length);
  const stderr = stderrRaw.slice(0, remaining);
  const truncated = stdoutRaw.length > stdout.length || stderrRaw.length > stderr.length;
  const output = stdout + (stderr ? (stdout ? "\n" : "") + stderr : "");
  const exitText = exitCode === null ? "tidak diketahui" : String(exitCode);
  const verdict = exitCode === 0 ? "berhasil (exit code 0)" : `selesai dengan exit code ${exitText}`;
  const human =
    `Kode ${language} ${verdict}.` +
    (stderr ? " Ada pesan error di stderr — lihat di bawah." : "") +
    (truncated ? " Output dipotong di ~10 KB karena terlalu panjang." : "");
  return { language, stdout, stderr, output, exitCode, truncated, human };
}

export const CODE_TOOL_IMPLS = {
  "github.read_file": githubReadFile,
  "code.execute": codeExecute,
};
