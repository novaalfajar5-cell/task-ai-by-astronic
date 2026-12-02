# Referensi: Praktik Terbaik Coding

File ini adalah referensi untuk skill `coding`. Instruksi utama ada di
`SKILL.md`.

## Menulis kode yang bagus

- Satu fungsi, satu tugas. Kalau fungsi sudah lebih dari 30 baris,
  kemungkinan besar bisa dipecah.
- Nama yang jelas lebih penting daripada komentar yang panjang. Kalau
  kodenya butuh banyak komentar untuk dimengerti, namanya mungkin
  kurang jelas.
- Jangan mengulang kode yang sama di banyak tempat — jadikan fungsi.
- Tangani kasus yang tidak normal (input kosong, file tidak ada, jaringan
  gagal), bukan hanya kasus yang ideal.

## Menjelaskan kode ke pemula

- Mulai dari "kode ini gunanya untuk apa", baru "bagaimana caranya".
- Pakai analogi dari kehidupan sehari-hari kalau membantu (mis. variabel
  seperti kotak berlabel, fungsi seperti resep masakan).
- Jangan memakai jargon tanpa menjelaskan artinya di awal.

## Keamanan yang selalu diingatkan

- Kata sandi, API key, dan token: simpan di environment variable,
  jangan pernah di dalam kode.
- Data dari pengguna: selalu divalidasi dan dibersihkan.
- Jangan menjalankan perintah dari input pengguna tanpa memeriksa.
