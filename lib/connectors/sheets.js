// Task AI — Konektor Google Sheets (baca, tambah/ubah baris, buat spreadsheet).
// Dibangun 26 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: spreadsheets (baca + tulis spreadsheet pengguna).
//
// Tool yang diekspos ke Skill Engine (skill "connectors"):
//   sheets.read   — baca nilai dari rentang sel
//   sheets.append — tambah baris di akhir
//   sheets.update — ubah nilai rentang sel
//   sheets.create — buat spreadsheet baru
// Setiap tool mengembalikan data + kalimat `human` yang natural.

import { googleFetch, googleContext } from "./google.js";

const MAX_ROWS = 50;
const MAX_COLS = 20;

function cleanValues(values) {
  const rows = Array.isArray(values) ? values : [];
  return rows.slice(0, MAX_ROWS).map((r) =>
    (Array.isArray(r) ? r : [r]).slice(0, MAX_COLS).map((c) => String(c ?? ""))
  );
}

function rangeLabel(range) {
  return String(range || "").trim();
}

/** Baca nilai. args: { spreadsheetId, range } */
export async function sheetsRead(args, context = {}) {
  const spreadsheetId = String((args && args.spreadsheetId) || "").trim();
  const range = rangeLabel(args && args.range);
  if (!spreadsheetId) throw new Error("spreadsheetId tidak boleh kosong");
  if (!range) throw new Error("range tidak boleh kosong (mis. Sheet1!A1:D20)");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?majorDimension=ROWS`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const values = cleanValues(data && data.values);
  const title = String((data && data.range) || range);
  const human =
    values.length === 0
      ? `Aku udah baca ${title}, tapi rentang itu masih kosong — belum ada datanya.`
      : `Ini isi ${title} (${values.length} baris):\n` +
        values.map((r) => r.join(" | ")).join("\n");
  return { spreadsheetId, range: title, values, rowCount: values.length, human };
}

/** Tambah baris di akhir. args: { spreadsheetId, range, values } */
export async function sheetsAppend(args, context = {}) {
  const spreadsheetId = String((args && args.spreadsheetId) || "").trim();
  const range = rangeLabel(args && args.range);
  const values = (args && args.values) || [];
  if (!spreadsheetId) throw new Error("spreadsheetId tidak boleh kosong");
  if (!range) throw new Error("range tidak boleh kosong (mis. Sheet1!A:D)");
  if (!Array.isArray(values) || !values.length) throw new Error("values harus berisi minimal satu baris");
  if (values.length > 100) throw new Error("maksimal 100 baris sekali tambah");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    method: "POST",
    body: { values },
    clientId,
    clientSecret,
    fetchImpl,
  });
  // T21 (1 Des 2026): JANGAN pakai || untuk fallback — updatedRows:0
  // (tidak ada baris yang masuk) adalah nilai yang SAH, bukan "kosong".
  // Dulu `0 || values.length` menelan 0 dan melaporkan sukses penuh.
  const updatedRaw = data && data.updates ? data.updates.updatedRows : undefined;
  const updated = updatedRaw === undefined || updatedRaw === null ? values.length : Number(updatedRaw);
  if (updated === 0) {
    return {
      spreadsheetId,
      range,
      updatedRows: 0,
      partial: true,
      human: `Aku coba tambahin ${values.length} baris ke spreadsheet kamu, tapi sepertinya tidak ada yang masuk — cek spreadsheet-nya ya, mungkin rangenya salah.`,
    };
  }
  const human = `Udah aku tambahin ${updated} baris ke spreadsheet kamu ya.`;
  return { spreadsheetId, range, updatedRows: updated, human };
}

/** Ubah nilai rentang sel. args: { spreadsheetId, range, values } */
export async function sheetsUpdate(args, context = {}) {
  const spreadsheetId = String((args && args.spreadsheetId) || "").trim();
  const range = rangeLabel(args && args.range);
  const values = (args && args.values) || [];
  if (!spreadsheetId) throw new Error("spreadsheetId tidak boleh kosong");
  if (!range) throw new Error("range tidak boleh kosong (mis. Sheet1!A1:D5)");
  if (!Array.isArray(values) || !values.length) throw new Error("values harus berisi minimal satu baris");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    method: "PUT",
    body: { values, range },
    clientId,
    clientSecret,
    fetchImpl,
  });
  const updated = Number((data && data.updatedCells) || 0);
  const human = `Udah aku ubah datanya di ${range} ya — ${updated} sel diperbarui.`;
  return { spreadsheetId, range, updatedCells: updated, human };
}

/** Buat spreadsheet baru. args: { title } */
export async function sheetsCreate(args, context = {}) {
  const title = String((args && args.title) || "").trim();
  if (!title) throw new Error("judul spreadsheet tidak boleh kosong");
  if (title.length > 200) throw new Error("judul spreadsheet terlalu panjang");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: "/v4/spreadsheets",
    method: "POST",
    body: { properties: { title } },
    clientId,
    clientSecret,
    fetchImpl,
  });
  const human = `Udah aku buatin spreadsheet baru "${title}" ya — tinggal dibuka dan diisi.`;
  return {
    spreadsheetId: String((data && data.spreadsheetId) || ""),
    title,
    url: String((data && data.spreadsheetUrl) || ""),
    human,
  };
}

export const SHEETS_TOOL_IMPLS = {
  "sheets.read": sheetsRead,
  "sheets.append": sheetsAppend,
  "sheets.update": sheetsUpdate,
  "sheets.create": sheetsCreate,
};
