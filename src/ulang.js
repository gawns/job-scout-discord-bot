// "Ulang dari awal": semua pencarian berhenti, thread-nya dihapus, dan riwayat kiriman dikosongkan. CV dan profil tetap ada.
import { q, semua, jalan, simpan, catat } from './db.js';
import { semuaUtas } from './utas.js';
import { rest, baris, tombol, pilihan, jenisTeks } from './discord.js';

export async function mulaiUlang(env, u) {
  const kini = Date.now(), sebelum = String(BigInt(kini - 1420070400000) << 22n); // hanya pesan sebelum tombol dipencet
  const utas = await semuaUtas(env, u.id);
  await env.DB.batch([
    q(env, "DELETE FROM meta WHERE k IN (SELECT 'rekap:' || id FROM cari WHERE user_id = ?1)", u.id), q(env, 'DELETE FROM utas_cari WHERE user_id = ?1', u.id),
    q(env, 'DELETE FROM kiriman WHERE user_id = ?1', u.id), q(env, 'DELETE FROM cari_tugas WHERE cari_id IN (SELECT id FROM cari WHERE user_id = ?1)', u.id), q(env, 'DELETE FROM cari WHERE user_id = ?1', u.id),
    q(env, 'DELETE FROM tugas WHERE id NOT IN (SELECT tugas_id FROM cari_tugas)'),
    q(env, "UPDATE user SET status = 'cek' WHERE id = ?1", u.id),
  ]);
  await simpan(env, `draf:${u.id}`, JSON.stringify({ at: kini })); // menunggu user memencet Mulai cari
  if (utas.length) await simpan(env, `ulang:${u.id}`, JSON.stringify({ thread: utas[0], sisa: utas.slice(1), sebelum, gagal: 0 }));
}

export const pesanUlang = (u) => ({
  content: `Oke, thread dan loker lama lagi kuhapus, sekitar 1-5 menit.\n\nSekarang mau nyari jenis apa? Posisinya masih **${u.posisi.join(', ')}** di sekitar **${u.label}**.`,
  components: [baris(pilihan('uj', 'Jenis kerja', Object.entries(jenisTeks).map(([value, label]) => ({ label, value, default: u.jenis.includes(value) })), { min_values: 1, max_values: Object.keys(jenisTeks).length })),
    baris(tombol('pas', 'Mulai cari', 3), tombol('ubah', 'Ubah yang lain'))],
});

// Mengembalikan true selama masih ada yang dihapus, supaya langkah lain menunggu giliran.
export async function langkahUlang(env) {
  let jatah = 35, kerja = false;
  for (const m of await semua(env, "SELECT k, v FROM meta WHERE k LIKE 'ulang:%' LIMIT 1")) {
    const s = { sisa: [], ...JSON.parse(m.v) }; kerja = true;
    // Thread pertama selesai, lanjut ke thread berikutnya di putaran selanjutnya.
    const lanjut = () => (s.sisa?.length ? simpan(env, m.k, JSON.stringify({ ...s, thread: s.sisa[0], sisa: s.sisa.slice(1), gagal: 0, buka: 0 })) : jalan(env, 'DELETE FROM meta WHERE k = ?1', m.k));
    try {
      // Thread-nya dihapus sekalian. Kalau bot tidak punya izinnya, pesannya yang dihapus satu per satu.
      for (; s.thread && !s.buka; s.thread = s.sisa.shift(), await simpan(env, m.k, JSON.stringify(s))) if (!await rest(env, 'DELETE', `/channels/${s.thread}`).then(() => true, (e) => { if (e.status === 404) return true; if (e.status >= 500) throw e; return false; })) break;
      if (!s.thread) { await jalan(env, 'DELETE FROM meta WHERE k = ?1', m.k); continue; }
      // Thread yang ditutup dibuka dulu, karena isi thread tertutup tidak bisa dihapus.
      if (!s.buka) { await rest(env, 'PATCH', `/channels/${s.thread}`, { archived: false }).catch((e) => { if (e.status === 404) throw e; }); s.buka = 1; await simpan(env, m.k, JSON.stringify(s)); }
      for (let before = s.sebelum, hal = 0; hal < 6; hal++) {
        const pesan = await rest(env, 'GET', `/channels/${s.thread}/messages?limit=100&before=${before}`);
        for (const p of pesan) {
          if (p.author?.id !== env.APP_ID || p.type !== 0) continue; // pesan user dan pesan sistem tidak disentuh
          if (!jatah--) return true; // dilanjutkan menit berikutnya
          await rest(env, 'DELETE', `/channels/${s.thread}/messages/${p.id}`).catch((e) => { if (e.status !== 404) throw e; });
        }
        if (pesan.length < 100) break;
        before = pesan.at(-1).id;
      }
      await rest(env, 'PATCH', `/channels/${s.thread}`, { archived: true }).catch(() => {}); await lanjut();
    } catch (e) {
      await catat(env, 'ulang', e);
      if (e.status === 404 || s.gagal >= 4) await lanjut(); else await simpan(env, m.k, JSON.stringify({ ...s, gagal: s.gagal + 1 }));
    }
  }
  return kerja;
}
