// Panel tetap di #job-search: satu kotak berisi banner, dan tombolnya.
import { baris, rest, kirim } from './discord.js';
import { ambil, simpan } from './db.js';

const VERSI = 5; // naikkan kalau isi panel atau banner berubah, pesan lama akan diperbarui sendiri
const V2 = 1 << 15;
const teks = (content) => ({ type: 10, content });
const garis = { type: 14, divider: true, spacing: 1 };
const btn = (custom_id, label, emoji, style = 2) => ({ type: 2, style, label, custom_id, emoji: { name: emoji } });

export const panel = (env) => ({ flags: V2, allowed_mentions: { parse: [] }, components: [{ type: 17, accent_color: 0xd63a1f, components: [
  { type: 12, items: [{ media: { url: `${env.ALAMAT}/banner.png?v=${VERSI}` }, description: 'Cari kerja di sini' }] },
  teks('**Mau cari kerja?**\nPencet **Masukin data**, isi form singkat, nanti lokernya kukirim ke thread pribadimu. Boleh sampai 5 pencarian, tiap pencarian punya thread sendiri. Gratis.\n\n🟢 **Hijau:** perusahaannya ada buktinya\n🟡 **Kuning:** cek dulu sebelum ngelamar\n🔴 **Merah:** kelihatan scam'),
  garis,
  baris(btn('mulai:', 'Masukin data', '📝', 1), btn('cv', 'Lihat CV', '📄')),
  baris(btn('jk', 'Jenis kerja', '💼', 1), btn('ls:0', 'Yang disimpan', '📌', 3), btn('lb:0', 'Yang dibuang', '🗑️')),
  teks('-# **Jenis kerja** = semua lokermu per jenis: magang, part-time, dan lainnya. Jawabannya cuma kamu yang bisa lihat.'),
] }] });

export async function pasangPanel(env) {
  const tanda = `${VERSI}|${env.CHANNEL_ID}`;
  if (await ambil(env, 'panel') === tanda) return false;
  if (Date.now() - Number(await ambil(env, 'panel_coba') || 0) < 50_000) return false; // cron dan /status tidak memasang bersamaan
  await simpan(env, 'panel_coba', Date.now());
  const lama = await ambil(env, 'sambutan');
  // Panel lama diedit di tempat. Kalau pesannya sudah dihapus, baru dikirim lagi.
  const m = (lama && await rest(env, 'PATCH', `/channels/${env.CHANNEL_ID}/messages/${lama}`, panel(env)).catch((e) => { if (e.status === 404) return null; throw e; })) || await kirim(env, env.CHANNEL_ID, panel(env));
  await simpan(env, 'sambutan', m.id || lama); await simpan(env, 'panel', tanda);
  return true;
}
