// Balasan "Only you can see this" tidak ditumpuk: begitu ada balasan baru, yang sebelumnya dihapus.
// Discord cuma mengizinkan ini selama 15 menit sejak tombolnya dipencet.
import { ambil, simpan, jalan, satu } from './db.js';
import { rest } from './discord.js';

const MASA = 14 * 60_000;
const hapusBalasan = (env, token) => rest(env, 'DELETE', `/webhooks/${env.APP_ID}/${token}/messages/@original`, undefined, { bot: false }).catch(() => {}); // sudah ditutup user: biarkan

export async function rapikanBalasan(env, i, jawab) {
  const id = i.member?.user?.id; if (!id || !jawab || !/^\d{5,25}$/.test(id)) return;
  const pribadi = (i.message?.flags || 0) & 64, tombol = i.data?.custom_id || '', kunci = `balas:${id}`, kini = Date.now();
  if (tombol === 'hapus!') { await jalan(env, 'DELETE FROM meta WHERE k = ?1', kunci); await new Promise((ok) => setTimeout(ok, Number(env.JEDA_HAPUS_MS ?? 10_000))); return hapusBalasan(env, i.token); }
  const daftar = JSON.parse(await ambil(env, kunci) || '[]').filter((x) => kini - x.at < MASA);
  if (jawab.type === 7) { // pesan yang sama diperbarui, jadi tokennya ikut diperbarui
    if (pribadi) await simpan(env, kunci, JSON.stringify([...daftar.filter((x) => x.m !== i.message.id), { t: i.token, m: i.message.id, at: kini }].slice(-5)));
    return;
  }
  if (jawab.type !== 4 || !((jawab.data?.flags || 0) & 64)) return;
  // CV yang sedang dibaca dan pilihan yang belum dijawab jangan ikut terhapus, kecuali user mengirim form baru.
  const baca = (await satu(env, 'SELECT token FROM baca WHERE user_id = ?1', id))?.token;
  const menunggu = i.type !== 5 && !!(await satu(env, "SELECT 1 x WHERE EXISTS (SELECT 1 FROM user WHERE id = ?1 AND status = 'cek') OR EXISTS (SELECT 1 FROM meta WHERE k = ?2)", id, `draf:${id}`));
  const buang = menunggu ? [] : daftar.filter((x) => x.t !== baca && x.t !== i.token);
  await simpan(env, kunci, JSON.stringify([...daftar.filter((x) => !buang.includes(x)), { t: i.token, m: '', at: kini }].slice(-5)));
  for (const x of buang) await hapusBalasan(env, x.t);
}
