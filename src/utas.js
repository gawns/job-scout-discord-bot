// Tiap pencarian punya tiga thread sendiri: hijau, kuning, merah. Tiap thread dibuka dengan cara pakainya.
import { semua, satu, jalan, simpan, catat, bacaUser, PENCARIAN } from './db.js';
import { rest, kirim, baris, tombol, bersih, LAMPU } from './discord.js';

const WARNA = ['hijau', 'kuning', 'merah'];
// Contoh: 🟢 1 · Web Developer. Angkanya nomor pencarian.
const namaThread = (l, c) => `${LAMPU[l].emoji} ${c.no} · ${c.posisi[0]}`.slice(0, 90);

const PANDUAN = {
  hijau: (t) => `## 🟢 Loker hijau\nIsinya loker yang nyambung sama kamu **dan** perusahaannya ketemu buktinya.\n\n**Cara pakai**\n1. **Lihat loker** buat baca loker aslinya.\n2. Tertarik? Pencet **Simpan**, nanti kumpul di **Yang disimpan**.\n3. Nggak cocok? **Buang**, terus pilih alasannya biar berikutnya lebih pas.\n4. Ada yang aneh? **Lapor scam**, lokernya pindah ke thread merah.\n\n**Thread lainnya:** 🟡 <#${t.kuning}> perlu dicek, 🔴 <#${t.merah}> kelihatan scam.\n-# Hijau bukan jaminan 100%. Kalau diminta bayar, jangan lanjut.`,
  kuning: (t) => `## 🟡 Loker kuning\nIsinya loker yang buktinya belum cukup. Belum tentu scam, tapi **cek dulu sebelum ngelamar**.\n\n**Cara ngecek**\n1. Baca alasan di kartunya, di situ ditulis apa yang kurang.\n2. Cari nama perusahaannya di Google Maps atau Instagram.\n3. Cocokin alamat dan kontaknya sama yang di loker.\n\n**Habis itu**\n- Aman? Pencet **Simpan ke loker hijau**, pindah ke 🟢 <#${t.hijau}>.\n- Aneh? Pencet **Lapor scam**, pindah ke 🔴 <#${t.merah}>.\n- Nggak minat? **Buang** aja.\n-# Jangan kirim uang, kode OTP, atau data rekening.`,
  merah: (t) => `## 🔴 Loker merah\nIsinya loker yang kelihatan scam. **Jangan dilamar dulu.**\n\n**Cara pakai**\n1. Baca alasannya di kartu, misalnya diminta bayar atau nyatut nama perusahaan.\n2. Botnya salah dan kamu sudah yakin aman? Pencet **Simpan ke loker hijau**, pindah ke 🟢 <#${t.hijau}>.\n3. Memang scam? Biarin aja, atau **Buang**.\n-# Yang masuk sini cuma loker yang nyambung sama pencarianmu, biar kamu nggak kejebak kalau ketemu di tempat lain.`,
};
export const pesanPanduan = (l, t, c) => ({ flags: 1 << 15, components: [{ type: 17, accent_color: LAMPU[l].warna, components: [{ type: 10, content: PANDUAN[l](t).replace('\n', `\n**Pencarian ${c.no}:** ${bersih(c.posisi.join(', '))}, sekitar ${bersih(c.label)}\n\n`) },
  ...(l === 'hijau' ? [baris(tombol('jk', 'Jenis kerja', 1), tombol('ls:0', 'Yang disimpan'), tombol('atur', 'Atur'))] : [])] }] });

export const semuaUtas = async (env, id) => (await semua(env, 'SELECT thread_id FROM utas_cari WHERE user_id = ?1', id)).map((x) => x.thread_id);
export async function bacaUtas(env, cari) {
  const t = {}; for (const x of await semua(env, 'SELECT lampu, thread_id FROM utas_cari WHERE cari_id = ?1', cari)) t[x.lampu] = x.thread_id;
  return t;
}
export const tutupUtas = async (env, daftar, lebih = {}) => { for (const t of daftar) await rest(env, 'PATCH', `/channels/${t}`, { archived: true, ...lebih }).catch((e) => (e.status === 404 ? null : catat(env, 'tutup', e))); };

// Melengkapi tiga thread milik satu pencarian beserta panduannya. Aman diulang, yang sudah ada dilewati.
export async function siapkanUtas(env, c) {
  const t = await bacaUtas(env, c.cari_id);
  for (const l of WARNA) if (!t[l]) {
    t[l] = (await rest(env, 'POST', `/channels/${env.CHANNEL_ID}/threads`, { name: namaThread(l, c), type: 12, invitable: false, auto_archive_duration: 10080 })).id;
    await jalan(env, 'INSERT INTO utas_cari (cari_id, lampu, user_id, thread_id) VALUES (?1, ?2, ?3, ?4)', c.cari_id, l, c.id, t[l]);
    await rest(env, 'PUT', `/channels/${t[l]}/thread-members/${c.id}`);
  }
  const sudah = new Set((await semua(env, 'SELECT lampu FROM utas_cari WHERE cari_id = ?1 AND panduan = 1', c.cari_id)).map((x) => x.lampu));
  for (const l of WARNA) if (!sudah.has(l)) {
    try { await kirim(env, t[l], pesanPanduan(l, t, c)); } catch (e) { if (e.status === 404) await jalan(env, 'DELETE FROM utas_cari WHERE cari_id = ?1 AND lampu = ?2', c.cari_id, l); throw e; } // sudah dihapus: dibuatkan lagi nanti
    await jalan(env, 'UPDATE utas_cari SET panduan = 1 WHERE cari_id = ?1 AND lampu = ?2', c.cari_id, l);
  }
  return t;
}
// Pencarian yang thread-nya belum lengkap dilengkapi, satu pencarian per menit. Yang baru dibuat sedang diurus oleh tombolnya sendiri.
export async function langkahUtas(env) {
  const c = bacaUser(await satu(env, `${PENCARIAN} WHERE u.status = 'aktif' AND c.aktif_at < ?1 AND (SELECT COUNT(*) FROM utas_cari t WHERE t.cari_id = c.id AND t.panduan = 1) < 3 ORDER BY c.id LIMIT 1`, Date.now() - Number(env.JEDA_UTAS_MS ?? 120_000)));
  if (!c) return;
  await siapkanUtas(env, c); return true;
}

// Sekali saja: thread yang dulu dipakai bersama dibersihkan dari kartu dan sapaan milik pencarian lain. Kartunya dikirim ulang ke thread-nya sendiri.
export async function langkahPisah(env) {
  const m = await satu(env, "SELECT k, v FROM meta WHERE k LIKE 'pisah:%' LIMIT 1"); if (!m) return;
  const id = m.k.slice(6), gagal = JSON.parse(m.v).gagal || 0; let jatah = 25;
  const daftar = (await semua(env, `${PENCARIAN} WHERE c.user_id = ?1 ORDER BY c.id`, id)).map(bacaUser), utama = daftar[0], lain = daftar.slice(1);
  try {
    if (utama) {
      const t = await bacaUtas(env, utama.cari_id), punya = new Set((await semua(env, 'SELECT loker_id FROM kiriman WHERE user_id = ?1 AND cari_id != ?2', id, utama.cari_id)).map((x) => String(x.loker_id)));
      const semuaTombol = (k) => (k || []).flatMap((x) => [x.custom_id, ...semuaTombol(x.components)]).filter(Boolean);
      for (const l of WARNA) if (t[l]) {
        await rest(env, 'PATCH', `/channels/${t[l]}`, { name: namaThread(l, utama) }).catch((e) => catat(env, 'nama_thread', e));
        if (!lain.length) continue;
        for (const p of await rest(env, 'GET', `/channels/${t[l]}/messages?limit=100`)) {
          if (p.author?.id !== env.APP_ID || p.type !== 0) continue;
          const kartu = semuaTombol(p.components).filter((x) => /^(s|t|gh|lp):/.test(x)).map((x) => x.split(':')[1]);
          const sapaan = /^(Siap <@|Belum ada loker)/.test(p.content || '') && lain.some((c) => p.content.includes(c.posisi.join(', ')));
          if (!sapaan && !(kartu.length && kartu.every((x) => punya.has(x)))) continue;
          if (!jatah--) return true; // dilanjutkan menit berikutnya
          await rest(env, 'DELETE', `/channels/${t[l]}/messages/${p.id}`).catch((e) => { if (e.status !== 404) throw e; });
        }
      }
    }
    await jalan(env, 'DELETE FROM meta WHERE k = ?1', m.k);
  } catch (e) { await catat(env, 'pisah', e); if (gagal >= 4) await jalan(env, 'DELETE FROM meta WHERE k = ?1', m.k); else await simpan(env, m.k, JSON.stringify({ gagal: gagal + 1 })); }
  return true;
}
