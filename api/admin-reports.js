// Task AI — /api/admin-reports (Vercel serverless).
// Endpoint panel admin "Task AI Admin" untuk FAJAR:
//   GET  -> daftar laporan pembayaran (terbaru dulu) + jumlah pending
//   POST -> verifikasi / tolak laporan
//
// Keamanan:
//   - Setiap request WAJIB membawa header `x-admin-pin` yang sama dengan
//     env var ADMIN_PIN (FAJAR yang menentukan PIN-nya di Vercel).
//     PIN salah / tidak ada -> 401. ADMIN_PIN belum dipasang -> 503.
//   - Service key Supabase TIDAK PERNAH dikirim ke client.
//   - Kode redeem HANYA dikembalikan di respons POST verifikasi (untuk
//     FAJAR, supaya bisa dikirim ke user); tidak ada di respons GET.
//
// POST body: { id, action: 'verify' | 'reject' }
//   verify -> status laporan jadi 'verified' + generate kode redeem
//             (TASKAI-ASTRA-XXXX-XXXX / TASKAI-APLUS-XXXX-XXXX) dan
//             simpan ke taskai_redeem_codes (status 'unused'),
//             lalu kembalikan { ok: true, redeemCode }.
//   reject -> status laporan jadi 'rejected', kembalikan { ok: true }.
//
// GET balasan: { reports: [...], pendingCount }
//   Setiap laporan: id, report_code, plan, amount, created_at,
//   proof_url, proof_uploaded, status, device_id.
import { timingSafeEqual } from 'node:crypto';
import {
  createSupabaseClient,
  generateRedeemCode,
  isValidReportStatus,
} from '../lib/payment.js';

export const config = { maxDuration: 30 };

function pinMatches(req) {
  const configured = process.env.ADMIN_PIN;
  if (!configured) return null; // belum dipasang
  const given = req.headers['x-admin-pin'];
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(configured);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// Rate-limit + lockout progresif PIN admin (T7, 1 Des 2026).
// Tanpa ini, PIN bisa di-brute-force tanpa batas (hanya 10.000
// kombinasi 4 digit). Per IP: 5x salah dalam 10 menit -> kunci
// 5 menit; tiap kegagalan berikutnya melipatgandakan kunci (maks
// 60 menit). PIN benar mereset hitungan; kunci habis = kesempatan
// baru. In-memory per instance (interim, seperti batas lain);
// hitung gagal di Supabase agar lintas instance adalah follow-up
// (butuh tabel taskai_admin_pin_attempts — lihat
// supabase-schema-payment-reports.sql).
const pinAttempts = new Map(); // ip -> { fails, firstFailAt, lockedUntil }
const PIN_MAX_FAILS = 5;
const PIN_FAIL_WINDOW_MS = 10 * 60 * 1000;
const PIN_LOCK_BASE_MS = 5 * 60 * 1000;
const PIN_LOCK_MAX_MS = 60 * 60 * 1000;

/** Reset hitungan PIN (dipakai tes). */
export function resetAdminPinAttempts() {
  pinAttempts.clear();
}

function pinLocked(ip, nowMs = Date.now()) {
  const rec = pinAttempts.get(ip);
  if (!rec || !rec.lockedUntil) return false;
  if (rec.lockedUntil > nowMs) return true;
  // Kunci habis — hitungan gagal ikut direset (kesempatan baru).
  pinAttempts.delete(ip);
  return false;
}

function recordPinFailure(ip, nowMs = Date.now()) {
  const rec = pinAttempts.get(ip) || { fails: 0, firstFailAt: nowMs, lockedUntil: 0 };
  if (nowMs - rec.firstFailAt > PIN_FAIL_WINDOW_MS) {
    rec.fails = 0;
    rec.firstFailAt = nowMs;
    rec.lockedUntil = 0;
  }
  rec.fails += 1;
  if (rec.fails >= PIN_MAX_FAILS) {
    const step = rec.fails - PIN_MAX_FAILS;
    rec.lockedUntil = nowMs + Math.min(PIN_LOCK_BASE_MS * 2 ** step, PIN_LOCK_MAX_MS);
  }
  pinAttempts.set(ip, rec);
  // Evict tertua supaya peta tidak tumbuh tanpa batas (kelas bug K3).
  while (pinAttempts.size > 5000) {
    const oldest = pinAttempts.keys().next().value;
    if (oldest === undefined) break;
    pinAttempts.delete(oldest);
  }
  return rec;
}

function recordPinSuccess(ip) {
  pinAttempts.delete(ip);
}

function supabaseOrNull(res) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    res.status(503).json({
      error: 'Panel admin belum aktif — Supabase belum dipasang di Vercel.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return null;
  }
  return createSupabaseClient({ url, key });
}

export default async function handler(req, res) {
  const pin = pinMatches(req);
  if (pin === null) {
    return res.status(503).json({
      error: 'Panel admin belum aktif — ADMIN_PIN belum dipasang di Vercel.',
      code: 'ADMIN_PIN_NOT_CONFIGURED',
    });
  }
  // Lockout progresif (T7): IP yang terkunci ditolak 429 tanpa
  // memeriksa PIN (jangan bocorkan apakah PIN-nya benar).
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  if (pinLocked(ip)) {
    return res.status(429).json({ error: 'Terlalu banyak percobaan PIN yang salah. Coba lagi nanti.' });
  }
  if (!pin) {
    recordPinFailure(ip);
    return res.status(401).json({ error: 'PIN salah.' });
  }
  recordPinSuccess(ip);

  const supabase = supabaseOrNull(res);
  if (!supabase) return; // respons 503 sudah dikirim

  try {
    if (req.method === 'GET') {
      const reports = await supabase.list('taskai_payment_reports', { limit: 100 });
      const list = Array.isArray(reports) ? reports : [];
      // Kode redeem TIDAK PERNAH ikut di GET (hanya di respons POST
      // verify) — buang dari daftar walau tersimpan di baris laporan.
      const safeList = list.map((r) => {
        if (!r || typeof r !== 'object') return r;
        const { redeem_code: _redeemCode, ...rest } = r;
        return rest;
      });
      return res.status(200).json({
        reports: safeList,
        pendingCount: list.filter((r) => r.status === 'pending').length,
      });
    }

    if (req.method === 'POST') {
      const { id, action } = req.body || {};
      if (!id || (action !== 'verify' && action !== 'reject')) {
        return res.status(400).json({ error: 'Permintaan tidak valid.' });
      }
      const status = action === 'verify' ? 'verified' : 'rejected';
      if (!isValidReportStatus(status)) {
        return res.status(400).json({ error: 'Status tidak valid.' });
      }
      // Klaim ATOMIK (T8, 1 Des 2026): hanya baris yang MASIH pending
      // yang bisa diubah. patchWhere mengembalikan [] bila baris sudah
      // diklaim (verify/reject ganda atau bersamaan) — dulu update()
      // tanpa filter status membuat verify 2x menghasilkan DUA kode
      // redeem berbeda untuk satu laporan.
      const claimed = await supabase.patchWhere(
        'taskai_payment_reports',
        `id=eq.${encodeURIComponent(id)}&status=eq.pending`,
        { status }
      );
      const updated = Array.isArray(claimed) ? claimed[0] : null;
      if (!updated) {
        // Bedakan "tidak ada" (404) dari "sudah diproses" (409) —
        // GET ini hanya untuk pesan error; klaim di atas tetap atomik.
        const existing = await supabase.get('taskai_payment_reports', id).catch(() => null);
        if (!existing) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        return res.status(409).json({ error: 'Laporan ini sudah diproses (bukan pending lagi).' });
      }

      if (action === 'reject') {
        // Batalkan kode redeem yang mungkin pernah diterbitkan untuk
        // laporan ini (T8). Best-effort: skema lama belum punya kolom
        // redeem_code / status 'revoked' — kegagalan dicatat saja,
        // reject tetap berhasil (laporan sudah rejected).
        if (updated.redeem_code) {
          try {
            await supabase.patchWhere(
              'taskai_redeem_codes',
              `code=eq.${encodeURIComponent(updated.redeem_code)}`,
              { status: 'revoked' }
            );
          } catch (e) {
            console.log(JSON.stringify({
              taskai_admin_reports: true, event: 'revoke_failed',
              message: String((e && e.message) || e).slice(0, 200),
              ts: new Date().toISOString(),
            }));
          }
        }
        return res.status(200).json({ ok: true, status: 'rejected' });
      }

      // Verifikasi: buat kode redeem untuk paket laporan itu.
      // Coba sampai 3x kalau kebetulan kode sudah ada (primary key).
      let redeemCode = null;
      try {
        for (let attempt = 0; attempt < 3 && !redeemCode; attempt++) {
          const candidate = generateRedeemCode(updated.plan);
          try {
            await supabase.insert('taskai_redeem_codes', {
              code: candidate,
              plan: updated.plan,
              status: 'unused',
            });
            redeemCode = candidate;
          } catch (e) {
            if (attempt === 2) throw e;
          }
        }
      } catch (e) {
        redeemCode = null;
      }
      if (!redeemCode) {
        // Kompensasi (T8): JANGAN tinggalkan laporan 'verified' tanpa
        // kode — kembalikan ke pending supaya bisa diverifikasi ulang.
        try {
          await supabase.patchWhere(
            'taskai_payment_reports',
            `id=eq.${encodeURIComponent(id)}&status=eq.verified`,
            { status: 'pending' }
          );
        } catch (_) {}
        return res.status(502).json({ error: 'Gagal membuat kode redeem. Laporan dikembalikan ke pending — coba verifikasi lagi.' });
      }
      // Simpan kode di baris laporan supaya reject nanti bisa
      // membatalkannya. Best-effort: kolom redeem_code butuh migrasi
      // skema (lihat supabase-schema-payment-reports.sql); bila kolom
      // belum ada, kode tetap tersimpan di taskai_redeem_codes dan
      // dikembalikan di respons ini.
      try {
        await supabase.patchWhere(
          'taskai_payment_reports',
          `id=eq.${encodeURIComponent(id)}`,
          { redeem_code: redeemCode }
        );
      } catch (e) {
        console.log(JSON.stringify({
          taskai_admin_reports: true, event: 'redeem_code_not_stored',
          message: String((e && e.message) || e).slice(0, 200),
          ts: new Date().toISOString(),
        }));
      }
      return res.status(200).json({ ok: true, status: 'verified', redeemCode });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.log(JSON.stringify({
      taskai_admin_reports: true, event: 'error',
      message: String((e && e.message) || e).slice(0, 200),
      ts: new Date().toISOString(),
    }));
    return res.status(502).json({ error: 'Gagal memproses permintaan. Coba lagi.' });
  }
}
