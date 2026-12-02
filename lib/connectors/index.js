// Task AI — Registry konektor (metadata publik, tanpa rahasia).
// Dibangun 26 Nov 2026. Satu-satunya sumber kebenaran untuk daftar
// konektor: id, nama, grup UI, deskripsi, jenis auth, dan tool yang
// dimiliki. Dipakai server (api/connectors.js) dan dokumentasi.
// Deskripsi di sini ditulis rapi, sejalan dengan teks di Pengaturan
// (index.html) — kalau deskripsi diubah di satu tempat, ubah juga di
// tempat lain.

export const CONNECTORS = [
  {
    id: "gmail",
    name: "Gmail",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Task AI bisa membaca dan membalas email kamu.",
    detail:
      "Cari email di kotak masuk, baca isi satu email sampai tuntas, dan kirim email baru atau balas email yang ada — semuanya lewat akun Gmail kamu sendiri.",
    scopes: ["https://www.googleapis.com/auth/gmail.modify"],
    tools: ["gmail.search", "gmail.latest", "gmail.read", "gmail.readAttachment", "gmail.send"],
  },
  {
    id: "drive",
    name: "Google Drive",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Task AI bisa membaca dan mencari file di Drive kamu.",
    detail:
      "Cari file, baca isi file teks / Google Dokumen / Spreadsheet, dan simpan file baru ke Drive. Hanya file yang dibuat Task AI atau yang pernah kamu buka lewat Task AI yang terlihat (batasan scope drive.file).",
    scopes: ["https://www.googleapis.com/auth/drive.file"],
    tools: ["drive.list", "drive.read", "drive.upload", "spreadsheet.create_file", "writing.create_docx", "writing.edit_docx", "pptx.create_file"],
  },
  {
    id: "sheets",
    name: "Google Sheets",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Task AI bisa membaca dan membuat spreadsheet untuk kamu.",
    detail:
      "Baca nilai dari rentang sel, tambah baris baru di akhir, ubah nilai sel, dan buat spreadsheet baru — semuanya di akun Google kamu sendiri.",
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    tools: ["sheets.read", "sheets.append", "sheets.update", "sheets.create"],
  },
  {
    id: "docs",
    name: "Google Dokumen",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Task AI bisa membaca dan membuat dokumen untuk kamu.",
    detail:
      "Baca isi dokumen sampai tuntas, buat dokumen baru (dengan isi awal bila ada), dan tambah teks di akhir dokumen — semuanya di akun Google kamu sendiri.",
    scopes: ["https://www.googleapis.com/auth/documents"],
    tools: ["docs.read", "docs.create", "docs.append"],
  },
  {
    id: "forms",
    name: "Google Forms",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Task AI bisa membaca dan membuat formulir untuk kamu.",
    detail:
      "Daftar formulir, baca formulir beserta pertanyaannya, baca tanggapan yang masuk, dan buat formulir baru lengkap dengan pertanyaan — semuanya di akun Google kamu sendiri.",
    scopes: [
      "https://www.googleapis.com/auth/forms.body",
      "https://www.googleapis.com/auth/forms.responses.readonly",
    ],
    tools: ["forms.list", "forms.read", "forms.responses", "forms.create"],
  },
  {
    id: "calendar",
    name: "Google Calendar",
    group: "Produktivitas",
    auth: "google-oauth",
    description: "Lihat jadwal dan buat acara di Google Calendar kamu",
    detail:
      "Lihat agenda hari ini, besok, atau rentang tanggal apa pun; buat acara baru, ubah jadwal, dan hapus acara — semuanya di akun Google kamu sendiri. Pengingat acara diatur lewat aplikasi Google Calendar kamu.",
    scopes: ["https://www.googleapis.com/auth/calendar.events"],
    tools: ["calendar.list", "calendar.create", "calendar.update", "calendar.delete"],
  },
  {
    id: "notion",
    name: "Notion",
    group: "Produktivitas",
    auth: "notion-key",
    description:
      "Task AI bisa membaca dan mencari catatan Notion kamu, meringkas isinya, dan membantu membuat halaman baru.",
    detail:
      "Cari halaman/database, baca isi satu halaman, dan buat halaman baru di workspace ASTRONIC. Hanya halaman yang sudah di-share ke integration \"Task AI\" yang bisa diakses — share dulu halamanmu ke integration itu.",
    scopes: [],
    tools: ["notion.search", "notion.read", "notion.create"],
  },
];

export const GOOGLE_CONNECTOR_IDS = ["gmail", "drive", "sheets", "docs", "forms", "calendar"];

export function getConnector(id) {
  return CONNECTORS.find((c) => c.id === id) || null;
}

export function listConnectors() {
  return CONNECTORS.map((c) => ({
    id: c.id,
    name: c.name,
    group: c.group,
    auth: c.auth,
    description: c.description,
    detail: c.detail,
    tools: [...c.tools],
  }));
}

export function connectorOfTool(toolName) {
  const c = CONNECTORS.find((x) => x.tools.includes(toolName));
  return c ? c.id : null;
}
