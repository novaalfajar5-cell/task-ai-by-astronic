// Task AI — Konektor Google Calendar (baca agenda, buat/ubah/hapus acara).
// Dibangun 29 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: calendar.events (baca + buat/ubah/hapus acara).
// Pengguna HARUS re-connect Google (re-consent) supaya scope baru
// masuk ke token — token lama tidak memilikinya.
//
// Tool yang diekspos ke Skill Engine (lihat skill "calendar"):
//   calendar.list   — baca agenda untuk satu rentang waktu
//   calendar.create — buat acara baru (dengan pengingat opsional)
//   calendar.update — ubah acara yang sudah ada
//   calendar.delete — hapus acara (tidak bisa dibatalkan)
// Setiap tool mengembalikan data + kalimat `human`: konfirmasi berbahasa
// Indonesia yang natural, dipakai model saat menjawab pengguna.
// TIDAK ADA kunci di file ini — Client ID/Secret dibaca dari env.

import { googleFetch, googleContext } from "./google.js";

const MAX_RESULTS = 50;
const DEFAULT_RESULTS = 10;

const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "Minggu, 29 November 2026, 19:00" (WIB) — tanggal lengkap, tanpa singkatan. */
export function fmtWibFull(raw) {
  const d = new Date(String(raw || ""));
  if (isNaN(d.getTime())) return String(raw || "");
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${DAYS_ID[wib.getUTCDay()]}, ${wib.getUTCDate()} ${MONTHS_ID[wib.getUTCMonth()]} ${wib.getUTCFullYear()}, ${p(wib.getUTCHours())}:${p(wib.getUTCMinutes())}`;
}

/** "Minggu, 29 November 2026" (WIB) — untuk acara seharian (tanpa jam). */
export function fmtWibDate(raw) {
  const d = new Date(String(raw || ""));
  if (isNaN(d.getTime())) return String(raw || "");
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  return `${DAYS_ID[wib.getUTCDay()]}, ${wib.getUTCDate()} ${MONTHS_ID[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

function parseDateTime(raw, label) {
  const d = new Date(String(raw || ""));
  if (isNaN(d.getTime())) throw new Error(`${label} tidak bisa dibaca sebagai tanggal/waktu — pakai format ISO, mis. 2026-11-30T15:00:00+07:00`);
  return d;
}

/**
 * Normalisasi tanggal/waktu ke ISO dengan zona eksplisit (T19, 1 Des 2026).
 * ISO TANPA offset ("2026-12-01T12:00:00") diparse JS sebagai UTC —
 * dikirim begitu saja ke Google dengan timeZone Asia/Jakarta, acaranya
 * GESER +7 jam (12 siang jadi 19:00 WIB). Aturan: naive = WIB
 * (tambah +07:00); tanggal saja = tengah malam WIB; yang sudah punya
 * offset/Z dibiarkan apa adanya.
 */
export function normalizeWibDateTime(raw) {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T00:00:00+07:00`;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
    return s.replace(" ", "T") + "+07:00";
  }
  return s;
}

function summarizeEvent(ev) {
  const start = (ev && ev.start) || {};
  const end = (ev && ev.end) || {};
  const allDay = Boolean(start.date && !start.dateTime);
  return {
    id: String(ev.id || ""),
    summary: String(ev.summary || "(tanpa judul)"),
    start: String(start.dateTime || start.date || ""),
    end: String(end.dateTime || end.date || ""),
    allDay,
    location: String(ev.location || ""),
    description: String(ev.description || ""),
    htmlLink: String(ev.htmlLink || ""),
  };
}

function eventLine(ev, i) {
  const when = ev.allDay ? fmtWibDate(ev.start) + " (seharian)" : fmtWibFull(ev.start) + (ev.end ? " – " + fmtWibFull(ev.end) : "");
  return `${i + 1}. "${ev.summary}" — ${when}${ev.location ? `, di ${ev.location}` : ""}`;
}

/** Baca agenda. args: { timeMin?, timeMax?, maxResults? (default 10, maks 50) } */
export async function calendarList(args, context = {}) {
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || DEFAULT_RESULTS), 1), MAX_RESULTS);
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: String(maxResults),
  });
  // Rentang waktu ikut dinormalisasi ke WIB (T19): timeMin/timeMax
  // naive ("2026-12-01") juga akan digeser +7 jam bila diteruskan mentah.
  for (const [key, label] of [["timeMin", "timeMin"], ["timeMax", "timeMax"]]) {
    if (args && args[key]) {
      const t = new Date(normalizeWibDateTime(args[key]));
      if (isNaN(t.getTime())) throw new Error(`${label} tidak bisa dibaca sebagai tanggal/waktu — pakai format ISO, mis. 2026-12-01T00:00:00+07:00`);
      params.set(key, t.toISOString());
    }
  }
  const { data } = await googleFetch({
    tokenStore,
    path: `/calendar/v3/calendars/primary/events?${params.toString()}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const events = ((data && data.items) || []).map(summarizeEvent);
  // Urutkan paling dekat dulu — jangan andalkan urutan API.
  events.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  const human =
    events.length === 0
      ? "Tidak ada acara di kalender kamu untuk rentang waktu itu."
      : `Ini ${events.length} acara di kalendermu (paling dekat dulu):\n` + events.map(eventLine).join("\n");
  return { count: events.length, events, human };
}

/** Buat acara baru. args: { summary, start, end, description?, location?, reminders? } */
export async function calendarCreate(args, context = {}) {
  const summary = String((args && args.summary) || "").trim();
  if (!summary) throw new Error("judul acara tidak boleh kosong");
  if (!args || !args.start) throw new Error("jam mulai acara tidak boleh kosong");
  if (!args || !args.end) throw new Error("jam selesai acara tidak boleh kosong");
  const start = parseDateTime(normalizeWibDateTime(args.start), "jam mulai");
  const end = parseDateTime(normalizeWibDateTime(args.end), "jam selesai");
  if (end.getTime() <= start.getTime()) throw new Error("jam selesai harus setelah jam mulai");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const body = {
    summary,
    start: { dateTime: start.toISOString(), timeZone: "Asia/Jakarta" },
    end: { dateTime: end.toISOString(), timeZone: "Asia/Jakarta" },
  };
  if (args.description) body.description = String(args.description);
  if (args.location) body.location = String(args.location);
  if (args.reminders && typeof args.reminders === "object") {
    const overrides = Array.isArray(args.reminders.overrides) ? args.reminders.overrides : [];
    const clean = overrides
      .filter((o) => o && (o.method === "popup" || o.method === "email") && Number.isFinite(Number(o.minutes)))
      .map((o) => ({ method: o.method, minutes: Math.max(0, Math.min(40320, Math.floor(Number(o.minutes)))) }));
    if (clean.length) body.reminders = { useDefault: false, overrides: clean };
  }
  const { data } = await googleFetch({
    tokenStore,
    path: "/calendar/v3/calendars/primary/events",
    method: "POST",
    body,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const ev = summarizeEvent(data || {});
  const human = `Udah aku buatin acara "${ev.summary}" ya — ${ev.allDay ? fmtWibDate(ev.start) : fmtWibFull(ev.start)}${ev.location ? `, di ${ev.location}` : ""}.`;
  return { eventId: ev.id, htmlLink: ev.htmlLink, event: ev, human };
}

/** Ubah acara. args: { eventId, summary?, start?, end?, description?, location? } */
export async function calendarUpdate(args, context = {}) {
  const eventId = String((args && args.eventId) || "").trim();
  if (!eventId) throw new Error("ID acara tidak boleh kosong — cari dulu acaranya lewat calendar.list");
  const patch = {};
  if (args.summary !== undefined && String(args.summary).trim()) patch.summary = String(args.summary).trim();
  if (args.start !== undefined) {
    const start = parseDateTime(normalizeWibDateTime(args.start), "jam mulai");
    patch.start = { dateTime: start.toISOString(), timeZone: "Asia/Jakarta" };
  }
  if (args.end !== undefined) {
    const end = parseDateTime(normalizeWibDateTime(args.end), "jam selesai");
    patch.end = { dateTime: end.toISOString(), timeZone: "Asia/Jakarta" };
  }
  if (args.description !== undefined) patch.description = String(args.description || "");
  if (args.location !== undefined) patch.location = String(args.location || "");
  if (Object.keys(patch).length === 0) throw new Error("tidak ada yang diubah — isi minimal satu field (judul, jam, catatan, atau lokasi)");
  if (patch.start && patch.end && new Date(patch.end.dateTime).getTime() <= new Date(patch.start.dateTime).getTime()) {
    throw new Error("jam selesai harus setelah jam mulai");
  }
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    method: "PATCH",
    body: patch,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const ev = summarizeEvent(data || {});
  const human = `Udah aku ubah acaranya ya — sekarang "${ev.summary}" ${ev.allDay ? fmtWibDate(ev.start) : fmtWibFull(ev.start)}${ev.location ? `, di ${ev.location}` : ""}.`;
  return { eventId: ev.id, htmlLink: ev.htmlLink, event: ev, human };
}

/** Hapus acara. args: { eventId } */
export async function calendarDelete(args, context = {}) {
  const eventId = String((args && args.eventId) || "").trim();
  if (!eventId) throw new Error("ID acara tidak boleh kosong — cari dulu acaranya lewat calendar.list");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  await googleFetch({
    tokenStore,
    path: `/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    method: "DELETE",
    clientId,
    clientSecret,
    fetchImpl,
  });
  return { eventId, deleted: true, human: "Udah aku hapus acaranya dari kalendermu ya." };
}

export const CALENDAR_TOOL_IMPLS = {
  "calendar.list": calendarList,
  "calendar.create": calendarCreate,
  "calendar.update": calendarUpdate,
  "calendar.delete": calendarDelete,
};
