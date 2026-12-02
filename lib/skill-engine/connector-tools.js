/**
 * Definisi tool kanonis konektor — Task AI (26 Nov 2026).
 *
 * Pola yang sama dengan tools.js Fase 1: SATU definisi per tool dalam
 * JSON Schema; adapter menerjemahkannya ke format Groq/OpenAI.
 *
 * Aturan keamanan (FAJAR): SEMUA tool konektor butuh approval
 * (requiresApproval: true) — tidak ada aksi konektor yang jalan
 * diam-diam. Baca = risiko sedang, tulis/kirim/buat = risiko tinggi.
 * Hasil tool adalah DATA; model menjawab dengan bahasa manusia yang
 * natural (lihat instruksi skill "email" dan "connectors").
 */

function def(tool) {
  return tool;
}

export const GMAIL_SEARCH = def({
  name: "gmail.search",
  description:
    "Mencari email di kotak masuk Gmail pengguna berdasarkan kata kunci. Dipakai bila pengguna meminta email tentang topik/pengirim tertentu. Kembalikan daftar email (subjek, pengirim, tanggal, cuplikan) — jangan mengarang isi email. Hasil diurutkan paling baru dulu — nomor 1 = email terbaru. HANYA untuk data milik pengguna di Gmail yang terhubung. Pakai HANYA bila pengguna jelas-jelas minta sesuatu dari emailnya. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "email",
  risk: "medium",
  requiresApproval: true,
  connector: "gmail",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", minLength: 1, maxLength: 500, description: "Kata kunci pencarian email (topik, pengirim, atau kata di subjek/isi)." },
      maxResults: { type: "integer", minimum: 1, maximum: 10, description: "Jumlah hasil maksimal (default 5)." },
    },
    required: ["query"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { query: { type: "string" }, count: { type: "integer" }, results: { type: "array" }, human: { type: "string" } } },
});

export const GMAIL_LATEST = def({
  name: "gmail.latest",
  description:
    "Mengambil email TERBARU dari kotak masuk Gmail pengguna, tanpa kata kunci. WAJIB dipakai bila pengguna meminta email terbaru/paling baru — dari pengirim tertentu (isi from) atau dari seluruh kotak masuk (kosongkan from). JANGAN pakai gmail.search untuk permintaan \"terbaru\": gmail.search memakai kata kunci (semantik AND) sehingga email yang baru masuk bisa tidak ketemu bila kata kuncinya salah. Hasil diurutkan paling baru dulu — nomor 1 = email terbaru — dan tiap baris ada tanggal WIB-nya; kalau hasil terbaru bukan dari hari ini, hasilnya sudah membawa peringatan jujur itu. HANYA untuk email milik pengguna di Gmail yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "email",
  risk: "medium",
  requiresApproval: true,
  connector: "gmail",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      from: { type: "string", maxLength: 200, description: "Pengirim yang dicari (alamat email atau nama/domain, mis. vercel.com). Kosong = email terbaru dari seluruh kotak masuk." },
      maxResults: { type: "integer", minimum: 1, maximum: 10, description: "Jumlah hasil maksimal (default 5)." },
    },
    required: [],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { from: { type: "string" }, query: { type: "string" }, count: { type: "integer" }, results: { type: "array" }, human: { type: "string" } } },
});

export const GMAIL_READ = def({
  name: "gmail.read",
  description:
    "Membaca satu email sampai tuntas (subjek, pengirim, tanggal, isi lengkap). Dipakai bila pengguna meminta isi email tertentu — biasanya setelah gmail.search atau gmail.latest menemukan messageId-nya. Untuk email terbaru, pakai messageId hasil nomor 1 dari gmail.latest. HANYA untuk email milik pengguna di Gmail yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "email",
  risk: "medium",
  requiresApproval: true,
  connector: "gmail",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      messageId: { type: "string", minLength: 1, maxLength: 200, description: "ID email dari hasil gmail.search." },
    },
    required: ["messageId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { id: { type: "string" }, subject: { type: "string" }, from: { type: "string" }, body: { type: "string" }, human: { type: "string" } } },
});

export const GMAIL_READ_ATTACHMENT = def({
  name: "gmail.readAttachment",
  description:
    "Membaca isi satu lampiran dokumen dari sebuah email: PDF, Word (.docx), spreadsheet (.csv/.xls/.xlsx), atau teks. Dipakai bila pengguna meminta isi lampiran email — biasanya setelah gmail.read menampilkan daftar lampirannya. Gambar belum bisa dibaca.",
  category: "automation",
  skill: "email",
  risk: "medium",
  requiresApproval: true,
  connector: "gmail",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      messageId: { type: "string", minLength: 1, maxLength: 200, description: "ID email dari hasil gmail.search." },
      attachmentId: { type: "string", minLength: 1, maxLength: 200, description: "ID lampiran dari hasil gmail.read." },
      filename: { type: "string", maxLength: 300, description: "Nama file lampiran (opsional; dari hasil gmail.read)." },
      mimeType: { type: "string", maxLength: 200, description: "Tipe MIME lampiran (opsional; dari hasil gmail.read)." },
    },
    required: ["messageId", "attachmentId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { messageId: { type: "string" }, attachmentId: { type: "string" }, filename: { type: "string" }, kind: { type: "string" }, text: { type: "string" }, human: { type: "string" } } },
});

export const GMAIL_SEND = def({
  name: "gmail.send",
  description:
    "Mengirim email baru lewat Gmail pengguna, atau membalas email bila threadId diisi. HANYA dipakai bila pengguna secara eksplisit meminta mengirim/membalas email, dengan tujuan, subjek, dan isi yang sudah jelas. Jangan mengirim email tanpa diminta.",
  category: "automation",
  skill: "email",
  risk: "high",
  requiresApproval: true,
  connector: "gmail",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      to: { type: "string", minLength: 3, maxLength: 200, pattern: "^[^\\r\\n]+$", description: "Alamat email tujuan (satu alamat)." },
      subject: { type: "string", minLength: 1, maxLength: 200, pattern: "^[^\\r\\n]*$", description: "Subjek email (satu baris, tanpa baris baru)." },
      body: { type: "string", minLength: 1, maxLength: 20000, description: "Isi email (teks polos)." },
      threadId: { type: "string", maxLength: 200, description: "ID thread email yang dibalas (opsional; kosong = email baru)." },
    },
    required: ["to", "subject", "body"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { id: { type: "string" }, to: { type: "string" }, subject: { type: "string" }, human: { type: "string" } } },
});

export const DRIVE_LIST = def({
  name: "drive.list",
  description:
    "Mencari atau mendaftar file di Google Drive pengguna. Hanya file yang dibuat Task AI atau yang pernah dibuka lewat Task AI yang terlihat (batasan scope drive.file). Dipakai bila pengguna meminta file tertentu atau isi Drive-nya. Hasil diurutkan paling baru diubah dulu — nomor 1 = file terbaru. HANYA untuk data milik pengguna di Google Drive yang terhubung. Pakai HANYA bila pengguna jelas-jelas minta sesuatu dari Drive-nya. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", maxLength: 200, description: "Kata kunci nama file (opsional; kosong = daftar file terbaru)." },
      maxResults: { type: "integer", minimum: 1, maximum: 10, description: "Jumlah hasil maksimal (default 10)." },
    },
    required: [],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { count: { type: "integer" }, files: { type: "array" }, human: { type: "string" } } },
});

export const DRIVE_READ = def({
  name: "drive.read",
  description:
    "Membaca isi satu file di Google Drive (file teks, Google Dokumen, atau Spreadsheet — diekspor jadi teks). Dipakai bila pengguna meminta isi file tertentu. File bukan teks (gambar, video, arsip) hanya dikembalikan infonya. Untuk file terbaru, pakai fileId hasil nomor 1 dari drive.list. HANYA untuk file milik pengguna di Google Drive yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileId: { type: "string", minLength: 1, maxLength: 200, description: "ID file dari hasil drive.list." },
    },
    required: ["fileId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, text: { type: "string" }, human: { type: "string" } } },
});

export const DRIVE_UPLOAD = def({
  name: "drive.upload",
  description:
    "Menyimpan file baru ke Google Drive pengguna. Dipakai bila pengguna meminta menyimpan teks/dokumen ke Drive. Isi file dikirim sebagai base64 (maks 5 MB).",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      name: { type: "string", minLength: 1, maxLength: 200, description: "Nama file (mis. catatan.txt)." },
      mimeType: { type: "string", maxLength: 100, pattern: "^[a-zA-Z]+/[a-zA-Z0-9.+-]+$", description: "Tipe file (default text/plain)." },
      contentBase64: { type: "string", minLength: 1, description: "Isi file dalam base64." },
    },
    required: ["name", "contentBase64"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, human: { type: "string" } } },
});

// --- Pembuat file asli (disimpan ke Google Drive pengguna) ---
// Tool ini milik skill spreadsheet/writing/pptx, tapi hasilnya ditulis
// ke Drive — karena itu didefinisikan di sini sebagai tool konektor
// (connector: "drive"): approval keras + batas anti-spam berlaku sama
// seperti drive.upload.

export const SPREADSHEET_CREATE_FILE = def({
  name: "spreadsheet.create_file",
  description:
    "Membuat file Excel (.xlsx) ASLI dari data tabel dan menyimpannya ke Google Drive pengguna. Dipakai bila pengguna meminta file Excel yang benar-benar bisa dibuka/diunduh — bukan Google Sheets. Kembalikan nama file + link Drive.",
  category: "automation",
  skill: "spreadsheet",
  risk: "high",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileName: { type: "string", minLength: 1, maxLength: 200, description: "Nama file (mis. laporan-penjualan.xlsx; ekstensi .xlsx ditambahkan bila belum ada)." },
      sheets: {
        type: "array",
        minItems: 1,
        maxItems: 10,
        description: "Daftar sheet (maks 10). Tiap sheet: nama (maks 31 karakter) + baris data (maks 5000 baris, 50 kolom per sheet).",
        items: {
          type: "object",
          properties: {
            name: { type: "string", minLength: 1, maxLength: 31, description: "Nama sheet." },
            rows: {
              type: "array",
              maxItems: 5000,
              description: "Baris data; tiap baris daftar sel (teks/angka/true/false, maks 50 sel).",
              items: { type: "array", maxItems: 50 },
            },
          },
          required: ["name", "rows"],
          additionalProperties: false,
        },
      },
    },
    required: ["fileName", "sheets"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { fileName: { type: "string" }, driveFileId: { type: "string" }, webViewLink: { type: "string" }, sheetCount: { type: "integer" }, totalRows: { type: "integer" }, human: { type: "string" } } },
});

export const WRITING_CREATE_DOCX = def({
  name: "writing.create_docx",
  description:
    "Membuat file Word (.docx) ASLI dari judul + paragraf dan menyimpannya ke Google Drive pengguna. Dipakai bila pengguna meminta dokumen Word yang benar-benar bisa dibuka/diunduh — bukan Google Docs. Kembalikan nama file + link Drive.",
  category: "automation",
  skill: "writing",
  risk: "high",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileName: { type: "string", minLength: 1, maxLength: 200, description: "Nama file (mis. surat-lamaran.docx; ekstensi .docx ditambahkan bila belum ada)." },
      title: { type: "string", maxLength: 200, description: "Judul dokumen (opsional; jadi judul besar di atas)." },
      paragraphs: {
        type: "array",
        minItems: 1,
        maxItems: 500,
        description: "Daftar paragraf (maks 500). Tiap paragraf: teks (maks 5000 karakter), heading (true = subjudul), bold (true = tebal).",
        items: {
          type: "object",
          properties: {
            text: { type: "string", minLength: 1, maxLength: 5000, description: "Isi paragraf." },
            heading: { type: "boolean", description: "True = paragraf ini subjudul." },
            bold: { type: "boolean", description: "True = teks tebal." },
          },
          required: ["text"],
          additionalProperties: false,
        },
      },
    },
    required: ["fileName", "paragraphs"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { fileName: { type: "string" }, driveFileId: { type: "string" }, webViewLink: { type: "string" }, paragraphCount: { type: "integer" }, human: { type: "string" } } },
});

export const WRITING_EDIT_DOCX = def({
  name: "writing.edit_docx",
  description:
    "Mengedit file Word (.docx) yang SUDAH ADA di Google Drive pengguna: mengganti teks (find + replace, tercatat sebagai tracked change) dan/atau menambah paragraf baru di akhir dokumen. Hasilnya disimpan sebagai file BARU (salinan, nama asli + \" (diedit)\") — file aslinya TIDAK PERNAH ditimpa. Kembalikan nama file baru + link Drive. Khusus model Arunika 5.2.",
  category: "automation",
  skill: "docx",
  risk: "high",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileId: { type: "string", minLength: 1, maxLength: 200, description: "ID file .docx di Google Drive (dari hasil drive.list)." },
      find: { type: "string", minLength: 1, maxLength: 5000, description: "Teks yang dicari di dokumen (persis, case-sensitive). Wajib bila replace diisi." },
      replace: { type: "string", maxLength: 5000, description: "Teks pengganti. Penggantian tercatat sebagai tracked change (teks lama = dihapus, teks baru = disisipkan, atas nama Arunika)." },
      appendParagraphs: {
        type: "array",
        maxItems: 50,
        description: "Paragraf baru yang ditambahkan di akhir dokumen (maks 50). Tiap paragraf: teks (maks 5000 karakter), heading (true = subjudul), bold (true = tebal).",
        items: {
          type: "object",
          properties: {
            text: { type: "string", minLength: 1, maxLength: 5000, description: "Isi paragraf." },
            heading: { type: "boolean", description: "True = paragraf ini subjudul." },
            bold: { type: "boolean", description: "True = teks tebal." },
          },
          required: ["text"],
          additionalProperties: false,
        },
      },
    },
    required: ["fileId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { fileName: { type: "string" }, driveFileId: { type: "string" }, webViewLink: { type: "string" }, editedParagraphs: { type: "integer" }, appendedParagraphs: { type: "integer" }, trackedChanges: { type: "boolean" }, human: { type: "string" } } },
});

export const PPTX_CREATE_FILE = def({
  name: "pptx.create_file",
  description:
    "Membuat file PowerPoint (.pptx) ASLI dari daftar slide dan menyimpannya ke Google Drive pengguna. Dipakai bila pengguna meminta presentasi yang benar-benar bisa dibuka/diunduh. Kembalikan nama file + link Drive. Skrip pptxgenjs tetap tersedia sebagai jalan cadangan bila pengguna memang meminta skripnya.",
  category: "automation",
  skill: "pptx",
  risk: "high",
  requiresApproval: true,
  connector: "drive",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      fileName: { type: "string", minLength: 1, maxLength: 200, description: "Nama file (mis. pitch-deck.pptx; ekstensi .pptx ditambahkan bila belum ada)." },
      slides: {
        type: "array",
        minItems: 1,
        maxItems: 50,
        description: "Daftar slide (maks 50). Tiap slide: judul (maks 200 karakter, berisi pesan) + bullet (maks 6, tiap bullet maks 500 karakter).",
        items: {
          type: "object",
          properties: {
            title: { type: "string", minLength: 1, maxLength: 200, description: "Judul slide — spesifik dan berisi pesan." },
            bullets: {
              type: "array",
              maxItems: 6,
              description: "Bullet isi slide (maks 6).",
              items: { type: "string", minLength: 1, maxLength: 500 },
            },
          },
          required: ["title"],
          additionalProperties: false,
        },
      },
    },
    required: ["fileName", "slides"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { fileName: { type: "string" }, driveFileId: { type: "string" }, webViewLink: { type: "string" }, slideCount: { type: "integer" }, human: { type: "string" } } },
});

export const SHEETS_READ = def({
  name: "sheets.read",
  description:
    "Membaca nilai dari rentang sel di Google Sheets pengguna (mis. Sheet1!A1:D20). Dipakai bila pengguna meminta data dari spreadsheet tertentu. Kembalikan nilai apa adanya — jangan mengarang angka. HANYA untuk data milik pengguna di Google Sheets yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "sheets",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", minLength: 1, maxLength: 200, description: "ID spreadsheet (dari URL atau hasil pencarian)." },
      range: { type: "string", minLength: 1, maxLength: 200, description: "Rentang sel, mis. Sheet1!A1:D20." },
    },
    required: ["spreadsheetId", "range"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { values: { type: "array" }, rowCount: { type: "integer" }, human: { type: "string" } } },
});

export const SHEETS_APPEND = def({
  name: "sheets.append",
  description:
    "Menambah baris baru di akhir spreadsheet pengguna. Dipakai bila pengguna meminta mencatat data ke spreadsheet (mis. pengeluaran, penjualan, daftar hadir).",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "sheets",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", minLength: 1, maxLength: 200, description: "ID spreadsheet." },
      range: { type: "string", minLength: 1, maxLength: 200, description: "Rentang kolom tujuan, mis. Sheet1!A:D." },
      values: { type: "array", minItems: 1, maxItems: 100, description: "Baris yang ditambah (array per baris, tiap baris array sel)." },
    },
    required: ["spreadsheetId", "range", "values"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { updatedRows: { type: "integer" }, human: { type: "string" } } },
});

export const SHEETS_UPDATE = def({
  name: "sheets.update",
  description:
    "Mengubah nilai pada rentang sel spreadsheet pengguna. Dipakai bila pengguna meminta memperbaiki/memperbarui data di sel tertentu.",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "sheets",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      spreadsheetId: { type: "string", minLength: 1, maxLength: 200, description: "ID spreadsheet." },
      range: { type: "string", minLength: 1, maxLength: 200, description: "Rentang sel yang diubah, mis. Sheet1!A1:D5." },
      values: { type: "array", minItems: 1, description: "Nilai baru (array per baris, tiap baris array sel)." },
    },
    required: ["spreadsheetId", "range", "values"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { updatedCells: { type: "integer" }, human: { type: "string" } } },
});

export const SHEETS_CREATE = def({
  name: "sheets.create",
  description:
    "Membuat spreadsheet baru di akun Google pengguna. Dipakai bila pengguna meminta spreadsheet baru (mis. tabel keuangan, daftar, rekap).",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "sheets",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 200, description: "Judul spreadsheet baru." },
    },
    required: ["title"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { spreadsheetId: { type: "string" }, url: { type: "string" }, human: { type: "string" } } },
});

export const DOCS_READ = def({
  name: "docs.read",
  description:
    "Membaca isi Google Dokumen pengguna sampai tuntas. Dipakai bila pengguna meminta isi dokumen tertentu. HANYA untuk dokumen milik pengguna di Google Docs yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "docs",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      documentId: { type: "string", minLength: 1, maxLength: 200, description: "ID dokumen (dari URL atau hasil pencarian)." },
    },
    required: ["documentId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { title: { type: "string" }, text: { type: "string" }, human: { type: "string" } } },
});

export const DOCS_CREATE = def({
  name: "docs.create",
  description:
    "Membuat Google Dokumen baru di akun pengguna, dengan isi awal bila diberikan. Dipakai bila pengguna meminta dokumen baru (surat, draft, catatan panjang).",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "docs",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 200, description: "Judul dokumen baru." },
      text: { type: "string", maxLength: 20000, description: "Isi awal dokumen (opsional)." },
    },
    required: ["title"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { documentId: { type: "string" }, title: { type: "string" }, human: { type: "string" } } },
});

export const DOCS_APPEND = def({
  name: "docs.append",
  description:
    "Menambah teks di akhir Google Dokumen pengguna. Dipakai bila pengguna meminta menambahkan tulisan ke dokumen yang sudah ada.",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "docs",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      documentId: { type: "string", minLength: 1, maxLength: 200, description: "ID dokumen." },
      text: { type: "string", minLength: 1, maxLength: 20000, description: "Teks yang ditambahkan." },
    },
    required: ["documentId", "text"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { appendedChars: { type: "integer" }, human: { type: "string" } } },
});

export const FORMS_LIST = def({
  name: "forms.list",
  description:
    "Mendaftar Google Forms di akun pengguna. Dipakai bila pengguna meminta daftar formulirnya. Hanya formulir yang dibuat Task AI atau dibuka lewat Task AI yang terlihat (batasan scope drive.file). Hasil diurutkan paling baru diubah dulu — nomor 1 = formulir terbaru. HANYA untuk data milik pengguna di Google Forms yang terhubung. Pakai HANYA bila pengguna jelas-jelas minta sesuatu dari formulirnya. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "forms",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", maxLength: 200, description: "Kata kunci judul formulir (opsional)." },
      maxResults: { type: "integer", minimum: 1, maximum: 10, description: "Jumlah hasil maksimal (default 10)." },
    },
    required: [],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { count: { type: "integer" }, forms: { type: "array" }, human: { type: "string" } } },
});

export const FORMS_READ = def({
  name: "forms.read",
  description:
    "Membaca satu Google Forms beserta daftar pertanyaannya. Dipakai bila pengguna meminta isi/pertanyaan formulir tertentu. Untuk formulir terbaru, pakai formId hasil nomor 1 dari forms.list. HANYA untuk formulir milik pengguna di Google Forms yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "forms",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      formId: { type: "string", minLength: 1, maxLength: 200, description: "ID formulir dari hasil forms.list." },
    },
    required: ["formId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { title: { type: "string" }, questions: { type: "array" }, human: { type: "string" } } },
});

export const FORMS_RESPONSES = def({
  name: "forms.responses",
  description:
    "Membaca tanggapan yang masuk ke satu Google Forms. Dipakai bila pengguna menanyakan siapa saja yang sudah mengisi formulir atau apa isi jawabannya. Tanggapan diurutkan paling baru dulu — nomor 1 = tanggapan terbaru. HANYA untuk tanggapan milik pengguna di Google Forms yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "forms",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      formId: { type: "string", minLength: 1, maxLength: 200, description: "ID formulir." },
      maxResults: { type: "integer", minimum: 1, maximum: 20, description: "Jumlah tanggapan maksimal (default 10)." },
    },
    required: ["formId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { count: { type: "integer" }, responses: { type: "array" }, human: { type: "string" } } },
});

export const FORMS_CREATE = def({
  name: "forms.create",
  description:
    "Membuat Google Forms baru lengkap dengan pertanyaan (maks 20). Dipakai bila pengguna meminta formulir baru (pendaftaran, survei, pemesanan).",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "forms",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 200, description: "Judul formulir baru." },
      description: { type: "string", maxLength: 1000, description: "Deskripsi formulir (opsional)." },
      questions: { type: "array", maxItems: 20, description: "Daftar pertanyaan (teks singkat), maksimal 20." },
    },
    required: ["title"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { formId: { type: "string" }, title: { type: "string" }, human: { type: "string" } } },
});

export const NOTION_SEARCH = def({
  name: "notion.search",
  description:
    "Mencari halaman/database di Notion (workspace ASTRONIC). Hanya halaman yang sudah di-share ke integration \"Task AI\" yang bisa ditemukan. Dipakai bila pengguna meminta catatan Notion tentang topik tertentu. Hasil diurutkan paling baru diedit dulu — nomor 1 = halaman terbaru. HANYA untuk data milik pengguna di Notion yang terhubung. Pakai HANYA bila pengguna jelas-jelas minta sesuatu dari catatan Notion-nya. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "notion",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", maxLength: 500, description: "Kata kunci pencarian (opsional; kosong = semua halaman yang di-share)." },
      maxResults: { type: "integer", minimum: 1, maximum: 10, description: "Jumlah hasil maksimal (default 5)." },
    },
    required: [],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { count: { type: "integer" }, results: { type: "array" }, human: { type: "string" } } },
});

export const NOTION_READ = def({
  name: "notion.read",
  description:
    "Membaca isi satu halaman Notion sampai tuntas. Dipakai bila pengguna meminta isi catatan/halaman tertentu. Untuk halaman terbaru, pakai pageId hasil nomor 1 dari notion.search. HANYA untuk halaman milik pengguna di Notion yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "connectors",
  risk: "medium",
  requiresApproval: true,
  connector: "notion",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      pageId: { type: "string", minLength: 1, maxLength: 200, description: "ID halaman dari hasil notion.search." },
    },
    required: ["pageId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { title: { type: "string" }, text: { type: "string" }, human: { type: "string" } } },
});

export const NOTION_CREATE = def({
  name: "notion.create",
  description:
    "Membuat halaman baru di Notion di bawah halaman induk yang disebut. Tanpa parentPageId, tool mengembalikan daftar halaman yang di-share supaya pengguna memilih induknya (jangan menebak). parentPageId harus ID HALAMAN (object page), bukan database. Dipakai bila pengguna meminta mencatat sesuatu ke Notion.",
  category: "automation",
  skill: "connectors",
  risk: "high",
  requiresApproval: true,
  connector: "notion",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", minLength: 1, maxLength: 200, description: "Judul halaman baru." },
      text: { type: "string", maxLength: 20000, description: "Isi awal halaman (opsional)." },
      parentPageId: { type: "string", maxLength: 200, description: "ID halaman induk (wajib halaman, bukan database; kosong = minta pengguna memilih dari daftar halaman yang di-share)." },
    },
    required: ["title"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { pageId: { type: "string" }, url: { type: "string" }, human: { type: "string" } } },
});

export const GITHUB_READ_FILE = def({
  name: "github.read_file",
  description:
    "Membaca SATU file dari repo GitHub PUBLIK lewat URL yang ditempel pengguna (github.com/<owner>/<repo>/blob/<branch>/<path> atau URL raw.githubusercontent.com langsung). Dipakai bila pengguna meminta membaca/menjelaskan/memperbaiki file di repo GitHub. HANYA repo publik, tanpa token — repo privat dan file yang tidak ada sama-sama mengembalikan 404 dan tidak bisa dibedakan. Hanya konten teks/kode (maks ~100 KB, lebih dari itu dipotong); file binary ditolak; URL di luar github.com/raw.githubusercontent.com ditolak.",
  category: "automation",
  skill: "coding",
  risk: "high",
  requiresApproval: true,
  connector: "code",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      url: { type: "string", minLength: 1, maxLength: 2000, description: "URL file GitHub: github.com/<owner>/<repo>/blob/<branch>/<path> atau raw.githubusercontent.com/<owner>/<repo>/<branch>/<path>." },
    },
    required: ["url"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { url: { type: "string" }, rawUrl: { type: "string" }, owner: { type: "string" }, repo: { type: "string" }, branch: { type: "string" }, path: { type: "string" }, content: { type: "string" }, chars: { type: "integer" }, truncated: { type: "boolean" }, human: { type: "string" } } },
});

export const CODE_EXECUTE = def({
  name: "code.execute",
  description:
    "Menjalankan kode JavaScript atau Python lewat Piston API publik (gratis, tanpa key, tanpa SLA — kalau Piston sedang down, tool gagal dengan pesan jujur). Dipakai bila pengguna meminta menjalankan/mengetes kode. HANYA JavaScript dan Python; maks 10 detik per run; output maks ~10 KB (dipotong bila lebih); tanpa akses file/network dan tanpa install package. Hasil (stdout + stderr + exit code) ditampilkan apa adanya — JANGAN PERNAH mengarang hasil eksekusi. Mengetes kode adalah pola pakai tool ini: tulis test sebagai kode, jalankan, baca hasilnya, perbaiki, jalankan ulang.",
  category: "automation",
  skill: "coding",
  risk: "high",
  requiresApproval: true,
  connector: "code",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      language: { type: "string", enum: ["javascript", "python"], description: "\"javascript\" atau \"python\" — hanya dua bahasa ini yang bisa dijalankan." },
      source: { type: "string", minLength: 1, maxLength: 20000, description: "Kode sumber lengkap yang dijalankan (maks 20.000 karakter)." },
      stdin: { type: "string", maxLength: 5000, description: "Input standar untuk program (opsional; maks 5.000 karakter)." },
      args: { type: "array", maxItems: 20, description: "Argumen baris perintah (opsional; maks 20, tiap argumen maks 500 karakter).", items: { type: "string", maxLength: 500 } },
    },
    required: ["language", "source"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { language: { type: "string" }, stdout: { type: "string" }, stderr: { type: "string" }, output: { type: "string" }, exitCode: { type: "integer" }, truncated: { type: "boolean" }, human: { type: "string" } } },
});

export const CALENDAR_LIST = def({
  name: "calendar.list",
  description:
    "Membaca agenda Google Calendar pengguna untuk satu rentang waktu. WAJIB dipakai bila pengguna menanyakan jadwal/agenda (hari ini, besok, minggu ini, tanggal tertentu) — JANGAN menjawab jadwal dari ingatan, SELALU panggil tool ini dulu. Kembalikan daftar acara (nama, tanggal lengkap WIB, jam mulai-selesai, lokasi) — paling dekat dulu. HANYA untuk agenda milik pengguna di Google Calendar yang terhubung. JANGAN dipakai untuk berita, informasi umum, atau topik dunia — untuk itu pakai web.search.",
  category: "automation",
  skill: "calendar",
  risk: "low",
  requiresApproval: true, // Baca agenda = data pribadi pengguna — WAJIB pop Izinkan/Tolak (prinsip FAJAR 30 Nov 2026: semua aktivitas ekosistem Google wajib izin)
  connector: "calendar",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      timeMin: { type: "string", maxLength: 100, description: "Batas awal rentang (ISO 8601 dengan zona WIB, mis. 2026-11-29T00:00:00+07:00). Kosong = mulai dari sekarang." },
      timeMax: { type: "string", maxLength: 100, description: "Batas akhir rentang (ISO 8601 dengan zona WIB, mis. 2026-11-30T00:00:00+07:00). Kosong = 7 hari ke depan." },
      maxResults: { type: "integer", minimum: 1, maximum: 50, description: "Jumlah acara maksimal (default 10)." },
    },
    required: [],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { count: { type: "integer" }, events: { type: "array" }, human: { type: "string" } } },
});

export const CALENDAR_CREATE = def({
  name: "calendar.create",
  description:
    "Membuat acara baru di Google Calendar pengguna. Dipakai bila pengguna meminta dibuatkan jadwal/acara/pengingat (mis. meeting besok jam 3 sore, deadline, janji). WAJIB isi judul + jam mulai + jam selesai (zona Asia/Jakarta). Pengingat (reminders) bisa diisi supaya aplikasi Google Calendar pengguna mengingatkannya.",
  category: "automation",
  skill: "calendar",
  risk: "medium",
  requiresApproval: true,
  connector: "calendar",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      summary: { type: "string", minLength: 1, maxLength: 500, description: "Judul acara (wajib)." },
      start: { type: "string", minLength: 1, maxLength: 100, description: "Jam mulai (ISO 8601, zona Asia/Jakarta — mis. 2026-11-30T15:00:00+07:00)." },
      end: { type: "string", minLength: 1, maxLength: 100, description: "Jam selesai (ISO 8601, zona Asia/Jakarta — harus setelah jam mulai)." },
      description: { type: "string", maxLength: 5000, description: "Catatan acara (opsional)." },
      location: { type: "string", maxLength: 500, description: "Lokasi acara (opsional)." },
      reminders: { type: "object", description: "Pengingat acara (opsional): { overrides: [{ method: \"popup\" atau \"email\", minutes: angka menit sebelum acara }] } — diteruskan ke Google Calendar supaya aplikasi pengguna yang mengingatkan.", properties: { overrides: { type: "array", items: { type: "object", properties: { method: { type: "string" }, minutes: { type: "integer" } } } } } },
    },
    required: ["summary", "start", "end"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { eventId: { type: "string" }, htmlLink: { type: "string" }, human: { type: "string" } } },
});

export const CALENDAR_UPDATE = def({
  name: "calendar.update",
  description:
    "Mengubah jadwal/acara yang sudah ada di Google Calendar pengguna (judul, jam mulai/selesai, catatan, atau lokasi). Dipakai bila pengguna meminta memindahkan/mengubah jadwal — biasanya setelah calendar.list menemukan eventId-nya. Hanya field yang diisi yang diubah.",
  category: "automation",
  skill: "calendar",
  risk: "medium",
  requiresApproval: true,
  connector: "calendar",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      eventId: { type: "string", minLength: 1, maxLength: 500, description: "ID acara dari hasil calendar.list (wajib)." },
      summary: { type: "string", minLength: 1, maxLength: 500, description: "Judul baru (opsional)." },
      start: { type: "string", minLength: 1, maxLength: 100, description: "Jam mulai baru (ISO 8601, zona Asia/Jakarta — opsional)." },
      end: { type: "string", minLength: 1, maxLength: 100, description: "Jam selesai baru (ISO 8601, zona Asia/Jakarta — opsional)." },
      description: { type: "string", maxLength: 5000, description: "Catatan baru (opsional)." },
      location: { type: "string", maxLength: 500, description: "Lokasi baru (opsional)." },
    },
    required: ["eventId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { eventId: { type: "string" }, htmlLink: { type: "string" }, human: { type: "string" } } },
});

export const CALENDAR_DELETE = def({
  name: "calendar.delete",
  description:
    "Menghapus acara dari Google Calendar pengguna. Dipakai HANYA bila pengguna secara eksplisit meminta menghapus/membatalkan acara tertentu — sebutkan dulu nama + tanggal acaranya, dan hapus hanya setelah pengguna mengizinkan lewat pop Izinkan. Penghapusan tidak bisa dibatalkan.",
  category: "automation",
  skill: "calendar",
  risk: "high",
  requiresApproval: true,
  connector: "calendar",
  mcpServer: null,
  parameters: {
    type: "object",
    properties: {
      eventId: { type: "string", minLength: 1, maxLength: 500, description: "ID acara dari hasil calendar.list (wajib)." },
    },
    required: ["eventId"],
    additionalProperties: false,
  },
  returns: { type: "object", properties: { eventId: { type: "string" }, human: { type: "string" } } },
});

export const CONNECTOR_TOOLS = [
  GMAIL_SEARCH, GMAIL_LATEST, GMAIL_READ, GMAIL_READ_ATTACHMENT, GMAIL_SEND,
  DRIVE_LIST, DRIVE_READ, DRIVE_UPLOAD,
  SPREADSHEET_CREATE_FILE, WRITING_CREATE_DOCX, WRITING_EDIT_DOCX, PPTX_CREATE_FILE,
  SHEETS_READ, SHEETS_APPEND, SHEETS_UPDATE, SHEETS_CREATE,
  DOCS_READ, DOCS_CREATE, DOCS_APPEND,
  FORMS_LIST, FORMS_READ, FORMS_RESPONSES, FORMS_CREATE,
  NOTION_SEARCH, NOTION_READ, NOTION_CREATE,
  CALENDAR_LIST, CALENDAR_CREATE, CALENDAR_UPDATE, CALENDAR_DELETE,
  GITHUB_READ_FILE, CODE_EXECUTE,
];

export function getConnectorTool(name) {
  return CONNECTOR_TOOLS.find((t) => t.name === name) || null;
}
