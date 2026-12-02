/**
 * Discovery skill — Fase 1 Universal Skill Engine (proposal §3.2).
 *
 * Memilih skill yang relevan dari pesan pengguna + lampiran. Aturan:
 *  - maksimal 3 skill aktif per percakapan (hemat token)
 *  - skill hanya aktif kalau tier pengguna mengizinkan
 *  - skill PDF aktif kalau ada lampiran PDF (atau pengguna jelas
 *    membahas PDF yang dilampirkan)
 *  - skill konektor (email, connectors) HANYA aktif kalau konektor
 *    yang bersangkutan sudah terhubung (param `connectors`, mis.
 *    { gmail: true, drive: false }). Tanpa itu, pesan pengguna tidak
 *    mengaktifkan skill konektor — chat.js memberi jawaban biasa dan
 *    menyarankan menghubungkan konektor di Pengaturan. Konektor yang
 *    terhubung tetap harus lolos pop izin untuk setiap aksi.
 *
 * planSkills() dipakai server (api/chat.js) untuk
 * memutuskan tool apa yang ditawarkan ke model + instruksi skill apa
 * yang disuntikkan ke system prompt.
 */

import { SKILLS, tierAllowsSkill } from "./registry.js";
import { getTool } from "./tools.js";

const PDF_KEYWORDS = [
  /pdf/i,
  /dokumen/i,
  /ringkas/i,
  /rangkum/i,
  /baca(kan)? (ini|dokumen|file|lampiran)/i,
  /isi (dokumen|file|lampiran)/i,
  /apa isi/i,
  /jelaskan (dokumen|file|isi)/i,
  /simpulkan/i,
  /resume/i,
];

// Coding: blok kode (```) adalah sinyal paling kuat. Kata "kode" saja
// tidak cukup — "kode redeem" / "kode verifikasi" bukan soal pemrograman.
const CODING_CODE_FENCE_RE = /```/;
// Menjalankan/mengetes kode + membaca file GitHub (tool eksekusi "no. 2",
// 29 Nov 2026): sinyal kuat — pengguna meminta aksi, bukan sekadar
// penjelasan. URL github.com/.../blob/... dan raw.githubusercontent.com
// juga memicu skill ini supaya file-nya bisa dibaca lewat tool.
const CODING_EXEC_STRONG = [
  /jalankan kode/i,
  /jalankan (program|script|fungsi|code)/i,
  /tes kode/i,
  /test kode/i,
  /uji kode/i,
  /eksekusi kode/i,
  /baca file di github/i,
  /baca .* github\.com\//i,
  /github\.com\/[\w.-]+\/[\w.-]+\/blob\//i,
  /raw\.githubusercontent\.com\//i,
  /perbaiki bug di repo/i,
];
const CODING_KEYWORDS = [
  /coding/i,
  /\bbug\b/i,
  /\bdebug\b/i,
  /\bscript\b/i,
  /\bsyntax\b/i,
  /arsitektur/i,
  /jelaskan kode/i,
  /perbaiki kode/i,
  /buatkan (kode|fungsi|script|program)/i,
  /(bikin|buatin) (kode|fungsi|script|program)/i,
  /tulis(kan)? (kode|fungsi|script|program)/i,
  /kode (program|javascript|python|html|css|java|php|typescript|golang|rust)/i,
  /fungsi (javascript|python|php|java)/i,
  /error (di )?(kode|program|script|fungsi)/i,
  /error (di )?(website|web|aplikasi)/i,
  /\berror \d{3}\b/i,
  /(website|web|aplikasi)(ku|mu|nya)? (nggak|tidak|gak) bisa dibuka/i,
  // Membangun web/app adalah coding — berpasangan dengan skill
  // frontend-design (desain dulu skor 80, baru kode skor 60).
  /buatkan (website|web|aplikasi|landing page|halaman web)/i,
  /(bikin|buatin) (website|web|aplikasi|landing page|halaman web)/i,
  /jalankan (kode|program|script)/i,
  /\brepo\b/i,
  /baca .* github/i,
];
const CODING_NOT_CODE_RE = /kode (redeem|verifikasi|otp|promo|voucher)/i;

// Terjemahan: kata kerja terjemah adalah sinyal kuat; "ke bahasa X" sedang.
const TRANSLATE_STRONG = /terjemah|translate|artikan|diterjemahkan|\bartinya\b|apa bahasa (inggris|indonesia|mandarin|jepang|arab|korea|jerman|prancis|spanyol)nya/i;
const TRANSLATE_MEDIUM = /ke bahasa (inggris|indonesia)|in english|into english|to english|dalam bahasa inggris/i;

// Pencarian web: permintaan eksplisit untuk mencari / info terkini.
const WEB_SEARCH_STRONG = [
  /cari(kan)? di (internet|web|google)/i,
  /\bsearch\b/i,
  /googling/i,
  /berita terbaru/i,
  /info terbaru/i,
  /harga terbaru/i,
  /\bris(et|earch)\b/i,
];
const WEB_SEARCH_WEAK = /terbaru|terkini|\bberita\b/i;

// Riset mendalam: permintaan meneliti topik dari berbagai sumber.
// Lebih kuat dari web-search biasa karena riset = beberapa pencarian
// + laporan terstruktur (skill research memakai tool web.search yang
// sama, jadi keduanya boleh aktif bersamaan — tool di-dedupe di
// planSkills).
const RESEARCH_STRONG = /riset mendalam|penelitian|analisis mendalam|laporan riset|kajian mendalam/i;
const RESEARCH_MEDIUM = /\bris(et|earch)\b|\banalisis\b|bandingkan|cari tahu/i;

// Penulisan: permintaan bantuan menulis (caption, email, esai, surat,
// cerita, artikel, copy). "Tulis kode" BUKAN penulisan — itu coding.
const WRITING_STRONG = [
  /buatkan (caption|email|esai|surat|cerita|artikel|copy)/i,
  /tulis(kan)? (caption|email|esai|surat|cerita|artikel|copy)/i,
  /bantu (nulis|menulis|tulis) (caption|email|esai|surat|cerita|artikel)/i,
  /buatkan? (pidato|makalah|laporan|teks)/i,
  /(bikin|buatin) (caption|email|esai|surat|cerita|artikel|copy|pidato|makalah|laporan|teks)/i,
  /tulis(kan)? (pidato|makalah|laporan|teks)/i,
  /\bcaption\b/i,
  // File Word: "buatkan docx" / "file docx" / "dokumen word" — tanpa kata
  // caption/esai/dll pola di atas tidak kena, jadi skill Penulisan tidak
  // pernah aktif dan model menjawab "tidak bisa buat docx" (bug 30 Nov 2026).
  /\bdocx\b/i,
  /dokumen word/i,
  /file word/i,
];
const WRITING_MEDIUM = /\bnulis\b|menulis|\besai\b|surat lamaran|copywriting|pidato|makalah/i;
const WRITING_NOT_WRITING_RE = /tulis(kan)? (kode|fungsi|script|program)/i;

// Desain frontend: permintaan mendesain tampilan web/app. Yang kuat
// adalah desain tampilan web/app ("desain landing page", "buatkan
// website"); "desain" saja skor sedang, kecuali desain non-web
// (logo/poster/banner) yang bukan ranah skill ini.
const FRONTEND_DESIGN_STRONG = [
  /desain (website|web|halaman|landing|aplikasi|ui|tampilan|dashboard)/i,
  /buatkan (website|web|landing page|halaman web|aplikasi|dashboard)/i,
  /(bikin|buatin) (website|web|landing page|halaman web|aplikasi|dashboard)/i,
  /buat (website|web|landing page|halaman web)/i,
  /landing page/i,
  /tampilan (website|web|halaman|aplikasi|dashboard)/i,
  /redesain (website|web|halaman|tampilan)/i,
  /desain (ui|ux)/i,
];
const FRONTEND_DESIGN_MEDIUM = /\b(desain|design)\b/i;
const FRONTEND_DESIGN_NOT_WEB_RE = /desain (logo|poster|banner|flyer|kartu nama|stiker|kaos|kemasan)/i;

// Presentasi PowerPoint: permintaan membuat/mengedit slide deck.
// "Buatkan presentasi/pitch deck/slide" kuat; kata "presentasi"/
// "slide" saja sedang. "Desain logo" dan "tulis kode" bukan presentasi.
const PPTX_STRONG = [
  /buatkan? (presentasi|pitch deck|slide deck|deck|slide)/i,
  /(bikin|buatin) (presentasi|pitch deck|slide deck|deck|slide)/i,
  /buat (presentasi|pitch deck|slide deck|deck|slide)/i,
  /\bpitch deck\b/i,
  /\bslide deck\b/i,
  /\.pptx?/i,
  /file (pptx?|powerpoint)/i,
  /presentasi (powerpoint|pptx?)/i,
];
const PPTX_MEDIUM = /\b(presentasi|slide|deck|powerpoint|pptx?)\b/i;

// Desain canvas (grafis): permintaan membuat poster/logo/banner/flyer
// dan desain visual statis lainnya. BUKAN desain web/app (itu
// frontend-design) dan bukan presentasi (itu pptx).
const CANVAS_DESIGN_STRONG = [
  /buat(in|kan)? (poster|logo|banner|flyer|spanduk|kartu nama|stiker|desain grafis)/i,
  /bikin (poster|logo|banner|flyer|spanduk|kartu nama|stiker|desain grafis)/i,
  /desain(kan)? (poster|logo|banner|flyer|spanduk|kartu nama|stiker|kaos|kemasan|grafis)/i,
  /\bdesain grafis\b/i,
];
const CANVAS_DESIGN_MEDIUM = /\b(poster|logo|banner|flyer|spanduk|kartu nama|stiker|desain grafis|karya seni)\b/i;

// Art Director (pembuat prompt gambar profesional): permintaan membuat
// gambar — Task AI menulis prompt-nya, BUKAN membuat gambar (Flux
// dihapus 30 Nov 2026). TANPA perlu konektor terhubung.
// "Baca gambar" / "kirim gambar" / "gambar ini" BUKAN permintaan membuat.
const ART_DIRECTOR_STRONG = [
  /buatkan? (gambar|ilustrasi|foto|gambar ai)/i,
  /buat (gambar|ilustrasi|foto)/i,
  /buatin (gambar|ilustrasi|foto)/i,
  /bikin (gambar|ilustrasi|foto)/i,
  /generate (gambar|image|foto)/i,
  /gambarin/i,
  /gambar (realistis|realistic|ai|baru)/i,
  /buatkan? (poster|banner|logo) (dengan )?(gambar|ai)/i,
];
const ART_DIRECTOR_MEDIUM = /\b(gambar|ilustrasi)\b/i;
const ART_DIRECTOR_NOT_RE = /baca (gambar|foto|ilustrasi)|kirim (gambar|foto)|gambar (ini|itu|tersebut|di atas|yang (aku|saya) kirim)|lihat (gambar|foto)/i;

// Spreadsheet: lampiran file adalah sinyal paling kuat (seperti PDF).
const SHEET_KEYWORDS = [
  /spreadsheet/i,
  /\bexcel\b/i,
  /\bxlsx?\b/i,
  /\.csv/i,
  /analisis (data|file|tabel|penjualan)/i,
  /hitung (total|rata-rata|jumlah)/i,
  /(hitungin|itungin)/i,
];
function isSpreadsheetFile(f) {
  if (!f) return false;
  const name = String(f.name || "");
  const type = String(f.type || "");
  return (
    /\.csv$/i.test(name) ||
    /\.xls[xm]?$/i.test(name) ||
    type === "text/csv" ||
    type === "application/vnd.ms-excel" ||
    type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
}

// Konektor yang dikenal skill connectors (1 Des 2026): pola kata kunci
// per konektor DIHAPUS — tool konektor kini selalu tersedia bila
// terhubung, tanpa peduli frasa pengguna (pencocokan frasa saja tidak
// cukup; pengguna tidak boleh dipaksa merangkai prompt dengan kata
// tertentu supaya tool muncul). Daftar ini hanya menghitung konektor
// mana yang terhubung (lihat discoverSkills).
const CONNECTOR_NAMES = ["drive", "sheets", "docs", "forms", "notion", "calendar"];

// === Skill khusus Arunika 5.2 (27 Nov 2026) ===
// Gating per-model: skill dengan `models: ["arunika"]` di registry
// hanya aktif bila model yang dipilih adalah Arunika. Skill tanpa
// field models (12 skill lama) aktif untuk semua model. Model yang
// tidak diketahui (null/undefined — pemanggil lama) mengizinkan semua
// supaya perilaku lama tetap jalan.
export function modelAllowsSkill(model, skill) {
  if (!skill || !Array.isArray(skill.models) || skill.models.length === 0) return true;
  if (!model) return true;
  return skill.models.includes(String(model).toLowerCase().trim());
}

// Doc co-authoring: permintaan menulis dokumen substansial secara
// bertahap (proposal, spesifikasi, decision doc, PRD, RFC).
const DOC_COAUTHORING_STRONG = [
  /proposal/i,
  /spesifikasi/i,
  /decision doc/i,
  /\bprd\b/i,
  /\brfc\b/i,
  /dokumen kerja/i,
  /bantu (aku |saya )?(tulis|buat|nulis|bikin) dokumen/i,
  /bikin (proposal|spesifikasi|dokumen kerja|dokumen)/i,
];
const DOC_COAUTHORING_MEDIUM = /\bdokumen\b/i;

// Docx edit: permintaan MENGEDIT file Word yang sudah ada (bukan
// membuat baru — itu skill Penulisan). Butuh konektor Drive terhubung.
const DOCX_STRONG = [
  /edit (file |dokumen )?(word|docx)/i,
  /ubah (file |dokumen )?(word|docx)/i,
  /revisi (file |dokumen )?(word|docx)/i,
  /perbaiki (file |dokumen )?(word|docx)/i,
  /(bikin|buatin) (file |dokumen )?(word|docx)/i,
  /tracked changes/i,
  /lacak perubahan/i,
  /\.docx/i,
];
const DOCX_MEDIUM = /(edit|ubah|revisi) (file|dokumen) (yang sudah ada|ini)/i;

// Skill creator: permintaan membuat / memperbaiki / menguji skill.
const SKILL_CREATOR_STRONG = [
  /buat(kan)? skill/i,
  /bikin skill/i,
  /perbaiki skill/i,
  /uji skill/i,
  /evaluasi skill/i,
  /skill baru/i,
  /kemampuan baru/i,
];
const SKILL_CREATOR_MEDIUM = /\bskill\b/i;

// Theme factory: permintaan memberi tema pada slide/dokumen/halaman.
const THEME_FACTORY_STRONG = [
  /tema (slide|presentasi|dokumen|halaman)/i,
  /ganti tema/i,
  /palet warna/i,
  /beri tema/i,
  /tema profesional/i,
  /percantik (slide|presentasi|dokumen|halaman)/i,
  /desain (slide|presentasi|dokumen|halaman)/i,
];
const THEME_FACTORY_MEDIUM = /\btema\b/i;

// Algorithmic art: permintaan seni generatif / p5.js.
const ALGORITHMIC_ART_STRONG = [
  /seni generatif/i,
  /generative art/i,
  /algorithmic art/i,
  /seni algoritma/i,
  /flow field/i,
  /particle system/i,
  /\bp5\.?js\b/i,
  /gambar (dari|lewat|dengan) kode/i,
  /seni (dari|lewat|dengan) kode/i,
];
const ALGORITHMIC_ART_MEDIUM = /seni (yang )?dibuat (lewat|dengan|dari) kode/i;

// Internal comms: permintaan komunikasi internal perusahaan.
const INTERNAL_COMMS_STRONG = [
  /update 3P/i,
  /\b3p\b/i,
  /newsletter perusahaan/i,
  /laporan status/i,
  /pengumuman internal/i,
  /FAQ perusahaan/i,
  /komunikasi internal/i,
  /pengumuman (buat|untuk) (karyawan|tim|perusahaan)/i,
  /update (mingguan|pimpinan|proyek)/i,
];
const INTERNAL_COMMS_MEDIUM = /\bnewsletter\b/i;

// Perencanaan strategis (area 2 spec Arunika): permintaan rencana,
// roadmap, strategi, atau penjadwalan kerja bertahap.
const PLANNING_STRONG = [
  /rencana strategis/i,
  /pecah proyek/i,
  /\broadmap\b/i,
  /rencana (proyek|bisnis|kerja|peluncuran)/i,
  /buat(kan)? (rencana|roadmap|timeline|jadwal kerja)/i,
  /strategi (mencapai|untuk)/i,
];
const PLANNING_MEDIUM = /\brencana\b|\btahapan\b|\bmilestone\b/i;

// Kesehatan (area baru 27 Nov 2026): pertanyaan kesehatan, gejala,
// pertolongan pertama, atau kebiasaan hidup sehat.
const KESEHATAN_STRONG = [
  /kesehatan/i,
  /gejala/i,
  /\bsakit\b/i,
  /penyakit/i,
  /luka bakar/i,
  /pertolongan pertama/i,
  /\bflu\b/i,
  /\bpilek\b/i,
  /demam/i,
  /pusing/i,
  /diabetes/i,
  /tekanan darah/i,
  /kolesterol/i,
  /vitamin/i,
  /\bgizi\b/i,
  /pola hidup sehat/i,
  /\bobat\b/i,
  /nggak enak badan/i,
  /gak enak badan/i,
  /tidak enak badan/i,
  /mules/i,
  /meriang/i,
  /masuk angin/i,
];
const KESEHATAN_MEDIUM = /\bsehat\b/i;

// Matematika (area 1 spec Arunika): soal hitung atau matematika.
const MATEMATIKA_STRONG = [
  /matematika/i,
  /hitung/i,
  /berhitung/i,
  /persamaan/i,
  /aljabar/i,
  /integral/i,
  /turunan/i,
  /pecahan/i,
  /persen/i,
  /%/,
  /diskon/i,
  /(itungin|hitungin)/i,
  /\d+\s+[+\-×x*\/]\s+\d+/i,
  /\brumus\b/i,
  /soal (hitung|matematika)/i,
];
const MATEMATIKA_MEDIUM = /aritmetika|geometri|statistika dasar/i;

// Analisis data (area 5 + 8 spec Arunika): permintaan menganalisis
// data, tabel, atau spreadsheet yang diberikan pengguna.
const ANALISIS_DATA_STRONG = [
  /analisis data/i,
  /analisa data/i,
  /tren data/i,
  /pola (data|dari data)/i,
  /rangkum data/i,
  /bandingkan data/i,
  /\bstatistik\b/i,
  /anomali/i,
  /\binsight\b/i,
  /visualisasi data/i,
  /dari (data|tabel|spreadsheet) ini/i,
];
const ANALISIS_DATA_MEDIUM = /\bdata\b/i;

// Tutor (area 9 + 10 spec Arunika): permintaan diajar atau dijelaskan
// sesuatu, latihan soal, atau kuis.
const TUTOR_STRONG = [
  /ajari/i,
  /ajarkan/i,
  /belajar/i,
  /\btutor\b/i,
  /les privat/i,
  /latihan soal/i,
  /\bkuis\b/i,
  /buatkan soal/i,
  /(bikin|buatin) soal/i,
  /jelasin/i,
  /jelaskan .* (untuk pemula|dengan sederhana|seperti anak)/i,
];
const TUTOR_MEDIUM = /jelaskan (dengan|secara) (sederhana|mudah|gampang)/i;

// Kimia — Reaksi, Stoikiometri, dan Tabel Periodik (mata pelajaran Arunika, 29 Nov 2026).
const KIMIA_STRONG = [
  /kimia/i,
  /stoikiometri/i,
  /tabel periodik/i,
  /reaksi kimia/i,
  /asam basa/i,
  /persamaan reaksi/i,
  /unsur kimia/i,
  /senyawa kimia/i,
  /larutan kimia/i,
  /mendidih/i,
  /titik didih/i,
];
const KIMIA_MEDIUM = /larutan|senyawa/i;

// Fisika — Mekanika, Listrik, dan Optik (mata pelajaran Arunika, 29 Nov 2026).
const FISIKA_STRONG = [
  /fisika/i,
  /mekanika/i,
  /hukum newton/i,
  /listrik/i,
  /magnet/i,
  /optik/i,
  /gelombang/i,
  /termodinamika/i,
  /kinematika/i,
  /langit (berwarna )?biru/i,
  /warna langit/i,
];
const FISIKA_MEDIUM = /energi kinetik|usaha dan energi/i;

// Biologi — Sel, Genetik, dan Ekologi (mata pelajaran Arunika, 29 Nov 2026).
const BIOLOGI_STRONG = [
  /biologi/i,
  /fotosintesis/i,
  /genetika/i,
  /respirasi/i,
  /anatomi/i,
  /mitosis/i,
  /meiosis/i,
  /\bDNA\b/i,
  /daun/i,
  /daun (berwarna )?hijau/i,
  // "ekosistem Google" BUKAN biologi (bug 1 Des 2026: prompt tes
  // ekosistem Google malah memicu skill biologi skor 80 dan menggeser
  // skill connectors keluar dari 3 skill teratas).
  /ekosistem(?!\s+google)/i,
];
const BIOLOGI_MEDIUM = /rantai makanan|sel darah/i;

// Bahasa Inggris — Grammar, Vocab, dan Percakapan (mata pelajaran Arunika, 29 Nov 2026).
const BAHASA_INGGRIS_STRONG = [
  /bahasa inggris/i,
  /grammar/i,
  /vocabulary/i,
  /tenses/i,
  /toefl/i,
  /ielts/i,
  /percakapan bahasa inggris/i,
  /latihan speaking/i,
  /belajar bahasa inggris/i,
  /^(what|how|why|when|where|who|which|is|are|can|could|should|would|do|does|did|tell|explain|define)\b/i,
];
const BAHASA_INGGRIS_MEDIUM = /speaking|listening/i;

// Bahasa Indonesia — Menulis, Sastra, dan EYD (mata pelajaran Arunika, 29 Nov 2026).
const BAHASA_INDONESIA_STRONG = [
  /bahasa indonesia/i,
  /\bEYD\b/i,
  /ejaan/i,
  /puisi/i,
  /cerpen/i,
  /pantun/i,
  /teks eksposisi/i,
  /teks argumentasi/i,
  /sastra indonesia/i,
  /kalimat/i,
  /tata bahasa/i,
];
const BAHASA_INDONESIA_MEDIUM = /majas|PUEBI/i;

// Sejarah — Indonesia dan Dunia (mata pelajaran Arunika, 29 Nov 2026).
const SEJARAH_STRONG = [
  /sejarah/i,
  /proklamasi/i,
  /kerajaan majapahit/i,
  /perang dunia/i,
  /kolonial/i,
  /reformasi/i,
  /\bVOC\b/i,
  /merdeka/i,
];
const SEJARAH_MEDIUM = /kerajaan\b|penjajahan/i;

// Geografi — Peta, Iklim, dan Bumi (mata pelajaran Arunika, 29 Nov 2026).
const GEOGRAFI_STRONG = [
  /geografi/i,
  /lempeng tektonik/i,
  /gempa bumi/i,
  /gunung berapi/i,
  /atmosfer/i,
  /hidrosfer/i,
  /peta topografi/i,
  /danau/i,
  /gunung/i,
  /sungai/i,
  /pulau/i,
];
const GEOGRAFI_MEDIUM = /iklim|curah hujan/i;

// Ekonomi — Mikro, Makro, dan Pasar (mata pelajaran Arunika, 29 Nov 2026).
const EKONOMI_STRONG = [
  /ekonomi/i,
  /inflasi/i,
  /permintaan dan penawaran/i,
  /\bPDB\b/i,
  /pasar modal/i,
  /APBN/i,
  /pajak/i,
  /moneter/i,
  /harga .* (naik|turun|melonjak|anjlok)/i,
  /fiskal/i,
];
const EKONOMI_MEDIUM = /elastisitas|pasar bebas/i;

// Informatika — Dasar Komputer dan Coding untuk Pelajar (mata pelajaran Arunika, 29 Nov 2026).
const INFORMATIKA_STRONG = [
  /informatika/i,
  /bilangan biner/i,
  /flowchart/i,
  /sistem operasi/i,
  /jaringan komputer/i,
  /dasar komputer/i,
  /\b(ram|cpu|gpu|laptop|hp|smartphone|komputer)(ku|mu|nya)?\b/i,
];
const INFORMATIKA_MEDIUM = /algoritma\b/i;

// Sosiologi — Masyarakat dan Interaksi Sosial (mata pelajaran Arunika, 29 Nov 2026).
const SOSIOLOGI_STRONG = [
  /sosiologi/i,
  /stratifikasi sosial/i,
  /interaksi sosial/i,
  /norma sosial/i,
  /lembaga sosial/i,
  /mobilitas sosial/i,
  /konflik sosial/i,
  /\borang demo\b/i,
  /demonstrasi/i,
  /masyarakat/i,
];
const SOSIOLOGI_MEDIUM = /penyimpangan sosial|nilai sosial/i;

// PPKN — Kewarganegaraan, Konstitusi, dan Demokrasi (mata pelajaran Arunika, 29 Nov 2026).
const PPKN_STRONG = [
  /ppkn/i,
  /pancasila/i,
  /UUD 1945/i,
  /konstitusi/i,
  /demokrasi/i,
  /hak asasi manusia/i,
  /kewarganegaraan/i,
  /pemilu/i,
  /Bhinneka Tunggal Ika/i,
  /politik/i,
];
const PPKN_MEDIUM = /hak asasi|lembaga negara/i;

// Statistika & Probabilitas — Data, Distribusi, dan Peluang (mata pelajaran Arunika, 29 Nov 2026).
const STATISTIKA_PROBABILITAS_STRONG = [
  /statistika/i,
  /probabilitas/i,
  /distribusi normal/i,
  /mean median modus/i,
  /standar deviasi/i,
  /regresi/i,
  /uji hipotesis/i,
  /peluang/i,
  /varians/i,
];
const STATISTIKA_PROBABILITAS_MEDIUM = /rata-rata|median|modus/i;

// Kalkulus & Aljabar Linear — Turunan, Integral, dan Matriks (mata pelajaran Arunika, 29 Nov 2026).
const KALKULUS_ALJABAR_LINEAR_STRONG = [
  /kalkulus/i,
  /integral/i,
  /turunan/i,
  /limit fungsi/i,
  /matriks/i,
  /aljabar linear/i,
  /diferensial/i,
  /vektor/i,
];
const KALKULUS_ALJABAR_LINEAR_MEDIUM = /turunan parsial|integral tentu/i;

// Akuntansi & Manajemen Keuangan — Laporan Keuangan dan Analisis Rasio (mata pelajaran Arunika, 29 Nov 2026).
const AKUNTANSI_MANAJEMEN_KEUANGAN_STRONG = [
  /akuntansi/i,
  /laporan keuangan/i,
  /neraca/i,
  /jurnal umum/i,
  /analisis rasio/i,
  /arus kas/i,
  /manajemen keuangan/i,
  /budgeting/i,
];
const AKUNTANSI_MANAJEMEN_KEUANGAN_MEDIUM = /rasio keuangan|laba rugi/i;

// Metodologi Penelitian & Skripsi — Dari Judul sampai Daftar Pustaka (mata pelajaran Arunika, 29 Nov 2026).
const METODOLOGI_PENELITIAN_SKRIPSI_STRONG = [
  /metodologi penelitian/i,
  /skripsi/i,
  /\btesis\b/i, // \b agar "fotosintesis/sintesis/hipotesis" TIDAK cocok (bug 1 Des 2026, kelas yang sama dengan "ekosistem Google" -> biologi).
  /bab 1/i,
  /rumusan masalah/i,
  /tinjauan pustaka/i,
  /sitasi/i,
  /daftar pustaka/i,
  /penelitian kuantitatif/i,
  /penelitian kualitatif/i,
];
const METODOLOGI_PENELITIAN_SKRIPSI_MEDIUM = /kuesioner|populasi dan sampel/i;

// Psikologi — Dasar-Dasar Perilaku Manusia (mata pelajaran Arunika, 29 Nov 2026).
const PSIKOLOGI_STRONG = [
  /psikologi/i,
  /kepribadian/i,
  /kognitif/i,
  /perilaku manusia/i,
  /psikologi perkembangan/i,
  /teori freud/i,
  /motivasi/i,
  /emosi/i,
  /stres/i,
  /cemas/i,
  /galau/i,
  /overthinking/i,
];
const PSIKOLOGI_MEDIUM = /teori belajar|psikologi sosial/i;

// Hukum — Dasar Hukum dan Hukum Bisnis (mata pelajaran Arunika, 29 Nov 2026).
const HUKUM_STRONG = [
  /hukum/i,
  /hukum pidana/i,
  /hukum perdata/i,
  /hukum bisnis/i,
  /KUHP/i,
  /kontrak/i,
  /perjanjian/i,
  /perdata/i,
  /pidana/i,
  /tilang/i,
  /denda/i,
  /pengadilan/i,
];
const HUKUM_MEDIUM = /gugatan|perjanjian kerja/i;

// Filsafat & Logika — Argumen, Logika, dan Etika (mata pelajaran Arunika, 29 Nov 2026).
const FILSAFAT_LOGIKA_STRONG = [
  /filsafat/i,
  /logika/i,
  /silogisme/i,
  /etika/i,
  /epistemologi/i,
  /argumen/i,
  /filsuf/i,
  /logika formal/i,
  /arti hidup/i,
  /makna hidup/i,
];
const FILSAFAT_LOGIKA_MEDIUM = /deduktif|utilitarianisme/i;

// Pemrograman Lanjut — Struktur Data dan Basis Data (mata pelajaran Arunika, 29 Nov 2026).
const PEMROGRAMAN_LANJUT_STRONG = [
  /struktur data/i,
  /basis data/i,
  /linked list/i,
  /binary tree/i,
  /SQL/i,
  /normalisasi/i,
  /pemrograman berorientasi objek/i,
  /\bOOP\b/i,
];
const PEMROGRAMAN_LANJUT_MEDIUM = /query sql|normalisasi data/i;

// Kewirausahaan — Ide Usaha Kecil untuk Pelajar & Mahasiswa (mata pelajaran Arunika, 29 Nov 2026).
const KEWIRAUSAHAAN_STRONG = [
  /kewirausahaan/i,
  /ide bisnis/i,
  /business model canvas/i,
  /\bBMC\b/i,
  /usaha kecil/i,
  /modal usaha/i,
  /validasi ide/i,
  /rencana bisnis sederhana/i,
  /\bjualan\b/i,
  /jualan online/i,
  /mulai (usaha|bisnis|jualan)/i,
  /UMKM/i,
];
const KEWIRAUSAHAAN_MEDIUM = /modal usaha|ide usaha/i;

// Bahasa Asing — Mandarin, Jepang, dan Arab (mata pelajaran Arunika, 29 Nov 2026).
const BAHASA_ASING_STRONG = [
  /bahasa mandarin/i,
  /bahasa jepang/i,
  /bahasa arab/i,
  /belajar mandarin/i,
  /belajar jepang/i,
  /belajar arab/i,
  /hiragana/i,
  /katakana/i,
  /kanji/i,
  /hanzi/i,
  /pinyin/i,
  /bahasa (korea|jerman|perancis|prancis|spanyol|italia|belanda|portugis|rusia|turki|thai|vietnam|hindi)/i,
  /belajar (korea|jerman|perancis|prancis|spanyol|italia|belanda|portugis|rusia|turki|thai|vietnam|hindi)/i,
];
const BAHASA_ASING_MEDIUM = /kosakata mandarin|percakapan jepang/i;

// === Skill khusus Helios 5.5 (27 Nov 2026) ===
// Gating per-model sudah jalan lewat modelAllowsSkill() di atas:
// skill dengan `models: ["helios"]` hanya aktif bila model Helios.
// Cabang kata kunci di bawah mengikuti pola skill Arunika (STRONG 80,
// MEDIUM 60). Skill Helios instruction-only (tanpa tool), jadi cabang
// ini TIDAK menyentuh filter tool konektor (perbaikan bug Groq 413
// "Request too large": hanya tool konektor yang disebut di pesan yang
// dikirim ke model — logika itu ada di cabang "connectors" dan di
// planSkills, dan tidak diubah di sini).

// Advanced Reasoning Engine: permintaan penalaran mendalam —
// mempertimbangkan trade-off, menimbang pro-kontra, berpikir
// langkah demi langkah. "Analisis mendalam" juga memicu research
// (skor 90); keduanya boleh aktif bersamaan.
const ADVANCED_REASONING_STRONG = [
  /penalaran mendalam/i,
  /pikir(kan)? (baik-baik|mendalam|langkah demi langkah)/i,
  /pikirkan (baik-baik|mendalam)/i,
  /pertimbangkan (baik-baik|trade-?off)/i,
  /timbang (baik-baik|pro dan kontra)/i,
  /pro dan kontra/i,
  /analisis (mendalam|kompleks)/i,
  /pikirin/i,
  /mana yang lebih bagus/i,
];
const ADVANCED_REASONING_MEDIUM = /\bpenalaran\b/i;

// Deep Code Understanding: permintaan memahami kode yang ditempel —
// alur data, logika, cara kerja kode. "Jelaskan kode" juga memicu
// skill coding umum (skor 60); keduanya boleh aktif bersamaan.
const DEEP_CODE_STRONG = [
  /jelaskan (alur|logika|cara kerja) (kode|fungsi|program|aplikasi)/i,
  /jelaskan kode/i,
  /alur (kode|data|program|fungsi)/i,
  /cara kerja (kode|fungsi|program|aplikasi)/i,
  /lacak (alur|aliran) (data|kode)/i,
  /pahami kode/i,
  /memahami kode/i,
  /bagaimana (kode|fungsi|program|aplikasi) ini (bekerja|berjalan)/i,
  /ngapain (sih )?(kode|fungsi|program|aplikasi|ini|itu)/i,
  /kode ini ngapain/i,
  /jelasin (kode|fungsi|program|aplikasi|alur|logika|cara kerja)/i,
];
const DEEP_CODE_MEDIUM = /alur data|dependensi (kode|modul|fungsi)|pola (kode|arsitektur)/i;

// Complex Problem Solving: permintaan memecah/menyelesaikan masalah
// besar lewat beberapa jalur solusi.
const COMPLEX_PROBLEM_STRONG = [
  /pecah masalah/i,
  /pecahkan masalah/i,
  /masalah (kompleks|rumit|besar)/i,
  /selesaikan masalah/i,
  /cari solusi/i,
  /cari (jalan keluar|solusi)/i,
  /beberapa (solusi|pendekatan|jalur)/i,
  /solusi (terbaik|alternatif)/i,
  /lagi (pusing|bingung)/i,
];
const COMPLEX_PROBLEM_MEDIUM = /masalah (ini|tersebut) (rumit|kompleks|besar|susah)/i;

// Long-Horizon Planning: rencana bertahap jangka panjang untuk
// pekerjaan besar (ala Plan Mode), sebelum kode ditulis. Berbeda
// dengan skill perencanaan Arunika (rencana/roadmap umum): yang ini
// spesifik rencana pengembangan bertahap.
const LONG_HORIZON_STRONG = [
  /rencana (bertahap|jangka panjang|multi-?fase|fase)/i,
  /plan mode/i,
  /rencana (pengembangan|pembangunan) (aplikasi|website|web|software|sistem)/i,
  /tahapan (proyek|kerja|pengembangan)/i,
  /fase (pengembangan|proyek)/i,
  /sebelum (menulis|mulai) (kode|koding)/i,
  /step by step/i,
];
const LONG_HORIZON_MEDIUM = /jangka panjang|multi-?fase/i;

// Autonomous Debugging: permintaan mencari akar masalah / bug.
// "Bug" saja skor sedang; "debug" dan frasa akar masalah skor kuat.
// Skill coding umum juga memicu kata "bug" (skor 60).
const AUTONOMOUS_DEBUGGING_STRONG = [
  /\bdebug(ging)?\b/i,
  /cari (bug|penyebab|akar masalah)/i,
  /akar masalah/i,
  /kenapa (kode|program|aplikasi|website|fungsi) (ini )?(error|gagal|tidak)/i,
  /penyebab (error|bug|masalah|kegagalan)/i,
  /perbaiki bug/i,
  /(aplikasi|website|web|program|kode)(ku|mu|nya)? (tiba-tiba )?(error|gagal|nggak bisa|tidak bisa|tidak jalan)/i,
  /error (tiba-tiba|sendiri)/i,
];
const AUTONOMOUS_DEBUGGING_MEDIUM = /\bbug\b/i;

// Software Architecture Intelligence: permintaan arsitektur /
// perancangan sistem. "Arsitektur" saja skor sedang (skill coding
// umum juga memicunya, skor 60).
const SOFTWARE_ARCHITECTURE_STRONG = [
  /arsitektur (sistem|aplikasi|software|web)/i,
  /desain (arsitektur|sistem|aplikasi)/i,
  /rancang (sistem|aplikasi|arsitektur)/i,
  /struktur (sistem|aplikasi|proyek|kode)/i,
  /komponen (sistem|aplikasi)/i,
  /skalabilitas/i,
  /microservice/i,
  /monolit/i,
  /nyusun (aplikasi|sistem|website|web|proyek)/i,
];
const SOFTWARE_ARCHITECTURE_MEDIUM = /\barsitektur\b/i;

// Advanced Code Review: permintaan me-review kode/diff yang ditempel.
const ADVANCED_CODE_REVIEW_STRONG = [
  /review kode/i,
  /review (kode|code|diff|pull request)/i,
  /code review/i,
  /tinjau kode/i,
  /periksa kode/i,
  /cek kode/i,
  /kualitas kode/i,
  /apakah kode (ini )?(sudah )?(baik|benar|aman)/i,
  /liat(in)? (kode|code|diff|fungsi|aplikasi)/i,
  /kode (ini )?(sudah )?(benar|bener)( belum)?/i,
  /sudah (benar|bener) belum/i,
];
const ADVANCED_CODE_REVIEW_MEDIUM = /nilai kode|koreksi kode/i;

// Defensive Security Analysis: analisis keamanan defensif atas kode
// tempelan — aliran data, validasi, autentikasi, secrets.
// "Keamanan" saja skor sedang.
const DEFENSIVE_SECURITY_STRONG = [
  /analisis keamanan/i,
  /audit keamanan/i,
  /keamanan (kode|aplikasi|website|sistem)/i,
  /cek keamanan/i,
  /apakah (kode|aplikasi|website|sistem|ini)( ini)? aman/i,
  /celah keamanan/i,
  /aliran data/i,
  /input (tak dipercaya|tidak dipercaya|berbahaya)/i,
  /validasi (input|data)/i,
  /autentikasi/i,
  /\bsecrets?\b/i,
  /login (saya |aku )?(aman|nggak aman|tidak aman)/i,
  /apakah (login|akun)(ku|mu|nya)? aman/i,
];
const DEFENSIVE_SECURITY_MEDIUM = /\bkeamanan\b/i;

// Secure Code Auditing: audit sistematis terhadap kelas kerentanan
// umum. "Audit" saja skor sedang.
const SECURE_AUDITING_STRONG = [
  /audit (kode|keamanan|security)/i,
  /cek kerentanan/i,
  /periksa kerentanan/i,
  /injection/i,
  /\bxss\b/i,
  /\bcsrf\b/i,
  /\bssrf\b/i,
  /path traversal/i,
  /deserialisasi/i,
  /ada (yang )?bahaya/i,
];
const SECURE_AUDITING_MEDIUM = /\baudit\b/i;

// Vulnerability Assessment & Remediation: menilai severity/dampak
// kerentanan + saran perbaikan. "Kerentanan" saja skor sedang.
const VULNERABILITY_STRONG = [
  /nilai (severity|kerentanan|dampak)/i,
  /\bseverity\b/i,
  /dampak (kerentanan|keamanan)/i,
  /perbaiki (kerentanan|celah)/i,
  /saran perbaikan (keamanan|kerentanan)/i,
  /tingkat (keparahan|severity)/i,
  /kerentanan (ini|tersebut) (seberapa|berapa)/i,
  /seberapa bahaya/i,
];
const VULNERABILITY_MEDIUM = /\bkerentanan\b|celah (keamanan|pada kode)/i;

// Threat Modeling: pemodelan ancaman (STRIDE, attack surface).
// "Ancaman" saja skor sedang.
const THREAT_MODELING_STRONG = [
  /threat model(ing)?/i,
  /model ancaman/i,
  /pemodelan ancaman/i,
  /attack surface/i,
  /\bstride\b/i,
  /skenario serangan/i,
  /ancaman (keamanan|terhadap)/i,
  /siapa (saja )?(yang )?(bisa )?(menyerang|nyerang)/i,
  /nyerang/i,
  /penyerang/i,
];
const THREAT_MODELING_MEDIUM = /\bancaman\b/i;

// Phishing Check: cek link/email/pesan mencurigakan — vonis phishing.
// "Mencurigakan" saja skor sedang.
const PHISHING_CHECK_STRONG = [
  /phishing/i,
  /\bscam\b/i,
  /cek link/i,
  /cek url/i,
  /cek (email|pesan) (ini )?(phishing|penipuan|mencurigakan|aman)/i,
  /link (ini )?(aman|phishing|penipuan|palsu|mencurigakan)/i,
  /email (ini )?phishing/i,
  /apakah (link|email|pesan|website|web|url|domain)( ini)? (aman|phishing|penipuan|palsu|mencurigakan)/i,
  /link mencurigakan/i,
  /website (ini )?(palsu|phishing|penipuan)/i,
  /domain (ini )?(aman|phishing|palsu)/i,
  /penipuan (online|link|email)/i,
  /urlhaus/i,
  /cek (apakah )?(ini )?(aman|phishing)/i,
];
const PHISHING_CHECK_MEDIUM = /\bmencurigakan\b/i;

// Breach Check: cek kata sandi/email bocor di data breach (k-anonymity).
// "Bocor" saja skor sedang.
const BREACH_CHECK_STRONG = [
  /data breach/i,
  /kebocoran data/i,
  /have i been pwned/i,
  /\bhibp\b/i,
  /k-anonymity/i,
  /cek kebocoran/i,
  /cek (password|kata sandi|email|akun)(ku|mu)? (bocor|aman)/i,
  /(password|kata sandi)(ku)? (bocor|pernah bocor)/i,
  /email(ku)? (bocor|pernah bocor)/i,
  /akun(ku)? (bocor|pernah bocor|diretas|dihack|di-hack)/i,
  /apakah (password|kata sandi|email|akun)(ku|mu|nya)? (bocor|pernah bocor|aman|diretas)/i,
  /cek (apakah )?(akun|email|password)(ku)? (aman|bocor)/i,
];
const BREACH_CHECK_MEDIUM = /\bbocor\b/i;

// Software Reliability Analysis: skenario kegagalan, edge case,
// error handling, race condition.
const SOFTWARE_RELIABILITY_STRONG = [
  /edge-?case/i,
  /race condition/i,
  /error handling/i,
  /penanganan error/i,
  /skenario kegagalan/i,
  /keandalan/i,
  /reliabilitas/i,
  /kegagalan (sistem|aplikasi|kode)/i,
  /ketergantungan rapuh/i,
  /hardening/i,
  /kadang (error|gagal|crash)/i,
  /dipakai banyak orang/i,
];
const SOFTWARE_RELIABILITY_MEDIUM = /kasus (tepi|pinggir|edge)/i;

// Automated Testing & Verification: rencana + contoh test untuk kode
// tempelan. "Test" saja tidak cukup — harus terkait pengujian kode.
const AUTOMATED_TESTING_STRONG = [
  /buat(kan)? (test|unit test|tes|pengujian)/i,
  /(bikin|buatin|bikinin) (test|unit test|tes|pengujian)/i,
  /tulis (test|tes|pengujian)/i,
  /rencana (test|tes|pengujian)/i,
  /test (unit|integrasi|edge)/i,
  /unit test/i,
  /integration test/i,
  /test case/i,
  /kasus uji/i,
  /pengujian (otomatis|kode|aplikasi)/i,
  /uji (kode|fungsi|aplikasi)/i,
  /kriteria lolos/i,
];
const AUTOMATED_TESTING_MEDIUM = /test (otomatis|kode|fungsi|aplikasi)/i;

// Security Regression Testing: checklist regresi keamanan supaya
// perbaikan keamanan tidak rusak diam-diam. "Regresi" saja sedang.
const SECURITY_REGRESSION_STRONG = [
  /regresi keamanan/i,
  /regression (test|testing)/i,
  /test regresi/i,
  /regresi (keamanan|security)/i,
  /cek (ulang )?(keamanan|perbaikan) (setelah|pasca)/i,
  /perbaikan keamanan (tidak )?rusak/i,
  /kunci perilaku aman/i,
  /pengunci (perilaku|keamanan)/i,
  /mastiin (nggak|tidak|gak) rusak/i,
  /pastiin (nggak|tidak|gak) rusak/i,
  /cek ulang (setelah|pasca) perbaikan/i,
];
const SECURITY_REGRESSION_MEDIUM = /\bregresi\b/i;

// === Skill bisnis Helios 5.5 (28 Nov 2026, adaptasi konsep skill Kimi) ===
// Gating per-model tetap jalan lewat modelAllowsSkill() di atas.
// docx (Arunika + Helios) tidak butuh cabang baru — cabang "docx" yang
// sudah ada (butuh Drive terhubung) berlaku untuk kedua model.

// Gantt Planner: grafik Gantt + jalur kritis (CPM).
const GANTT_PLANNER_STRONG = [
  /grafik gantt/i,
  /\bgantt\b/i,
  /diagram gantt/i,
  /jalur kritis/i,
  /critical path/i,
  /timeline proyek/i,
  /jadwal proyek/i,
];
const GANTT_PLANNER_MEDIUM = /jadwal (tugas|pekerjaan)/i;

// Investor Pitch Planner: kerangka pitch deck fundraising.
const INVESTOR_PITCH_PLANNER_STRONG = [
  /kerangka pitch deck/i,
  /pitch deck (untuk|buat|fundraising|pendanaan)/i,
  /\bpitch deck\b/i,
  /fundraising/i,
  /galang dana/i,
  /presentasi investor/i,
  /\bthe ask\b/i,
];
const INVESTOR_PITCH_PLANNER_MEDIUM = /\binvestor\b/i;

// Market Research Brief: laporan insight pasar gaya konsultan.
const MARKET_RESEARCH_BRIEF_STRONG = [
  /riset pasar/i,
  /market research/i,
  /analisis pasar/i,
  /laporan pasar/i,
  /insight pasar/i,
  /pangsa pasar/i,
  /lanskap (pasar|industri|kompetitif)/i,
  /landscape (pasar|industri|kompetitif)/i,
  /kompetitor/i,
  /pesaing/i,
];
const MARKET_RESEARCH_BRIEF_MEDIUM = /tren pasar|perilaku konsumen/i;

// OKR Strategist: pelatih OKR (susun, pecah, review, retrospektif).
const OKR_STRATEGIST_STRONG = [
  /\bokr\b/i,
  /objectives and key results/i,
  /key result/i,
  /(tulis|susun|buat|review|tinjau|periksa) OKR/i,
  /retrospektif OKR/i,
  /target (kuartal|triwulan)/i,
  /target (buat|untuk) tim/i,
  /bikin target/i,
];
const OKR_STRATEGIST_MEDIUM = /target kinerja|sasaran kinerja/i;

// Pitch Deck Creator: deck jadi file .pptx (template 18 slide).
// "Buatkan pitch deck" juga memicu skill pptx umum — keduanya boleh
// aktif bersamaan; yang ini menambahkan struktur deck + file jadi.
const PITCH_DECK_CREATOR_STRONG = [
  /buat(kan)? pitch deck/i,
  /(bikin|buatin) (pitch deck|presentasi|deck|slide)/i,
  /(presentasi|deck|slide|pitch deck) (buat|untuk) investor/i,
  /buatkan? (presentasi|deck|slide) (untuk )?(investor|pendanaan|startup|fundraising)/i,
  /business plan/i,
  /rencana bisnis/i,
  /proposal pendanaan/i,
  /deck investor/i,
  /pitch deck (lengkap|jadi|final)/i,
];
const PITCH_DECK_CREATOR_MEDIUM = /slide (investor|pendanaan|pitch)/i;

// Pricing Strategy: harga SaaS (tier, value metric, naik harga).
const PRICING_STRATEGY_STRONG = [
  /strategi harga/i,
  /\bpricing\b/i,
  /harga (saas|langganan|tier)/i,
  /model harga/i,
  /naik harga/i,
  /penetapan harga/i,
  /tier harga/i,
  /pasang harga/i,
  /harga langganan/i,
];
const PRICING_STRATEGY_MEDIUM = /harga (paket|berlangganan)/i;

// Process Doc: dokumentasi proses (flowchart, RACI, SOP).
const PROCESS_DOC_STRONG = [
  /dokumentasi proses/i,
  /dokumentasikan proses/i,
  /petakan proses/i,
  /proses bisnis/i,
  /flowchart/i,
  /diagram alir/i,
  /matriks RACI/i,
  /petain/i,
  /cara kerja/i,
  /\braci\b/i,
];
const PROCESS_DOC_MEDIUM = /alur (proses|kerja)/i;

// Project Sizing Guide: estimasi effort proyek software.
const PROJECT_SIZING_STRONG = [
  /estimasi (effort|usaha|waktu|biaya) (proyek|fitur|pengembangan)/i,
  /berapa lama (fitur|proyek|ini)/i,
  /berapa lama (bikin|buat|mengerjakan|menyelesaikan)/i,
  /t-shirt size/i,
  /function point/i,
  /three-?point/i,
  /estimasi proyek/i,
  /perkiraan waktu (pengerjaan|pengembangan)/i,
];
const PROJECT_SIZING_MEDIUM = /estimasi (waktu|biaya)/i;

// SaaS Metrics Coach: ARR, MRR, churn, LTV, CAC, NRR.
const SAAS_METRICS_STRONG = [
  /\barr\b/i,
  /\bmrr\b/i,
  /\bchurn\b/i,
  /\bltv\b/i,
  /\bcac\b/i,
  /\bnrr\b/i,
  /metrik saas/i,
  /kesehatan finansial/i,
  /burn rate/i,
  /unit economics/i,
  /pelanggan (berhenti|batal)/i,
  /berhenti langganan/i,
];
const SAAS_METRICS_MEDIUM = /pendapatan bulanan|pelanggan (aktif|bayar)/i;

// Sprint Plan Builder: perencanaan sprint Agile.
const SPRINT_PLAN_STRONG = [
  /sprint planning/i,
  /rencana sprint/i,
  /perencanaan sprint/i,
  /backlog sprint/i,
  /\bvelocity\b/i,
  /kapasitas (tim|sprint)/i,
  /\bscrum\b/i,
  /rencana kerja (tim|sprint)?/i,
  /rencanain (kerja )?(tim|sprint)/i,
];
const SPRINT_PLAN_MEDIUM = /beban kerja (tim|sprint)|kecepatan tim/i;

// Deep Research: riset mendalam + laporan panjang berkutipan.
const DEEP_RESEARCH_STRONG = [
  /riset mendalam/i,
  /deep research/i,
  /laporan riset/i,
  /riset (komprehensif|menyeluruh|mendalam)/i,
  /sedalam-dalamnya/i,
  /kajian mendalam/i,
];
const DEEP_RESEARCH_MEDIUM = /riset (tentang|soal|mengenai)/i;

// SOP Writer: dokumen SOP lengkap dari proses.
const SOP_WRITER_STRONG = [
  /\bsop\b/i,
  /standard operating procedure/i,
  /prosedur operasional/i,
  /(tulis|buatkan?|susun|buatkan) SOP/i,
  /prosedur standar/i,
  /panduan operasional/i,
  /panduan kerja/i,
];
const SOP_WRITER_MEDIUM = /langkah operasional/i;

// Product Requirements: PRD (latar belakang, persona, user stories,
// acceptance criteria, prioritas MoSCoW).
const PRODUCT_REQUIREMENTS_STRONG = [
  /\bprd\b/i,
  /product requirements/i,
  /kebutuhan produk/i,
  /user stor(y|ies)/i,
  /acceptance criteria/i,
  /kriteria penerimaan/i,
  /kebutuhan (aplikasi|produk)/i,
];
const PRODUCT_REQUIREMENTS_MEDIUM = /spesifikasi produk|persona pengguna/i;

// Business Plan: dokumen rencana bisnis lengkap (bukan pitch deck).
// "business plan" juga memicu pitch-deck-creator — keduanya boleh
// aktif bersamaan; yang ini menambahkan isi dokumen rencana bisnis.
const BUSINESS_PLAN_STRONG = [
  /business plan/i,
  /rencana bisnis/i,
  /model bisnis/i,
  /dokumen rencana bisnis/i,
  /rencana keuangan/i,
];
const BUSINESS_PLAN_MEDIUM = /rencana usaha|analisis keuangan/i;

// Storytelling: struktur narasi, alur, dan pesan (pitch/presentasi/konten).
const STORYTELLING_STRONG = [
  /storytelling/i,
  /struktur narasi/i,
  /alur cerita/i,
  /cerita (untuk|buat) (pitch|presentasi)/i,
  /teknik bercerita/i,
  /narasi (pitch|presentasi|brand)/i,
  /menyusun cerita/i,
  /cerita (yang )?menarik/i,
  /cerita (buat|untuk) jualan/i,
];
const STORYTELLING_MEDIUM = /cerita (brand|produk)|alur presentasi/i;

// Kriptografi Klasik — Sandi Caesar, Vigenère, Substitusi, Transposisi, dan Sandi Buku (kriptografi Helios, 29 Nov 2026).
const CRYPTOGRAPHY_CLASSICAL_STRONG = [
  /kriptografi klasik/i,
  /sandi caesar/i,
  /caesar cipher/i,
  /sandi vigenere/i,
  /vigenère/i,
  /sandi substitusi/i,
  /sandi transposisi/i,
  /sandi buku/i,
  /pecahkan sandi/i,
  /memecahkan sandi/i,
  /kriptografi/i,
  /enkripsi klasik/i,
  /dekripsi sandi/i,
  /pecahin (kode|sandi)?/i,
  /kode rahasia/i,
  /decode/i,
];
const CRYPTOGRAPHY_CLASSICAL_MEDIUM = /enkripsi (klasik|sederhana)/i;

// Analisis Frekuensi — Statistik Huruf, Pola Bahasa, dan Pengujian Hipotesis (kriptografi Helios, 29 Nov 2026).
const FREQUENCY_ANALYSIS_STRONG = [
  /analisis frekuensi/i,
  /frekuensi huruf/i,
  /frekuensi kata/i,
  /statistik huruf/i,
  /pola bahasa/i,
  /tebak plaintext/i,
  /frequency analysis/i,
  /uji hipotesis frekuensi/i,
  /pola huruf/i,
  /teks sandi/i,
];
const FREQUENCY_ANALYSIS_MEDIUM = /analisis statistik (huruf|teks)/i;

// Kriptografi Modern — Audit Defensif Implementasi Enkripsi (kriptografi Helios, 29 Nov 2026).
const CRYPTOGRAPHY_MODERN_STRONG = [
  /kriptografi modern/i,
  /audit enkripsi/i,
  /audit kriptografi/i,
  /enkripsi AES/i,
  /AES-256/i,
  /ChaCha20/i,
  /RSA-2048/i,
  /algoritma usang/i,
  /padding oracle/i,
  /manajemen kunci/i,
  /nonce dipakai ulang/i,
  /IV dipakai ulang/i,
  /kunci di-hardcode/i,
  /kunci hardcoded/i,
  /hardcoded/i,
  /kode enkripsi/i,
];
const CRYPTOGRAPHY_MODERN_MEDIUM = /mode ECB|kunci lemah/i;

/**
 * Cari skill yang relevan.
 * @param {Object} opts
 * @param {string} [opts.text] - pesan terakhir pengguna
 * @param {Array} [opts.files] - lampiran [{ name, type }] (tipe MIME)
 * @param {string} [opts.tier] - tier pengguna ("free" | "kirana")
 * @param {Object} [opts.connectors] - status koneksi per konektor, mis.
 *   { gmail: true, drive: true, sheets: false, docs: false,
 *     forms: false, notion: true, calendar: false }.
 *   Konektor yang tidak disebut dianggap belum terhubung.
 * @param {string} [opts.model] - model yang dipilih ("aurora" | "kirana" | "arunika" | "helios" | "cyber").
 *   Skill dengan field `models` di registry hanya aktif untuk model itu.
 * @returns {Array<{ skill, score, reason }>} — maksimal 3 skill pengetahuan (+ skill gerbang tool bila terhubung), terurut skor tertinggi
 */
export function discoverSkills({ text = "", files = [], tier = "free", connectors = {}, model = null } = {}) {
  const found = [];
  const hasPdf = (files || []).some(
    (f) => f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""))
  );
  const msg = String(text || "");
  for (const skill of SKILLS) {
    if (!tierAllowsSkill(tier, skill)) continue;
    if (!modelAllowsSkill(model, skill)) continue;
    if (skill.name === "pdf") {
      if (hasPdf) {
        found.push({ skill, score: 100, reason: "lampiran PDF" });
      } else if (PDF_KEYWORDS.some((re) => re.test(msg))) {
        found.push({ skill, score: 40, reason: "pesan membahas PDF/dokumen" });
      }
    } else if (skill.name === "coding") {
      if (CODING_CODE_FENCE_RE.test(msg)) {
        found.push({ skill, score: 90, reason: "pesan berisi blok kode" });
      } else if (CODING_EXEC_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta menjalankan/mengetes kode atau membaca file GitHub" });
      } else if (!CODING_NOT_CODE_RE.test(msg) && CODING_KEYWORDS.some((re) => re.test(msg))) {
        found.push({ skill, score: 60, reason: "pesan membahas kode/bug" });
      }
    } else if (skill.name === "translate") {
      if (TRANSLATE_STRONG.test(msg)) {
        found.push({ skill, score: 80, reason: "pesan meminta terjemahan" });
      } else if (TRANSLATE_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan menyebut bahasa tujuan" });
      }
    } else if (skill.name === "web-search") {
      if (WEB_SEARCH_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 70, reason: "pesan meminta pencarian web" });
      } else if (WEB_SEARCH_WEAK.test(msg)) {
        found.push({ skill, score: 40, reason: "pesan membahas info terkini" });
      }
    } else if (skill.name === "research") {
      if (RESEARCH_STRONG.test(msg)) {
        found.push({ skill, score: 90, reason: "pesan meminta riset mendalam" });
      } else if (RESEARCH_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas riset/analisis" });
      }
    } else if (skill.name === "writing") {
      if (!WRITING_NOT_WRITING_RE.test(msg) && WRITING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta bantuan menulis" });
      } else if (!WRITING_NOT_WRITING_RE.test(msg) && WRITING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas tulisan" });
      }
    } else if (skill.name === "frontend-design") {
      if (FRONTEND_DESIGN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta desain tampilan web/app" });
      } else if (!FRONTEND_DESIGN_NOT_WEB_RE.test(msg) && FRONTEND_DESIGN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas desain" });
      }
    } else if (skill.name === "pptx") {
      if (PPTX_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta presentasi PowerPoint" });
      } else if (PPTX_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas presentasi/slide" });
      }
    } else if (skill.name === "canvas-design") {
      if (CANVAS_DESIGN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta desain grafis (poster/logo/banner)" });
      } else if (CANVAS_DESIGN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas desain grafis" });
      }
    } else if (skill.name === "art-director") {
      // Prompt gambar profesional — aktif TANPA perlu konektor terhubung.
      if (!ART_DIRECTOR_NOT_RE.test(msg) && ART_DIRECTOR_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta dibuatkan gambar (prompt profesional)" });
      } else if (!ART_DIRECTOR_NOT_RE.test(msg) && ART_DIRECTOR_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas gambar" });
      }
    } else if (skill.name === "spreadsheet") {
      if ((files || []).some(isSpreadsheetFile)) {
        found.push({ skill, score: 100, reason: "lampiran spreadsheet" });
      } else if (/buatkan? (file )?(xlsx?|spreadsheet|excel|tabel)/i.test(msg) || /(bikin|buatin) (file )?(xlsx?|spreadsheet|excel|tabel)/i.test(msg) || /file (xlsx?|excel)/i.test(msg)) {
        // Minta DIBUATKAN file (bukan sekadar membahas): skor kuat supaya
        // tidak kalah dari skill lain — "buatkan xlsx" sebelumnya hanya
        // dapat 40 / tidak kena sama sekali tanpa titik (bug 30 Nov 2026).
        found.push({ skill, score: 80, reason: "pesan meminta dibuatkan file spreadsheet" });
      } else if (SHEET_KEYWORDS.some((re) => re.test(msg))) {
        found.push({ skill, score: 40, reason: "pesan membahas spreadsheet/data" });
      }
    } else if (skill.name === "email") {
      // Skill email SELALU aktif bila Gmail terhubung — tool-nya harus
      // tersedia apa pun kalimat pengguna (1 Des 2026: pencocokan frasa
      // saja tidak cukup; pengguna tidak boleh dipaksa merangkai prompt
      // dengan kata tertentu supaya tool muncul; model sendiri yang
      // memutuskan kapan memakai tool).
      if (connectors.gmail) {
        found.push({ skill, score: 80, reason: "Gmail terhubung — tool selalu tersedia" });
      }
    } else if (skill.name === "calendar") {
      // Skill kalender SELALU aktif bila Google Calendar terhubung
      // (alasan sama seperti email di atas). Tanpa field models di
      // registry = aktif untuk SEMUA model (Aurora, Kirana, Arunika, Helios).
      if (connectors.calendar) {
        found.push({ skill, score: 80, reason: "Google Calendar terhubung — tool selalu tersedia" });
      }
    } else if (skill.name === "connectors") {
      // Skill connectors SELALU aktif bila ada konektor terhubung, dan
      // SEMUA konektor yang terhubung ikut (bukan hanya yang disebut di
      // pesan) — planSkills mengirim tool dari konektor-konektor itu.
      // Alasan: 1 Des 2026, pencocokan frasa saja tidak cukup — tool
      // harus tersedia apa pun kalimat pengguna. Biaya token (21 tool
      // konektor ~6,8 ribu token) diterima demi keandalan; batas Groq
      // 413 yang dulu jadi alasan penghematan sudah tidak berlaku
      // (chat kini lewat NVIDIA, konteks 1 jt token).
      const connected = CONNECTOR_NAMES.filter((name) => connectors[name]);
      if (connected.length > 0) {
        found.push({ skill, score: 80, reason: `konektor terhubung (${connected.join(", ")}) — tool selalu tersedia`, connectors: connected });
      }
    } else if (skill.name === "doc-coauthoring") {
      // Butuh Drive terhubung: kerangka + edit dokumen disimpan sebagai
      // file .docx di Google Drive pengguna.
      if (connectors.drive && DOC_COAUTHORING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta dokumen kerja bertahap (Drive terhubung)" });
      } else if (connectors.drive && DOC_COAUTHORING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas dokumen (Drive terhubung)" });
      }
    } else if (skill.name === "docx") {
      // Butuh Drive terhubung: file yang diedit diunduh dari Drive dan
      // salinan hasil edit disimpan kembali ke Drive.
      if (connectors.drive && DOCX_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta edit file Word (Drive terhubung)" });
      } else if (connectors.drive && DOCX_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas edit dokumen yang sudah ada (Drive terhubung)" });
      }
    } else if (skill.name === "skill-creator") {
      if (SKILL_CREATOR_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta membuat/menguji skill" });
      } else if (SKILL_CREATOR_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas skill" });
      }
    } else if (skill.name === "theme-factory") {
      if (THEME_FACTORY_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta tema slide/dokumen" });
      } else if (THEME_FACTORY_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas tema" });
      }
    } else if (skill.name === "algorithmic-art") {
      if (ALGORITHMIC_ART_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta seni generatif/p5.js" });
      } else if (ALGORITHMIC_ART_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas seni dari kode" });
      }
    } else if (skill.name === "internal-comms") {
      if (INTERNAL_COMMS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta komunikasi internal perusahaan" });
      } else if (INTERNAL_COMMS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas newsletter" });
      }
    } else if (skill.name === "perencanaan") {
      if (PLANNING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta rencana/roadmap" });
      } else if (PLANNING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas rencana/tahapan" });
      }
    } else if (skill.name === "kesehatan") {
      if (KESEHATAN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas kesehatan/gejala" });
      } else if (KESEHATAN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas hidup sehat" });
      }
    } else if (skill.name === "matematika") {
      if (MATEMATIKA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta bantuan matematika/hitungan" });
      } else if (MATEMATIKA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas matematika" });
      }
    } else if (skill.name === "analisis-data") {
      if (ANALISIS_DATA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta analisis data" });
      } else if (ANALISIS_DATA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas data" });
      }
    } else if (skill.name === "tutor") {
      if (TUTOR_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta diajar/dijelaskan" });
      } else if (TUTOR_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan meminta penjelasan sederhana" });
      }
    } else if (skill.name === "kimia") {
      if (KIMIA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas kimia" });
      } else if (KIMIA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kimia (umum)" });
      }
    } else if (skill.name === "fisika") {
      if (FISIKA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas fisika" });
      } else if (FISIKA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas fisika (umum)" });
      }
    } else if (skill.name === "biologi") {
      if (BIOLOGI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas biologi" });
      } else if (BIOLOGI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas biologi (umum)" });
      }
    } else if (skill.name === "bahasa-inggris") {
      if (BAHASA_INGGRIS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas bahasa-inggris" });
      } else if (BAHASA_INGGRIS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas bahasa-inggris (umum)" });
      }
    } else if (skill.name === "bahasa-indonesia") {
      if (BAHASA_INDONESIA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas bahasa-indonesia" });
      } else if (BAHASA_INDONESIA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas bahasa-indonesia (umum)" });
      }
    } else if (skill.name === "sejarah") {
      if (SEJARAH_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas sejarah" });
      } else if (SEJARAH_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas sejarah (umum)" });
      }
    } else if (skill.name === "geografi") {
      if (GEOGRAFI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas geografi" });
      } else if (GEOGRAFI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas geografi (umum)" });
      }
    } else if (skill.name === "ekonomi") {
      if (EKONOMI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas ekonomi" });
      } else if (EKONOMI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas ekonomi (umum)" });
      }
    } else if (skill.name === "informatika") {
      if (INFORMATIKA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas informatika" });
      } else if (INFORMATIKA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas informatika (umum)" });
      }
    } else if (skill.name === "sosiologi") {
      if (SOSIOLOGI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas sosiologi" });
      } else if (SOSIOLOGI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas sosiologi (umum)" });
      }
    } else if (skill.name === "ppkn") {
      if (PPKN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas ppkn" });
      } else if (PPKN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas ppkn (umum)" });
      }
    } else if (skill.name === "statistika-probabilitas") {
      if (STATISTIKA_PROBABILITAS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas statistika-probabilitas" });
      } else if (STATISTIKA_PROBABILITAS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas statistika-probabilitas (umum)" });
      }
    } else if (skill.name === "kalkulus-aljabar-linear") {
      if (KALKULUS_ALJABAR_LINEAR_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas kalkulus-aljabar-linear" });
      } else if (KALKULUS_ALJABAR_LINEAR_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kalkulus-aljabar-linear (umum)" });
      }
    } else if (skill.name === "akuntansi-manajemen-keuangan") {
      if (AKUNTANSI_MANAJEMEN_KEUANGAN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas akuntansi-manajemen-keuangan" });
      } else if (AKUNTANSI_MANAJEMEN_KEUANGAN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas akuntansi-manajemen-keuangan (umum)" });
      }
    } else if (skill.name === "metodologi-penelitian-skripsi") {
      if (METODOLOGI_PENELITIAN_SKRIPSI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas metodologi-penelitian-skripsi" });
      } else if (METODOLOGI_PENELITIAN_SKRIPSI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas metodologi-penelitian-skripsi (umum)" });
      }
    } else if (skill.name === "psikologi") {
      if (PSIKOLOGI_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas psikologi" });
      } else if (PSIKOLOGI_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas psikologi (umum)" });
      }
    } else if (skill.name === "hukum") {
      if (HUKUM_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas hukum" });
      } else if (HUKUM_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas hukum (umum)" });
      }
    } else if (skill.name === "filsafat-logika") {
      if (FILSAFAT_LOGIKA_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas filsafat-logika" });
      } else if (FILSAFAT_LOGIKA_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas filsafat-logika (umum)" });
      }
    } else if (skill.name === "pemrograman-lanjut") {
      if (PEMROGRAMAN_LANJUT_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas pemrograman-lanjut" });
      } else if (PEMROGRAMAN_LANJUT_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas pemrograman-lanjut (umum)" });
      }
    } else if (skill.name === "kewirausahaan") {
      if (KEWIRAUSAHAAN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas kewirausahaan" });
      } else if (KEWIRAUSAHAAN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kewirausahaan (umum)" });
      }
    } else if (skill.name === "bahasa-asing") {
      if (BAHASA_ASING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas bahasa-asing" });
      } else if (BAHASA_ASING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas bahasa-asing (umum)" });
      }
    } else if (skill.name === "advanced-reasoning") {
      if (ADVANCED_REASONING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta penalaran mendalam" });
      } else if (ADVANCED_REASONING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas penalaran" });
      }
    } else if (skill.name === "deep-code-understanding") {
      if (DEEP_CODE_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta penjelasan alur/logika kode" });
      } else if (DEEP_CODE_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas alur/dependensi kode" });
      }
    } else if (skill.name === "complex-problem-solving") {
      if (COMPLEX_PROBLEM_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta pemecahan masalah besar" });
      } else if (COMPLEX_PROBLEM_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas masalah rumit" });
      }
    } else if (skill.name === "long-horizon-planning") {
      if (LONG_HORIZON_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta rencana bertahap jangka panjang" });
      } else if (LONG_HORIZON_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas rencana jangka panjang" });
      }
    } else if (skill.name === "autonomous-debugging") {
      if (AUTONOMOUS_DEBUGGING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta debugging / cari akar masalah" });
      } else if (AUTONOMOUS_DEBUGGING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas bug" });
      }
    } else if (skill.name === "software-architecture") {
      if (SOFTWARE_ARCHITECTURE_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta arsitektur/perancangan sistem" });
      } else if (SOFTWARE_ARCHITECTURE_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas arsitektur" });
      }
    } else if (skill.name === "advanced-code-review") {
      if (ADVANCED_CODE_REVIEW_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta review kode" });
      } else if (ADVANCED_CODE_REVIEW_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas penilaian kode" });
      }
    } else if (skill.name === "defensive-security-analysis") {
      if (DEFENSIVE_SECURITY_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta analisis keamanan defensif" });
      } else if (DEFENSIVE_SECURITY_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas keamanan" });
      }
    } else if (skill.name === "secure-code-auditing") {
      if (SECURE_AUDITING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta audit kode/keamanan" });
      } else if (SECURE_AUDITING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas audit" });
      }
    } else if (skill.name === "vulnerability-assessment") {
      if (VULNERABILITY_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta penilaian kerentanan + perbaikan" });
      } else if (VULNERABILITY_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kerentanan" });
      }
    } else if (skill.name === "threat-modeling") {
      if (THREAT_MODELING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta threat modeling" });
      } else if (THREAT_MODELING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas ancaman" });
      }
    } else if (skill.name === "phishing-check") {
      if (PHISHING_CHECK_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta cek phishing link/email/pesan" });
      } else if (PHISHING_CHECK_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas sesuatu yang mencurigakan" });
      }
    } else if (skill.name === "breach-check") {
      if (BREACH_CHECK_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta cek kebocoran kata sandi/email" });
      } else if (BREACH_CHECK_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kebocoran" });
      }
    } else if (skill.name === "software-reliability") {
      if (SOFTWARE_RELIABILITY_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta analisis keandalan/kegagalan" });
      } else if (SOFTWARE_RELIABILITY_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas kasus tepi" });
      }
    } else if (skill.name === "automated-testing") {
      if (AUTOMATED_TESTING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta rencana/contoh test" });
      } else if (AUTOMATED_TESTING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas pengujian kode" });
      }
    } else if (skill.name === "security-regression-testing") {
      if (SECURITY_REGRESSION_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta checklist regresi keamanan" });
      } else if (SECURITY_REGRESSION_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas regresi" });
      }
    } else if (skill.name === "gantt-planner") {
      if (GANTT_PLANNER_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta grafik Gantt / jalur kritis" });
      } else if (GANTT_PLANNER_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas jadwal tugas" });
      }
    } else if (skill.name === "investor-pitch-planner") {
      if (INVESTOR_PITCH_PLANNER_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta kerangka pitch deck fundraising" });
      } else if (INVESTOR_PITCH_PLANNER_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas investor" });
      }
    } else if (skill.name === "market-research-brief") {
      if (MARKET_RESEARCH_BRIEF_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta laporan insight pasar" });
      } else if (MARKET_RESEARCH_BRIEF_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas tren pasar / perilaku konsumen" });
      }
    } else if (skill.name === "okr-strategist") {
      if (OKR_STRATEGIST_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta OKR" });
      } else if (OKR_STRATEGIST_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas target kinerja" });
      }
    } else if (skill.name === "pitch-deck-creator") {
      if (PITCH_DECK_CREATOR_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta pitch deck jadi (.pptx)" });
      } else if (PITCH_DECK_CREATOR_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas slide investor/pendanaan" });
      }
    } else if (skill.name === "pricing-strategy") {
      if (PRICING_STRATEGY_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta strategi harga SaaS" });
      } else if (PRICING_STRATEGY_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas harga paket" });
      }
    } else if (skill.name === "process-doc") {
      if (PROCESS_DOC_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta dokumentasi proses" });
      } else if (PROCESS_DOC_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas alur proses/kerja" });
      }
    } else if (skill.name === "project-sizing-guide") {
      if (PROJECT_SIZING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta estimasi effort proyek" });
      } else if (PROJECT_SIZING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas estimasi waktu/biaya" });
      }
    } else if (skill.name === "saas-metrics-coach") {
      if (SAAS_METRICS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta analisis metrik SaaS" });
      } else if (SAAS_METRICS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas pendapatan bulanan / pelanggan" });
      }
    } else if (skill.name === "sprint-plan-builder") {
      if (SPRINT_PLAN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta rencana sprint" });
      } else if (SPRINT_PLAN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas beban kerja tim" });
      }
    } else if (skill.name === "deep-research") {
      if (DEEP_RESEARCH_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta riset mendalam" });
      } else if (DEEP_RESEARCH_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan meminta riset tentang sesuatu" });
      }
    } else if (skill.name === "sop-writer") {
      if (SOP_WRITER_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta dokumen SOP" });
      } else if (SOP_WRITER_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas langkah operasional" });
      }
    } else if (skill.name === "product-requirements") {
      if (PRODUCT_REQUIREMENTS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta PRD / user stories" });
      } else if (PRODUCT_REQUIREMENTS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas spesifikasi produk / persona" });
      }
    } else if (skill.name === "business-plan") {
      if (BUSINESS_PLAN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta rencana bisnis lengkap" });
      } else if (BUSINESS_PLAN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas rencana usaha / analisis keuangan" });
      }
    } else if (skill.name === "storytelling") {
      if (STORYTELLING_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan meminta storytelling / narasi" });
      } else if (STORYTELLING_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas cerita brand/produk" });
      }
    } else if (skill.name === "cryptography-classical") {
      if (CRYPTOGRAPHY_CLASSICAL_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas cryptography-classical" });
      } else if (CRYPTOGRAPHY_CLASSICAL_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas cryptography-classical (umum)" });
      }
    } else if (skill.name === "frequency-analysis") {
      if (FREQUENCY_ANALYSIS_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas frequency-analysis" });
      } else if (FREQUENCY_ANALYSIS_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas frequency-analysis (umum)" });
      }
    } else if (skill.name === "cryptography-modern") {
      if (CRYPTOGRAPHY_MODERN_STRONG.some((re) => re.test(msg))) {
        found.push({ skill, score: 80, reason: "pesan membahas cryptography-modern" });
      } else if (CRYPTOGRAPHY_MODERN_MEDIUM.test(msg)) {
        found.push({ skill, score: 60, reason: "pesan membahas cryptography-modern (umum)" });
      }
    }
    // discernment-nudge TIDAK ditemukan lewat kata kunci — perilakunya
    // disuntikkan di planSkills untuk model Arunika (lihat di bawah).
  }
  found.sort((a, b) => b.score - a.score);
  // Skill gerbang tool (connectors/email/calendar) TIDAK dihitung dalam
  // batas 3 skill pengetahuan — tool-nya harus selalu tersedia bila
  // terhubung (1 Des 2026), apa pun kalimat pengguna.
  const gateways = found.filter((f) => GATEWAY_NAMES.has(f.skill.name));
  const rest = found.filter((f) => !GATEWAY_NAMES.has(f.skill.name));
  return [...rest.slice(0, 3), ...gateways];
}

// Skill yang menjadi gerbang ke tool: tanpa skill ini model tidak
// menerima deklarasi tool-nya sama sekali.
const GATEWAY_NAMES = new Set(["connectors", "email", "calendar"]);

/**
 * Rencana skill untuk satu request chat: skill aktif, tool kanonis,
 * dan instruksi yang disuntikkan ke system prompt.
 * @param {string} [opts.model] - model yang dipilih. Untuk Arunika,
 *   instruksi discernment-nudge ikut disuntikkan sebagai perilaku
 *   berdiri sendiri (bukan skill yang ditemukan lewat kata kunci, dan
 *   tidak dihitung dalam batas 3 skill aktif).
 * @returns {{ skills: Array, tools: Array, instructionText: string }}
 */
export function planSkills({ text = "", files = [], tier = "free", connectors = {}, model = null } = {}) {
  const discovered = discoverSkills({ text, files, tier, connectors, model });
  const skills = discovered.map((d) => d.skill);
  // Konektor yang terhubung (hanya untuk skill "connectors"): tool dari
  // konektor yang TIDAK terhubung tidak dikirim ke model. Konektor yang
  // terhubung SEMUA dikirim — model sendiri yang memutuskan kapan memakai
  // tool (1 Des 2026; batas Groq 413 yang dulu jadi alasan penghematan
  // sudah tidak berlaku, chat kini lewat NVIDIA). Skill lain (mis. docx,
  // email) tetap mengirim allowedTools-nya sendiri.
  const connectorsEntry = discovered.find((d) => d.skill.name === "connectors");
  const matchedConnectors =
    connectorsEntry && Array.isArray(connectorsEntry.connectors)
      ? connectorsEntry.connectors
      : null;
  // Satu tool kanonis dipakai bersama oleh beberapa skill (mis.
  // research + web-search sama-sama memakai web.search) — daftarkan
  // tool sekali saja supaya adapter tidak mengirim deklarasi ganda.
  const tools = [];
  const seenTools = new Set();
  for (const skill of skills) {
    for (const name of skill.allowedTools || []) {
      if (seenTools.has(name)) continue;
      const tool = getTool(name);
      if (!tool) continue;
      if (
        skill.name === "connectors" &&
        Array.isArray(matchedConnectors) &&
        matchedConnectors.length > 0 &&
        tool.connector &&
        !matchedConnectors.includes(tool.connector)
      ) {
        continue;
      }
      tools.push(tool);
      seenTools.add(name);
    }
  }
  // Web search TANPA syarat kata kunci (1 Des 2026, FAJAR): web.search
  // terpasang untuk SEMUA pesan kecuali (a) sapaan murni ("halo") —
  // supaya chat biasa tetap streaming — dan (b) pesan yang jelas-jelas
  // aksi konektor (email/Gmail atau jadwal/agenda pribadi) — model harus
  // memakai tool konektornya. Pengguna TIDAK perlu mengetik kata kerja /
  // kata kunci apa pun ("bahas", "jelaskan", "hari ini") supaya web.search
  // muncul; topik doang ("politik Indonesia") langsung dapat web.search.
  // Ini BUKAN pencocokan kata kunci untuk MENDAPAT web.search — pola di
  // bawah hanya pengecualian untuk pesan yang sudah jelas aksinya. Aturan
  // kapan mencari ada di BASE_SYSTEM_PROMPT.
  const rawText = String(text || "").trim().toLowerCase();
  // Sapaan ("halo", "apa kabar?", "terima kasih") bukan pertanyaan —
  // buang sapaan di awal dulu, baru nilai apakah ini sapaan saja.
  const noGreet = rawText
    .replace(/^(halo|hai|hi|hey|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|waalaikumsalam|permisi)[,!\s]+/, "")
    .trim();
  const isGreetingOnly =
    noGreet === "" ||
    /^(halo|hai|hi|hey|apa kabar|kabar baik|terima kasih|makasih|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum|selamat tinggal|dadah|bye)[?!.]*$/.test(noGreet);
  // Aksi konektor eksplisit (1 Des 2026, lanjutan fix routing): pesan yang
  // jelas-jelas meminta aksi ke akun pengguna TIDAK dipasangi web.search —
  // model harus memakai tool konektornya. Ini BUKAN syarat kata kunci untuk
  // MENDAPAT web.search (web.search adalah default untuk semua pesan
  // non-sapaan); ini hanya pengecualian untuk pesan yang sudah jelas
  // aksinya — pengguna menyebut layanannya sendiri (email, Notion, Drive,
  // Sheets, Docs, Forms, file kerja) atau jadwal pribadinya. Kata
  // ganda-makna (jadwal/agenda/rapat/meeting) hanya menekan bila digabung
  // kata waktu pribadi — "jadwal pemilu" tetap dapat web.search; "rapat
  // DPR hari ini" jadi pengecualian yang diterima (guard deskripsi tool
  // adalah backstop bila model melihat kedua tool).
  const isConnectorAction =
    /\b(email|gmail)(ku|mu|nya)?\b/.test(noGreet) ||
    /\b(notion|google\s+drive|google\s+sheets|google\s+docs|google\s+forms|drive|sheets|docs|forms)\b/.test(noGreet) ||
    /\b(xlsx?|spreadsheet|excel|docx?|pptx?|formulir)\b/.test(noGreet) ||
    /\b(pengingat|ingatkan|jadwalkan)\b/.test(noGreet) ||
    (/\b(jadwal|agenda|rapat|meeting)(ku|mu|nya)?\b/.test(noGreet) &&
      /\b(hari ini|besok|lusa|minggu ini|bulan ini)\b/.test(noGreet));
  if (!seenTools.has("web.search") && !isGreetingOnly && !isConnectorAction) {
    const webSearchTool = getTool("web.search");
    if (webSearchTool) {
      tools.push(webSearchTool);
      seenTools.add("web.search");
      // K1 (1 Des 2026): tool tanpa skill = executor MEMBLOKIR
      // ("skill web-search tidak aktif di percakapan ini") karena
      // api/chat.js membangun activeSkills dari skillPlan.skills.
      // Pasang juga skill web-search supaya web.search boleh jalan —
      // skill ini hanya membawa instruksi cara memakai web.search, dan
      // tidak memakan slot 3 skill pengetahuan (dipasang di planSkills,
      // sesudah discoverSkills).
      const webSearchSkill = SKILLS.find((s) => s.name === "web-search");
      if (webSearchSkill && !skills.some((s) => s.name === "web-search")) {
        skills.push(webSearchSkill);
      }
    }
  }
  let instructionText = skills
    .map((s) => `[SKILL AKTIF: ${s.name}]\n${s.instruction}`)
    .join("\n\n");
  // Discernment-nudge (Arunika saja): setelah jawaban substantif,
  // tambahkan 2-3 pertanyaan cek singkat — maksimal sekali per
  // percakapan, skip pertanyaan sepele. Aturan lengkapnya ada di
  // instruksi skill; di sini hanya disuntikkan sebagai perilaku.
  if (String(model || "").toLowerCase() === "arunika") {
    const nudge = SKILLS.find((s) => s.name === "discernment-nudge");
    if (nudge) {
      const nudgeText = `[SKILL AKTIF: discernment-nudge]\n${nudge.instruction}`;
      instructionText = instructionText ? `${instructionText}\n\n${nudgeText}` : nudgeText;
    }
  }
  return { skills, tools, instructionText };
}
