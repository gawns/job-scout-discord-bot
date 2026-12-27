// Kasus nyata untuk menguji penilaian lampu, dikumpulkan 27 Des 2026. Bukan data karangan.
// Isinya ringkasan dengan kata sendiri, tanpa menambah detail yang tidak ada, dari sumber di kolom "bukti". Nomor HP dan nama orang tidak disimpan.
// scam = sudah dibantah pemeriksa fakta, perusahaan, atau korbannya. asli = tayang di portal loker dan tidak ada tanda penipuan.
const c = (label, nama, bukti, isi) => ({ label, nama, bukti, judul: '', perusahaan: '', kota: '', gaji: '', syarat: '', teks: '', sumber: '', kontak: [], tanda: [], hasil: [], ...isi });
const h = (u, j, s) => ({ u, j, s });

export const CONTOH = [
  c('scam', 'Aice', 'https://turnbackhoax.id/articles/35869-penipuan-video-pendaftaran-lowongan-kerja-aice', { judul: 'Karyawan', perusahaan: 'PT Golden Frozen Foodindo (Aice)', kota: 'Sesuai domisili', sumber: 'tiktok.com',
    teks: 'Akun TikTok Loker Indonesia. Lowongan kerja Aice, penempatan sesuai alamat domisili. Pendaftaran lewat link di bio profil. Formulirnya meminta nama, alamat, dan nomor Telegram.' }),
  c('scam', 'Alfamart', 'https://turnbackhoax.id/articles/26618', { judul: 'Karyawan Alfamart', perusahaan: 'Alfamart', gaji: 'Rp3,8 juta per bulan', syarat: 'Usia 18-40, ijazah tidak diperlukan', sumber: 'tiktok.com',
    teks: 'Akun TikTok lowongan kerja. Dicari karyawan Alfamart pria dan wanita, ijazah tidak diperlukan. Pendaftaran lewat tautan yang dibagikan akun ini, bukan laman karier Alfamart.', hasil: [h('https://alfakarir.alfamart.co.id/', 'Alfamart Karir', 'Laman karier resmi Alfamart untuk kantor cabang di Indonesia.')] }),
  c('scam', 'Telkomsel', 'https://turnbackhoax.id/articles/35843-penipuan-pendaftaran-lowongan-kerja-telkomsel-melalui-dm-tiktok', { judul: 'Staf kantor', perusahaan: 'Telkomsel', sumber: 'tiktok.com',
    teks: 'Akun TikTok jobstreet7. Lowongan kerja kantor Telkomsel, dibutuhkan segera untuk beberapa posisi. Pendaftaran lewat DM TikTok.', hasil: [h('https://career.telkomsel.com/Jobs', 'Telkomsel Career', 'Laman karier resmi Telkomsel. Saat ini tidak ada rekrutmen.')] }),
  c('scam', 'United Tractors', 'https://turnbackhoax.id/articles/35286-penipuan-tautan-lowongan-kerja-united-tractors', { judul: 'Karyawan', perusahaan: 'PT United Tractors Tbk', sumber: 'tiktok.com',
    teks: 'Akun TikTok infoterupdate2026. Lowongan kerja PT United Tractors Tbk 2026. Daftar lewat link di profil akun ini.', hasil: [h('https://www.unitedtractors.com/', 'PT United Tractors Tbk', 'Situs resmi dan laman karier PT United Tractors Tbk.')] }),
  c('scam', 'Mie Gacoan', 'https://turnbackhoax.id/articles/34279-penipuan-tautan-pendaftaran-lowongan-mie-gacoan', { judul: 'Kasir, Chef, Pelayan', perusahaan: 'Mie Gacoan', kota: 'Seluruh cabang', gaji: 'Kasir Rp4,2 juta, chef Rp6 juta, pelayan Rp3,5 juta', sumber: 'facebook.com',
    teks: 'Akun Facebook News Loker 2026. Lowongan Mie Gacoan seluruh cabang di Indonesia, butuh karyawan secepatnya. Daftar lewat tautan yang bukan situs resmi Mie Gacoan.' }),
  c('scam', 'Pertamina', 'https://www.kompas.com/cekfakta/read/2026/04/29/163600782/-hoaks-poster-lowongan-kerja-pertamina-pada-april-2026', { judul: 'Berbagai posisi', perusahaan: 'PT Pertamina (Persero)', sumber: 'facebook.com',
    teks: 'Poster yang dibagikan beberapa akun Facebook, bukan akun resmi Pertamina. Isinya Pertamina membuka lowongan beragam posisi pada April 2026.', hasil: [h('https://recruitment.pertamina.com/', 'Rekrutmen Pertamina', 'Rekrutmen resmi Pertamina, tidak memungut biaya dan tidak bekerja sama dengan travel.')] }),
  c('scam', 'KAI', 'https://jalahoaks.jakarta.go.id/detail/Hoaks-Lowongan-Kerja-KAI-2026', { judul: 'Pegawai KAI', perusahaan: 'PT Kereta Api Indonesia (Persero)', sumber: 'threads.com',
    teks: 'Unggahan di Threads, bukan akun resmi KAI. Isinya pembukaan lowongan kerja PT Kereta Api Indonesia tahun 2026.', hasil: [h('https://karier.kai.id/', 'Rekrutmen KAI', 'Portal rekrutmen resmi KAI Group.')] }),
  c('scam', 'Magang Kemenimipas', 'https://turnbackhoax.id/articles/35980-penipuan-tautan-pendaftaran-magang-nasional-kemenimipas-2026', { judul: 'Magang Nasional 2026', perusahaan: 'Kementerian Imigrasi dan Pemasyarakatan', sumber: 'facebook.com',
    teks: 'Akun Facebook Program Pemagangan 2026. Isi nama lengkap sesuai KTP dan nomor Telegram aktif, lalu masukkan kode verifikasi yang dikirim ke Telegram.' }),
  c('scam', 'Magang Kemenkeu', 'https://hariannegeri.com/penipuan-tautan-pendaftaran-magang-di-kementerian-keuangan', { judul: 'Magang Analis Kebijakan Fiskal, Komunikasi Publik', perusahaan: 'Kementerian Keuangan', sumber: 'facebook.com',
    teks: 'Akun Facebook Gimana Aksi. Magang Kementerian Keuangan 2026 untuk mahasiswa aktif. Daftar lewat link di postingan ini, bukan situs pemerintah.' }),
  c('scam', 'Magang pemerintah 3,3 juta', 'https://teropongmedia.id/cek-fakta-program-magang-pemerintah-berbayar-rp33-juta-di-akun-loker_2025__/', { judul: 'Magang pemerintah', perusahaan: 'Pemerintah', gaji: 'Uang saku Rp3,3 juta', sumber: 'tiktok.com',
    teks: 'Akun TikTok loker_2025. Magang dari pemerintah untuk 20.000 lulusan D3 sampai S1, usia tidak dibatasi. Pendaftaran lewat link di bio.' }),
  c('scam', 'Content writer ruko kosong Jogja', 'https://mojok.co/terminal/apes-jadi-korban-lowongan-kerja-palsu-di-facebook/', { judul: 'Content Writer', perusahaan: '', kota: 'Kota Yogyakarta', gaji: 'Rp2,5 juta', syarat: 'Minimal SMA, siap lembur', sumber: 'facebook.com',
    teks: 'Grup Facebook loker Jogja. Pelamar diminta datang ke kantor di Jalan Magelang. Di sana diminta biaya training Rp150.000 yang disebut komitmen, plus fotokopi KTP.' }),
  c('scam', 'Kerja like video', 'https://karir.resmi.id/tips-karier/penipuan-kerja-online-berkedok-tugas-like-rating-dan-deposit', { judul: 'Kerja online dari rumah', perusahaan: '', gaji: 'Rp50.000 per tugas', sumber: 'wa.me', kontak: ['wa:x'],
    teks: 'Kerja dari rumah, tugasnya like dan subscribe video. Setelah beberapa tugas, peserta harus deposit dulu untuk membuka tugas berikutnya.' }),

  c('asli', 'Bloomery', 'https://www.lokerjogja.id/lowongan/full-time-quality-assurance-web-data-solution-intern-di-bloomery/', { judul: 'Web & Data Solution Intern', perusahaan: 'Bloomery', kota: 'Sleman', gaji: 'Kompetitif', sumber: 'lokerjogja.id',
    teks: 'Bloomery, Jl. Lempongsari No.9, Sariharjo, Ngaglik, Sleman. Magang dibayar, bantu urus website dan database ERP. Mahasiswa IT atau lulusan baru, minimal 3 hari di kantor per minggu. Hati-hati penipuan.',
    hasil: [h('https://www.loker.id/profile/bloomery-group', 'Bloomery Group', 'Makanan dan minuman, Sleman, Yogyakarta. Toko dessert dengan cabang di beberapa kota.'), h('https://glints.com/id/companies/pt-bloomery-sekawan-sejahtera/570a9513-f2b3-4cb0-b6d2-99d5d22badc5', 'PT. Bloomery Sekawan Sejahtera', 'Jl. Lempongsari No.9, Sariharjo, Ngaglik, Sleman.')] }),
  c('asli', 'Sabila Transport', 'https://www.lokerjogja.id/lowongan/website-developer-di-sabila-transport/', { judul: 'Website Developer', perusahaan: 'Sabila Transport', kota: 'Kota Yogyakarta', gaji: 'Kompetitif', syarat: 'HTML, PHP, MySQL, CSS, WordPress', sumber: 'lokerjogja.id',
    teks: 'Sabila Transport, Jl. Gambir Anom No.26, Pandeyan, Umbulharjo, Kota Jogja. Mengelola website perusahaan. Lamaran dikirim lewat email.',
    hasil: [h('https://www.carmudi.co.id/journal/daftar-rental-mobil-di-jogja/', 'Daftar rental mobil di Jogja', 'Sabila Transport, rental mobil di Jl. Gambir Anom No.26, Pandeyan, Umbulharjo.')] }),
  c('asli', 'Yayasan Barkasmal', 'https://www.lokerjogja.id/lowongan/content-creator-di-yayasan-barkasmal-nusantara-10', { judul: 'Content Creator', perusahaan: 'Yayasan Barkasmal Nusantara', kota: 'Sleman', gaji: 'Mulai Rp2 juta', sumber: 'lokerjogja.id', kontak: ['wa:x'],
    teks: 'Yayasan Barkasmal Nusantara, Jl. Komp Turonggosari II No. 23 B, Depok, Sleman. Berkas: CV, ijazah terakhir, portofolio. Kirim ke WhatsApp, email, atau datang ke sekretariat.' }),
  c('asli', 'Terus Berbuat Kebaikan Group', 'https://www.lokerjogja.id/lowongan/konten-kreator-di-terus-berbuat-kebaikan-group', { judul: 'Konten Kreator', perusahaan: 'Terus Berbuat Kebaikan Group', kota: 'Sleman', gaji: 'Rp2-3 juta', sumber: 'lokerjogja.id', kontak: ['wa:x'],
    teks: 'Percaya diri di depan kamera, jujur, disiplin. Berkas: surat lamaran, CV, KTP, KK, pas foto, ijazah, SKCK. Kirim lewat nomor telepon.' }),
  c('asli', 'Yogyakarta Laser', 'https://www.lokerjogja.id/lowongan/operator-mesin-laser-di-yogyakarta-laser-cnc-router-3', { judul: 'Operator Mesin Laser', perusahaan: 'Yogyakarta Laser & CNC Router', kota: 'Sleman', gaji: 'UMR, bonus omzet, uang lembur', sumber: 'lokerjogja.id', kontak: ['wa:x'],
    teks: 'Yogyakarta Laser & CNC Router, Jl. Wonosari Km. 10, Berbah, Sleman. Bisa CorelDRAW, lulusan baru boleh. Berkas: surat lamaran, CV, foto, fotokopi KTP, KK, transkrip, ijazah.' }),
  c('asli', 'Ambarrukmo Group', 'https://www.lokerjogja.id/lowongan/event-marketing-communications-marcomm-internship-mechanical-electricity-plumbing-engineer-advisor-di-ambarrukmo-group/', { judul: 'Marcomm Internship', perusahaan: 'Ambarrukmo Group', kota: 'Sleman', syarat: 'D3 atau S1', sumber: 'lokerjogja.id',
    teks: 'Ambarrukmo Group membuka lowongan Event/Marketing Communications, Marcomm Internship, dan MEP Engineer Advisor untuk wilayah Sleman.' }),
];
