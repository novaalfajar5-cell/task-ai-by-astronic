// Task AI — POST /api/payment-report (Vercel serverless).
// Menerima laporan pembayaran langganan dari client (index.html):
// user sudah transfer SeaBank lalu menekan "Saya Sudah Transfer".
// Menyimpan laporan + upload screenshot bukti ke Supabase.
//
// Body: { plan, amount, reportCode?, deviceId?, proofImage? }
//   plan       'astra' | 'astraplus'
//   amount     149000 (Astra) | 299000 (Astra+) — harus cocok dengan harga
//   reportCode kode laporan dari client — DIABAIKAN (T9, 1 Des 2026):
//              kode SELALU dibuat server (generateReportCode) supaya
//              "../evil" dari client tidak bisa jadi nama file bukti.
//   deviceId   pengenal perangkat user (opsional, untuk pelacakan)
//   proofImage data URL gambar (data:image/jpeg;base64,...) atau null
//
// Balasan sukses: { ok: true, reportCode }
// Gagal validasi: 400 { error }. Supabase belum siap: 503 { error }.
//
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY dibaca dari process.env SAJA
// (server-side). TIDAK PERNAH ada key di kode ini, dan service key
// TIDAK PERNAH dikirim ke client.
import {
  PLAN_PRICES,
  PROOF_BUCKET,
  createSupabaseClient,
  generateReportCode,
  isSafeReportCode,
  parseProofDataUrl,
  validatePaymentReport,
} from '../lib/payment.js';

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { plan, amount, deviceId, proofImage } = req.body || {};

  // Validasi harga di server (client tidak boleh dipercaya soal jumlah).
  const invalid = validatePaymentReport({ plan, amount });
  if (invalid) return res.status(400).json({ error: invalid });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(503).json({
      error: 'Laporan pembayaran belum aktif — Supabase belum dipasang di Vercel.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
  }

  // Kode laporan SELALU dari server (T9, 1 Des 2026) — reportCode dari
  // client DIABAIKAN sepenuhnya. Allowlist sebagai pengaman kedua bila
  // kode dipakai sebagai nama file di Storage.
  const code = generateReportCode();
  if (!isSafeReportCode(code)) {
    return res.status(500).json({ error: 'Gagal membuat kode laporan. Coba lagi.' });
  }
  const supabase = createSupabaseClient({ url, key });

  try {
    const proof = parseProofDataUrl(proofImage);
    if (proofImage && !proof) {
      return res.status(400).json({ error: 'Bukti transfer harus gambar JPG/PNG/WebP, maks. 5 MB.' });
    }
    // 1) Simpan baris DULU (tanpa bukti) — bila insert gagal, tidak ada
    //    file yatim di Storage. Dulu upload dulu baru insert: insert
    //    gagal (502) tapi file sudah menimpa bukti lain.
    const inserted = await supabase.insert('taskai_payment_reports', {
      report_code: code,
      plan,
      amount: PLAN_PRICES[plan],
      proof_url: null,
      proof_uploaded: false,
      status: 'pending',
      device_id: typeof deviceId === 'string' ? deviceId.slice(0, 128) : null,
    });
    const rowId = inserted && inserted.id;
    // 2) Upload bukti (upsert MATI — lihat lib/payment.js).
    if (proof) {
      let proofUrl = null;
      try {
        proofUrl = await supabase.upload(
          PROOF_BUCKET,
          `${code}.${proof.ext}`,
          proof.buffer,
          proof.mime
        );
      } catch (e) {
        // Upload gagal: hapus baris supaya tidak ada laporan tanpa bukti.
        if (rowId) await supabase.del('taskai_payment_reports', rowId).catch(() => {});
        throw e;
      }
      // 3) Tautkan bukti ke baris. Bila update gagal, hapus file yatim
      //    + barisnya supaya tidak ada yang tertinggal setengah jalan.
      try {
        await supabase.update('taskai_payment_reports', rowId, {
          proof_url: proofUrl,
          proof_uploaded: true,
        });
      } catch (e) {
        await supabase.remove(PROOF_BUCKET, `${code}.${proof.ext}`).catch(() => {});
        if (rowId) await supabase.del('taskai_payment_reports', rowId).catch(() => {});
        throw e;
      }
    }
    return res.status(200).json({ ok: true, reportCode: code });
  } catch (e) {
    console.log(JSON.stringify({
      taskai_payment_report: true, event: 'error',
      message: String((e && e.message) || e).slice(0, 200),
      ts: new Date().toISOString(),
    }));
    return res.status(502).json({ error: 'Gagal menyimpan laporan pembayaran. Coba lagi.' });
  }
}
