// Task AI — Konektor Google Forms (daftar, baca, tanggapan, buat formulir).
// Dibangun 26 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: forms.body (buat/ubah formulir) + forms.responses.readonly
// (baca tanggapan). Catatan: Forms API tidak punya endpoint daftar
// formulir — daftar diambil lewat Drive (file bertipe formulir), dan
// tetap tunduk pada scope drive.file (hanya formulir yang dibuat
// Task AI atau dibuka lewat Task AI).
//
// Tool yang diekspos ke Skill Engine (skill "connectors"):
//   forms.list      — daftar formulir
//   forms.read      — baca formulir + daftar pertanyaannya
//   forms.responses — baca tanggapan yang masuk
//   forms.create    — buat formulir baru
// Setiap tool mengembalikan data + kalimat `human` yang natural.

import { googleFetch, googleContext } from "./google.js";

const MAX_LIST = 10;
const MAX_RESPONSES = 20;

// Tanggal jadi "27 Nov 2026, 03:15" (WIB) — dipakai di ringkasan human
// supaya model bisa melihat mana yang paling baru. Tanpa tanggal, model
// tidak bisa membedakan item bersubjek mirip dan bisa membaca yang lama.
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function fmtDate(raw) {
  const d = new Date(String(raw || ""));
  if (isNaN(d.getTime())) return String(raw || "");
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(wib.getUTCDate())} ${MONTHS_ID[wib.getUTCMonth()]} ${wib.getUTCFullYear()}, ${p(wib.getUTCHours())}:${p(wib.getUTCMinutes())}`;
}
function timeOf(raw) {
  const t = new Date(String(raw || "")).getTime();
  return isNaN(t) ? 0 : t;
}

function formSummary(f) {
  const info = (f && f.info) || {};
  const items = (f && f.items) || [];
  return {
    formId: String(f.formId || ""),
    title: String(info.title || "Formulir tanpa judul"),
    description: String(info.description || ""),
    questionCount: items.length,
    questions: items
      .filter((it) => it && it.title)
      .slice(0, 20)
      .map((it) => String(it.title)),
  };
}

/** Daftar formulir (lewat Drive). args: { query?, maxResults? } */
export async function formsList(args, context = {}) {
  const q = String((args && args.query) || "").trim();
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 10), 1), MAX_LIST);
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const driveQ = q
    ? `mimeType='application/vnd.google-apps.form' and name contains '${q.replace(/'/g, "\\'")}' and trashed = false`
    : `mimeType='application/vnd.google-apps.form' and trashed = false`;
  const params = new URLSearchParams({
    q: driveQ,
    pageSize: String(maxResults),
    orderBy: "modifiedTime desc",
    fields: "files(id,name,modifiedTime,webViewLink)",
  });
  const { data } = await googleFetch({
    tokenStore,
    path: `/drive/v3/files?${params.toString()}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const forms = ((data && data.files) || []).map((f) => ({
    formId: String(f.id || ""),
    title: String(f.name || ""),
    modifiedTime: String(f.modifiedTime || ""),
    webViewLink: String(f.webViewLink || ""),
  }));
  // Urutkan paling baru dulu — jangan andalkan urutan API.
  forms.sort((a, b) => timeOf(b.modifiedTime) - timeOf(a.modifiedTime));
  const human =
    forms.length === 0
      ? "Aku belum nemu formulir di akunmu — formulir yang dibuat Task AI atau yang pernah kamu buka lewat Task AI bakal muncul di sini."
      : `Aku nemu ${forms.length} formulir (paling baru dulu, nomor 1 = terbaru):\n` +
        forms.map((f, i) => `${i + 1}. "${f.title}" (${fmtDate(f.modifiedTime)})`).join("\n");
  return { query: q, count: forms.length, forms, human };
}

/** Baca formulir + pertanyaannya. args: { formId } */
export async function formsRead(args, context = {}) {
  const formId = String((args && args.formId) || "").trim();
  if (!formId) throw new Error("formId tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/v1/forms/${encodeURIComponent(formId)}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!data || !data.formId) throw new Error("Formulir tidak ditemukan.");
  const s = formSummary(data);
  const human =
    s.questions.length === 0
      ? `Formulir "${s.title}" belum ada pertanyaannya.`
      : `Formulir "${s.title}" punya ${s.questionCount} pertanyaan:\n` +
        s.questions.map((t, i) => `${i + 1}. ${t}`).join("\n");
  return { ...s, human };
}

/** Baca tanggapan yang masuk. args: { formId, maxResults? } */
export async function formsResponses(args, context = {}) {
  const formId = String((args && args.formId) || "").trim();
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 10), 1), MAX_RESPONSES);
  if (!formId) throw new Error("formId tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data: form } = await googleFetch({
    tokenStore,
    path: `/v1/forms/${encodeURIComponent(formId)}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const { data } = await googleFetch({
    tokenStore,
    path: `/v1/forms/${encodeURIComponent(formId)}/responses?pageSize=${maxResults}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const title = String((form && form.info && form.info.title) || "Formulir");
  const responses = ((data && data.responses) || []).map((r) => {
    const answers = {};
    for (const [qid, a] of Object.entries((r && r.answers) || {})) {
      const vals = ((a && a.textAnswers && a.textAnswers.answers) || []).map((x) => String(x.value || ""));
      answers[qid] = vals.join(", ");
    }
    return {
      responseId: String(r.responseId || ""),
      createTime: String(r.createTime || ""),
      answers,
    };
  });
  // Urutkan tanggapan paling baru dulu — jangan andalkan urutan API.
  responses.sort((a, b) => timeOf(b.createTime) - timeOf(a.createTime));
  const human =
    responses.length === 0
      ? `Belum ada tanggapan yang masuk ke formulir "${title}".`
      : `Udah masuk ${responses.length} tanggapan ke formulir "${title}" (paling baru dulu). Tanggapan terakhir masuk ${fmtDate(responses[0].createTime) || "baru-baru ini"}.`;
  return { formId, title, count: responses.length, responses, human };
}

/** Buat formulir baru. args: { title, description?, questions? } */
export async function formsCreate(args, context = {}) {
  const title = String((args && args.title) || "").trim();
  const description = String((args && args.description) || "");
  const questions = (args && args.questions) || [];
  if (!title) throw new Error("judul formulir tidak boleh kosong");
  if (title.length > 200) throw new Error("judul formulir terlalu panjang");
  if (!Array.isArray(questions)) throw new Error("questions harus berupa daftar");
  if (questions.length > 20) throw new Error("maksimal 20 pertanyaan");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: "/v1/forms",
    method: "POST",
    body: { info: { title, description: description || undefined } },
    clientId,
    clientSecret,
    fetchImpl,
  });
  const formId = String((data && data.formId) || "");
  if (!formId) throw new Error("Gagal membuat formulir.");
  // Tambah pertanyaan satu per satu (batchUpdate).
  const clean = questions
    .map((q) => String(q || "").trim())
    .filter(Boolean)
    .slice(0, 20);
  // Sukses parsial (audit 30 Nov 2026, temuan 2.4): formulir SUDAH
  // dibuat — kalau pertanyaannya gagal masuk, laporkan jujur +
  // sertakan ID-nya, jangan klaim gagal total (nanti duplikat).
  let questionsFailed = false;
  if (clean.length) {
    const requests = clean.map((q, i) => ({
      createItem: {
        item: {
          title: q,
          questionItem: {
            question: {
              required: false,
              textQuestion: { paragraph: false },
            },
          },
        },
        location: { index: i },
      },
    }));
    try {
      await googleFetch({
        tokenStore,
        path: `/v1/forms/${encodeURIComponent(formId)}:batchUpdate`,
        method: "POST",
        body: { requests, includeFormInResponse: false },
        clientId,
        clientSecret,
        fetchImpl,
      });
    } catch (_) {
      questionsFailed = true;
    }
  }
  const human = questionsFailed
    ? `Formulir "${title}" sudah dibuat, tapi ${clean.length} pertanyaannya belum masuk — coba tambahkan lagi (ID: ${formId}).`
    : clean.length > 0
      ? `Udah aku buatin formulir "${title}" ya, lengkap dengan ${clean.length} pertanyaan.`
      : `Udah aku buatin formulir "${title}" ya — tinggal tambah pertanyaannya.`;
  return { formId, title, questionCount: questionsFailed ? 0 : clean.length, human, ...(questionsFailed ? { partial: true } : {}) };
}

export const FORMS_TOOL_IMPLS = {
  "forms.list": formsList,
  "forms.read": formsRead,
  "forms.responses": formsResponses,
  "forms.create": formsCreate,
};
