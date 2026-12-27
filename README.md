# Job Scout

> Open source di bawah lisensi MIT. Dibuat untuk dipakai siapa pun, isi sendiri semua `ISI_...` dan secret-nya dengan punyamu.

Bot Discord `searcher.bot` di `#job-search`. User kirim CV, link portofolio, atau posisi yang dicari. Bot mencarikan loker sampai 100 km dan membaginya ke tiga thread pribadi per pencarian (maksimal 5 pencarian): hijau (ada buktinya), kuning (perlu dicek), merah (kelihatan scam).

Semua perintah dijalankan di CMD, dari folder ini, dengan wrangler yang login ke akun Cloudflare kamu sendiri.

## Pasang pertama kali

1. Login, lalu isi `account_id` di `wrangler.toml` (ganti `ISI_ACCOUNT_ID_CLOUDFLARE_KAMU`) dengan Account ID yang muncul.
   ```
   npx wrangler login
   npx wrangler whoami
   ```
2. Buat database, lalu salin `database_id` yang muncul ke `wrangler.toml` (ganti `ISI_D1_DATABASE_ID`). Kalau wrangler menawarkan mengubah config sendiri, jawab **No**.
   ```
   npx wrangler d1 create job-scout
   ```
3. Deploy. Hasilnya harus tertulis `Uploaded job-scout`, dan ada alamat yang berakhiran `workers.dev`.
   ```
   npx wrangler deploy
   ```
4. Isi kunci. Tempel nilainya saat diminta, jangan ditulis di file.
   ```
   npx wrangler secret put DISCORD_TOKEN
   npx wrangler secret put KEENABLE_API_KEY
   npx wrangler secret put AI_API_KEY
   ```
   `CV_KEY` dibuat acak. Simpan salinannya, karena kalau hilang teks CV yang tersimpan tidak bisa dibuka lagi.
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   npx wrangler secret put CV_KEY
   ```
5. Di Discord Developer Portal, buka searcher.bot, General Information, lalu isi **Interactions Endpoint URL**:
   ```
   https://nama-worker-kamu.workers.dev/interactions
   ```

Buka `/status` sekali setelah deploy, panel langsung muncul di `#job-search`. Kalau isi panel diubah, naikkan `VERSI` di `src/panel.js`.

## Mengecek

- `https://nama-worker-kamu.workers.dev/status` berisi jumlah loker per sumber, kuota terpakai, nilai ujian, dan error 24 jam terakhir. Tidak ada data user.
- Ujian kecocokan jalan sendiri setelah deploy, sekitar 15 menit. Nilainya ada di `ujian.nilai`.
- `ujian_scam` berisi hasil uji 18 kasus nyata: `benar` dari `total`. Lulus artinya scam tidak pernah hijau dan loker asli tidak pernah merah. Yang meleset ada di `salah`.

## Membuka beta

Selama `BETA_BUKA = "0"`, hanya Owner dan Admin yang bisa memakai. Untuk membuka:

1. Pastikan `ujian.nilai` di `/status` minimal 80. Di bawah itu bot tetap menolak member biasa.
2. Beri role beta izin View Channel di `#job-search`.
3. Ubah `BETA_BUKA` jadi `"1"`, isi `BETA_ROLE_ID` kalau mau dibatasi, lalu deploy ulang.

Setelah beta selesai, isi `BETA_SELESAI`. Teks CV terhapus otomatis 30 hari sesudahnya.

## Isi folder

| File | Isi |
| --- | --- |
| `src/panel.js`, `public/banner.png` | Panel di `#job-search` |
| `src/interaksi.js` | Tombol dan form Discord |
| `src/profil.js` | Membaca CV dan portofolio |
| `src/sumber.js` | Pencarian loker lewat Keenable |
| `src/saring.js` | Aturan penipuan, jarak, umur, gaji |
| `src/lampu.js` | Penilaian hijau, kuning, merah |
| `src/contoh-scam.js` | 18 kasus nyata untuk menguji lampu, lengkap dengan sumbernya |
| `src/utas.js` | Tiga thread untuk tiap pencarian dan cara pakainya |
| `src/draf.js` | Pencarian tiap user, maksimal 5 jalan bareng |
| `src/rapi.js` | Menghapus balasan pribadi yang lama |
| `src/kamus.js` | 300 contoh latihan kecocokan, 75 di antaranya soal ujian |
| `src/cron.js` | Yang jalan tiap menit |
| `src/wilayah-data.js` | Koordinat 514 kabupaten/kota dan 7.285 kecamatan (cahyadsn, MIT) |

Tes: `npm test` (Node 22 ke atas).
