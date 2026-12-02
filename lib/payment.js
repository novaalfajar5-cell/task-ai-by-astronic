// Task AI — helper bersama untuk backend laporan pembayaran.
// Dipakai api/payment-report.js + api/admin-reports.js.
// Semua fungsi di sini murni / injectable supaya bisa dites dengan
// mock (tanpa panggilan Supabase nyata).
//
// TIDAK ADA key di file ini. Supabase URL + service_role key dibaca
// dari process.env HANYA di endpoint (server-side).
import { randomInt } from 'node:crypto';

// Harga paket langganan (satu-satunya sumber kebenaran harga di server).
export const PLAN_PRICES = { astra: 149000, astraplus: 299000 };
export const PLAN_NAMES = { astra: 'Astra Bisnis', astraplus: 'Astra Bisnis+' };
export const PROOF_BUCKET = 'payment-proofs';
export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
const PROOF_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Validasi laporan pembayaran. Kembalikan string error, atau null bila valid.
export function validatePaymentReport({ plan, amount }) {
  if (plan !== 'astra' && plan !== 'astraplus') {
    return 'Paket tidak dikenal.';
  }
  if (!Number.isInteger(amount) || amount !== PLAN_PRICES[plan]) {
    return `Jumlah tidak sesuai harga paket ${PLAN_NAMES[plan]}.`;
  }
  return null;
}

// Validasi status laporan (hanya dua aksi admin yang diizinkan).
export function isValidReportStatus(status) {
  return status === 'verified' || status === 'rejected';
}

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I biar tidak tertukar
function randomChars(n, rand) {
  let out = '';
  for (let i = 0; i < n; i++) out += ALPHANUM[rand(ALPHANUM.length)];
  return out;
}

// Kode laporan, mis. PAY-7K2M9Q. Dibuat server kalau client tidak mengirim.
export function generateReportCode(rand = (n) => randomInt(n)) {
  return 'PAY-' + randomChars(6, rand);
}

// Allowlist kode laporan (T9, 1 Des 2026): hanya huruf/angka/strip,
// maks 32 karakter. Kode dipakai sebagai nama file bukti di Storage —
// tanpa allowlist, "../evil" dari client bisa keluar dari bucket
// (path traversal) dan menimpa bukti korban.
export function isSafeReportCode(code) {
  return typeof code === 'string' && /^[A-Za-z0-9-]{1,32}$/.test(code);
}

// Kode redeem, mis. TASKAI-ASTRA-7K2M-9QX4 / TASKAI-APLUS-7K2M-9QX4.
// 4+4 karakter acak (36^8 kombinasi) — praktis unik; keunikan dijamin
// juga oleh primary key di tabel taskai_redeem_codes.
export function generateRedeemCode(plan, rand = (n) => randomInt(n)) {
  const prefix = plan === 'astraplus' ? 'TASKAI-APLUS-' : 'TASKAI-ASTRA-';
  return prefix + randomChars(4, rand) + '-' + randomChars(4, rand);
}

// Parse data URL gambar bukti (data:image/jpeg;base64,...).
// Kembalikan { mime, ext, buffer } atau null bila bukan gambar yang didukung
// / terlalu besar. Bukan error fatal: bukti boleh kosong (null).
export function parseProofDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = dataUrl.match(/^data:(image\/jpeg|image\/png|image\/webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const mime = m[1];
  const buffer = Buffer.from(m[2], 'base64');
  if (!buffer.length || buffer.length > MAX_PROOF_BYTES) return null;
  return { mime, ext: PROOF_MIME_TO_EXT[mime], buffer };
}

// Client Supabase tipis via REST + Storage API (fetch langsung, tanpa
// dependency @supabase/supabase-js — mengikuti pola api/chat.js yang
// juga memanggil API eksternal via fetch).
// fetchImpl bisa di-inject (untuk tes mock); default: fetch global.
export function createSupabaseClient({ url, key, fetchImpl = fetch }) {
  const base = String(url || '').replace(/\/+$/, '');
  const headers = (extra = {}) => ({
    apikey: key,
    Authorization: 'Bearer ' + key,
    ...extra,
  });
  const check = async (res, what) => {
    if (res.ok) return res;
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${what} gagal (${res.status}): ${text.slice(0, 200)}`);
  };
  return {
    // POST /rest/v1/<table> — kembalikan baris yang dibuat.
    async insert(table, row) {
      const res = await fetchImpl(`${base}/rest/v1/${table}`, {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify(row),
      });
      await check(res, `insert ${table}`);
      const data = await res.json();
      return Array.isArray(data) ? data[0] : data;
    },
    // PATCH /rest/v1/<table>?id=eq.<id> — kembalikan baris yang diubah.
    async update(table, id, patch) {
      const res = await fetchImpl(
        `${base}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
          body: JSON.stringify(patch),
        }
      );
      await check(res, `update ${table}`);
      const data = await res.json();
      return Array.isArray(data) ? data[0] : data;
    },
    // GET /rest/v1/<table>?select=*&id=eq.<id> — satu baris, atau null bila tidak ada.
    async get(table, id) {
      const res = await fetchImpl(
        `${base}/rest/v1/${table}?select=*&id=eq.${encodeURIComponent(id)}`,
        { headers: headers() }
      );
      await check(res, `select ${table}`);
      const data = await res.json();
      return Array.isArray(data) ? data[0] ?? null : data ?? null;
    },
    // PATCH /rest/v1/<table>?<query> — ubah baris yang cocok dengan query
    // PostgREST (mis. "id=eq.<id>&status=eq.pending"). Kembalikan array
    // baris yang diubah (KOSONG bila tidak ada yang cocok — ini yang
    // dipakai claim atomik: kosong = sudah diklaim orang lain).
    async patchWhere(table, query, patch) {
      const res = await fetchImpl(`${base}/rest/v1/${table}?${query}`, {
        method: 'PATCH',
        headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify(patch),
      });
      await check(res, `update ${table}`);
      const data = await res.json();
      return Array.isArray(data) ? data : data == null ? [] : [data];
    },
    // GET /rest/v1/<table>?select=*&<query>&order=...&limit=N — list dengan
    // filter PostgREST bebas (mis. "status=eq.pending&payload->>approvedAt=not.is.null").
    // Bila query sudah menyebut order, jangan timpa.
    async listWhere(table, query, { limit = 100 } = {}) {
      const q = String(query || '');
      const hasOrder = /(^|&)order=/.test(q);
      const suffix = `${q ? q + '&' : ''}${hasOrder ? '' : 'order=created_at.desc&'}limit=${limit}`;
      const res = await fetchImpl(`${base}/rest/v1/${table}?select=*&${suffix}`, {
        headers: headers(),
      });
      await check(res, `select ${table}`);
      return res.json();
    },
    // GET /rest/v1/<table>?select=*&order=created_at.desc&limit=N
    async list(table, { limit = 100 } = {}) {
      const res = await fetchImpl(
        `${base}/rest/v1/${table}?select=*&order=created_at.desc&limit=${limit}`,
        { headers: headers() }
      );
      await check(res, `select ${table}`);
      return res.json();
    },
    // DELETE /rest/v1/<table>?id=eq.<id> — hapus satu baris (dipakai
    // kompensasi: bila upload bukti gagal setelah insert, baris laporan
    // dihapus supaya tidak ada laporan tanpa bukti — T9, 1 Des 2026).
    async del(table, id) {
      const res = await fetchImpl(`${base}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: headers(),
      });
      await check(res, `delete ${table}`);
      return true;
    },
    // DELETE /storage/v1/object/<bucket>/<path> — hapus file yatim
    // (dipakai kompensasi: bila update baris gagal setelah upload — T9).
    async remove(bucket, path) {
      const res = await fetchImpl(`${base}/storage/v1/object/${bucket}/${path}`, {
        method: 'DELETE',
        headers: headers(),
      });
      await check(res, 'remove storage');
      return true;
    },
    // POST /storage/v1/object/<bucket>/<path> — upload biner, kembalikan URL publik.
    // x-upsert: 'false' (T9, 1 Des 2026): JANGAN menimpa file yang sudah
    // ada — kode laporan baru tidak mungkin bentrok; bentrok berarti ada
    // yang salah, gagal saja daripada menimpa bukti orang lain.
    async upload(bucket, path, buffer, contentType) {
      const res = await fetchImpl(`${base}/storage/v1/object/${bucket}/${path}`, {
        method: 'POST',
        headers: headers({ 'Content-Type': contentType, 'x-upsert': 'false' }),
        body: buffer,
      });
      await check(res, 'upload storage');
      return `${base}/storage/v1/object/public/${bucket}/${path}`;
    },
  };
}
