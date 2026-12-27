// Tiap user boleh punya sampai 5 pencarian yang jalan bareng. Data di tabel user = isian terakhir, tabel cari = pencarian yang jalan.
import { ambil, simpan, jalan, q, satu, semua, bacaUser } from './db.js';
import { baris, tombol, pilihan, jenisTeks, bersih } from './discord.js';

export const MAKS_CARI = 5;
const ANGKA = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'], kunci = (id) => `draf:${id}`;
// Penanda ada isian yang menunggu jawaban user. Diambil sekali, jadi tombol yang dipencet dua kali tidak membuat dua pencarian.
export const tungguJawaban = (env, id, isi = {}) => simpan(env, kunci(id), JSON.stringify({ ...isi, at: Date.now() }));
export const isiTunggu = async (env, id) => JSON.parse(await ambil(env, kunci(id)) || 'null');
export const ambilJawaban = async (env, id) => (await jalan(env, 'DELETE FROM meta WHERE k = ?1', kunci(id))).meta.changes > 0;

export const daftarCari = async (env, id) => (await semua(env, "SELECT c.*, (SELECT COUNT(*) FROM kiriman k WHERE k.cari_id = c.id AND k.status = 'kirim') terkirim, (SELECT thread_id FROM utas_cari t WHERE t.cari_id = c.id AND t.lampu = 'hijau') hijau FROM cari c WHERE c.user_id = ?1 ORDER BY c.no", id)).map(bacaUser);
export const samaDengan = (u, daftar) => daftar.find((c) => c.kode === u.kode && c.jenis.join() === u.jenis.join() && [...c.posisi].sort().join().toLowerCase() === [...u.posisi].sort().join().toLowerCase());

// Menyalin isian user jadi pencarian baru. null kalau sudah penuh.
export const buatCari = async (env, id, kini) => (await satu(env, `INSERT INTO cari (user_id, posisi, skill, pengalaman, label, kode, lat, lon, jenis, umur, min_gaji, pemula, aktif_at, no)
  SELECT id, posisi, skill, pengalaman, label, kode, lat, lon, jenis, umur, min_gaji, pemula, ?2, (SELECT MIN(value) FROM json_each('[1,2,3,4,5]') WHERE value NOT IN (SELECT no FROM cari WHERE user_id = ?1)) FROM user WHERE id = ?1 AND (SELECT COUNT(*) FROM cari WHERE user_id = ?1) < ?3 RETURNING id`, id, kini, MAKS_CARI))?.id ?? null;
export const hentikanCari = (env, id, cari) => env.DB.batch([
  q(env, "DELETE FROM kiriman WHERE user_id = ?1 AND cari_id = ?2 AND status IN ('antre', 'bukan')", id, cari),
  q(env, 'DELETE FROM cari_tugas WHERE cari_id IN (SELECT id FROM cari WHERE id = ?2 AND user_id = ?1)', id, cari),
  q(env, 'DELETE FROM cari WHERE id = ?2 AND user_id = ?1', id, cari), q(env, 'DELETE FROM meta WHERE k = ?1', `rekap:${cari}`),
  q(env, 'DELETE FROM tugas WHERE id NOT IN (SELECT tugas_id FROM cari_tugas)'),
]);

export const ringkas = (x) => `**${bersih(x.posisi.join(', '))}**\n${bersih(x.label)} · ${x.jenis.map((j) => jenisTeks[j]).join(', ')} · ${x.umur} hari terakhir${x.pemula ? ' · tanpa pengalaman' : ''}${x.min_gaji ? ` · min. ${x.min_gaji / 1e6} juta` : ''}`;
export const urutan = (daftar) => daftar.map((c) => `${ANGKA[c.no - 1]} ${ringkas(c)}\n-# ${c.hijau ? `<#${c.hijau}> · ` : ''}${c.terkirim} loker terkirim${c.batch_selesai ? '' : ', masih pencarian awal'}`).join('\n');
export const pilihHenti = (daftar) => baris(pilihan('henti', 'Hentikan satu pencarian', daftar.map((c) => ({ label: `${c.no}. ${c.posisi.join(', ')}`.slice(0, 100), description: c.label.slice(0, 100), value: String(c.id) }))));
export const pesanPenuh = (daftar) => ({ content: `Pencarianmu sudah ${MAKS_CARI}, itu maksimalnya. Hentikan satu dulu kalau mau nambah.\n\n${urutan(daftar)}`.slice(0, 2000), components: [pilihHenti(daftar)] });

export function pesanBanding(u, daftar, { kurang = [], catatan = '' } = {}) {
  const no = [1, 2, 3, 4, 5].find((n) => !daftar.some((c) => c.no === n)) || MAKS_CARI;
  const opsi = [['pemula', 'Tanpa pengalaman / fresh graduate', !!u.pemula], ...[2, 3, 5].map((x) => [`gaji${x}`, `Gaji minimal ${x} juta`, u.min_gaji === x * 1e6])];
  return {
    content: `⚠️ **Kamu sudah punya ${daftar.length} pencarian yang ${u.status === 'jeda' ? 'dijeda' : 'jalan'}**\n${urutan(daftar)}\n\n**Yang baru, jadi nomor ${no}:**\n${ANGKA[no - 1]} ${ringkas(u)}\n\nKalau dilanjutkan, semuanya jalan bareng dan yang baru dibuatkan thread sendiri. Yang lama nggak berubah.${kurang.length ? `\n\nBiar lebih pas (boleh dilewati):\n${kurang.map((k) => `- ${k}`).join('\n')}` : ''}${catatan ? `\n\n${catatan}` : ''}`.slice(0, 2000),
    components: [
      baris(pilihan('umur', 'Umur loker', [1, 3, 7, 14].map((x) => ({ label: `Loker ${x} hari terakhir`, value: String(x), default: u.umur === x })))),
      baris(pilihan('filter', 'Filter tambahan (boleh kosong)', opsi.map(([value, label, x]) => ({ label, value, default: x })), { min_values: 0, max_values: 2 })),
      baris(tombol('pas', 'Lanjutkan yang baru', 3), tombol('tetap', 'Nggak jadi'), tombol('ubah', 'Ubah lagi')),
    ],
  };
}
