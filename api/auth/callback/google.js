// Task AI — callback OAuth Google (api/auth/callback/google.js).
// Dibangun 26 Nov 2026.
//
// Alur: pengguna klik Hubungkan → popup ke Google → Google redirect ke
// sini dengan ?code=... → server tukar code jadi token (pakai
// GOOGLE_CLIENT_ID/SECRET dari env, tidak pernah ke browser) → halaman
// ini (same-origin) menyimpan token ke localStorage browser pengguna
// (`taskai_google_tokens_v1`) lalu menutup popup sendiri.
// Token HANYA ada di browser pengguna — server tidak menyimpannya.
// State dicek di halaman (sessionStorage) untuk mencegah CSRF.

import { exchangeCode, fetchUserInfo, googleEnv } from "../../../lib/connectors/google.js";

export const config = { maxDuration: 30 };

const esc = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Beri tahu tab utama (opener) bahwa OAuth selesai — sukses atau gagal —
// supaya status konektor di Task AI langsung refresh tanpa menunggu
// polling. Di HP Android, tab utama bisa di-suspend saat tab Google aktif,
// jadi sinyal eksplisit ini lebih andal daripada polling saja.
const notifyScript = (type) =>
  `<script>(function(){try{if(window.opener)window.opener.postMessage({type:${JSON.stringify(type)}},window.location.origin);}catch(e){}})();</script>`;

function page({ title, body, script = "" }) {
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#faf6ef;color:#1f1a17;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;box-sizing:border-box}
.card{max-width:420px;width:100%;background:#fffdf8;border:1px solid #e8ddc9;border-radius:16px;padding:28px 24px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.06)}
h1{font-size:20px;margin:0 0 8px}.ok{font-size:40px}.err{font-size:40px}
p{color:#6b6259;font-size:15px;line-height:1.6;margin:8px 0}
button{margin-top:14px;background:#1f1a17;color:#fff;border:0;border-radius:999px;padding:10px 22px;font-size:15px;cursor:pointer}
small{display:block;margin-top:16px;color:#9a8f82;font-size:12px}
</style></head><body><div class="card">${body}</div>${script}</body></html>`;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const q = req.query || {};
  const code = String(q.code || "");
  const error = String(q.error || "");
  const state = String(q.state || "");

  if (error || !code) {
    const msg =
      error === "access_denied"
        ? "Kamu membatalkan izin Google — konektor tidak terhubung. Kamu bisa coba lagi kapan saja dari Pengaturan → Konektor."
        : "Google tidak mengembalikan kode izin. Coba hubungkan lagi dari Pengaturan → Konektor.";
    return res.status(200).send(
      page({
        title: "Koneksi dibatalkan",
        body: `<div class="err">✕</div><h1>Belum terhubung</h1><p>${esc(msg)}</p><button onclick="window.close()">Tutup jendela ini</button>`,
        script: notifyScript("taskai-google-failed"),
      })
    );
  }

  let tokens;
  try {
    const { clientId, clientSecret } = googleEnv();
    if (!clientId || !clientSecret) throw new Error("Konektor Google belum aktif di server.");
    tokens = await exchangeCode({ code, clientId, clientSecret });
  } catch (e) {
    return res.status(200).send(
      page({
        title: "Gagal terhubung",
        body: `<div class="err">✕</div><h1>Gagal terhubung</h1><p>${esc(String((e && e.message) || e))}</p><button onclick="window.close()">Tutup jendela ini</button>`,
        script: notifyScript("taskai-google-failed"),
      })
    );
  }

  // Userinfo hanya untuk menampilkan email — kalau gagal, token tetap
  // disimpan (koneksi tetap jalan, email tampil kosong).
  let info = null;
  try { info = await fetchUserInfo({ accessToken: tokens.access_token }); } catch (e) {}
  const stored = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: tokens.expires_at,
    scope: tokens.scope,
    email: info ? info.email : "",
    name: info ? info.name : "",
    connected_at: Date.now(),
  };
  // JSON disisipkan ke <script> — escape < supaya tidak bisa menutup tag.
  const payload = JSON.stringify(stored).replace(/</g, "\\u003c");
  const stateJson = JSON.stringify(state).replace(/</g, "\\u003c");
  // Token TIDAK PERNAH lagi ikut di FRAGMENT URL (dihapus 1 Des 2026,
  // K2): fragment berisi token bisa dibuat siapa pun tanpa cek state, lalu
  // aplikasi menyimpannya begitu saja (login CSRF / penukaran akun).
  // localStorage yang ditulis halaman ini (setelah cek state, di TAB
  // YANG SAMA) sudah cukup — tab Task AI pasti membacanya setelah
  // redirect, jadi cadangan fragment tidak dibutuhkan lagi.
  const backUrl = "/?oauth=google-ok";

  return res.status(200).send(
    page({
      title: "Terhubung",
      body: `<div class="ok">✓</div><h1>Akun Google terhubung</h1><p>${esc(info ? `Terhubung sebagai ${info.email}.` : "Akun Googlemu sudah terhubung.")} Kamu akan kembali ke Task AI — konektormu sudah aktif di sana.</p><button onclick="window.location.replace(${JSON.stringify(backUrl)})">Kembali ke Task AI</button><small>Token tersimpan di browser kamu sendiri, bukan di server.</small>`,
      script: `<script>
(function(){
  function notify(type) {
    try { if (window.opener) window.opener.postMessage({ type: type }, window.location.origin); } catch(e){}
  }
  try {
    var state = ${stateJson};
    /* State dibaca dari localStorage (bukan sessionStorage): sessionStorage
       tidak terbagi ke tab baru, jadi cek di HP tidak pernah jalan.
       Fail-CLOSED (1 Des 2026): state harus ADA dan COCOK dengan yang
       tersimpan — kalau tidak bisa diverifikasi, token DITOLAK. Dulu
       fail-open (state kosong tetap menyimpan token) membuka login CSRF. */
    var saved = localStorage.getItem("taskai_google_oauth_state") || "";
    /* Terima state yang cocok dengan nilai tunggal ATAU ada di daftar
       state terakhir (beberapa tab Task AI bisa menimpa satu sama lain —
       state yang lebih baru tidak boleh membatalkan izin yang lebih lama). */
    var okState = false;
    try {
      var arr = JSON.parse(localStorage.getItem("taskai_google_oauth_states") || "[]");
      if (Array.isArray(arr) && state && arr.indexOf(state) >= 0) okState = true;
    } catch (e) {}
    if (!state || (state !== saved && !okState)) {
      document.querySelector("p").textContent = "Verifikasi keamanan gagal (state tidak cocok atau tidak ditemukan). Coba hubungkan lagi dari Pengaturan → Konektor.";
      notify("taskai-google-failed");
      return;
    }
    localStorage.setItem("taskai_google_tokens_v1", ${payload});
    try { localStorage.removeItem("taskai_google_oauth_state"); } catch(e){}
    try { localStorage.removeItem("taskai_google_oauth_states"); } catch(e){}
    notify("taskai-google-connected");
    /* JANGAN andalkan window.close() + tab utama: close() sering berhasil
       tapi mengembalikan pengguna ke tab lama (kode lama / browser lain)
       yang tidak pernah melihat tokennya — itulah kenapa status tetap
       "Hubungkan" walau token sudah tersimpan. Selalu kembali ke Task AI
       di TAB INI (tab yang memegang token): navigasi baru memuat kode
       terbaru dan restoreConnectorState() langsung membaca token. */
    setTimeout(function(){ try { window.location.replace(${JSON.stringify(backUrl)}); } catch(e){} }, 1000);
  } catch(e) {
    var p = document.querySelector("p");
    if (p) p.textContent = "Gagal menyimpan token di browser. Coba hubungkan lagi.";
    notify("taskai-google-failed");
  }
})();
</script>`,
    })
  );
}
