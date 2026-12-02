# Panduan Analisis Spreadsheet

Panduan pelengkap skill Spreadsheet — apa yang dianalisis tool dan cara
membaca hasilnya.

## Yang dianalisis tool

Untuk tiap sheet, tool mengembalikan:

- **Nama sheet**, jumlah baris data (di luar header) dan jumlah kolom.
- **Nama kolom** (dari baris pertama) dan tipenya: "angka" bila
  setengah atau lebih isi kolom berupa angka, selain itu "teks".
- **Kolom angka**: jumlah nilai, total, rata-rata, nilai terkecil dan
  terbesar.
- **Kolom teks**: 5 nilai yang paling sering muncul beserta jumlahnya.
- **Sel kosong**: jumlah sel kosong per kolom.

## Cara membaca hasil

- Total dan rata-rata hanya bermakna untuk kolom yang memang berupa
  angka (harga, jumlah, skor). Kalau kolom berisi kode (mis. "001",
  "002"), angka itu bukan untuk dijumlahkan — sebutkan sebagai data
  teks.
- Nilai teratas kolom teks berguna untuk melihat kategori yang paling
  banyak (mis. produk terlaris, kota terbanyak).
- Sel kosong yang banyak di satu kolom menandakan data belum lengkap —
  sebutkan itu sebagai catatan, bukan sebagai nol.

## Batasan

- Analisis dibatasi 5.000 baris dan 50 kolom pertama; file yang lebih
  besar tetap dibaca sebagian dan ditandai `truncated: true`.
- Baris pertama selalu dianggap header (nama kolom). Kalau file tidak
  punya header, kolom diberi nama "Kolom 1", "Kolom 2", dan seterusnya.
- Tool tidak membuat grafik dan tidak mengubah file — hanya analisis.
