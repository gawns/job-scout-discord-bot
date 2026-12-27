// Daftar pencarian tiap user: posisi x wilayah x kelompok sumber.
import { q, semua, ambil, simpan, bacaUser, PENCARIAN } from './db.js';
import { GRUP } from './sumber.js';
import { wilayahCari } from './wilayah.js';

export function daftarTugas(u) {
  const hanyaRemote = u.jenis.length === 1 && u.jenis[0] === 'remote';
  const wilayah = [...(hanyaRemote ? [] : wilayahCari(u)), ...(u.jenis.includes('remote') ? [{ kode: 'remote', kota: ['remote Indonesia'] }] : [])];
  // Yang tidak mencari kerja tetap: jenisnya ikut jadi kata pencarian, supaya hasilnya bukan loker full-time.
  const awalan = u.jenis.includes('full-time') || u.jenis.includes('kontrak') ? '' : ['magang', 'part-time', 'freelance'].filter((j) => u.jenis.includes(j)).map((j) => `${j} `).join('');
  const tugas = wilayah.flatMap((w, a) => u.posisi.map((p) => awalan + p).flatMap((p, b) => Object.keys(GRUP).map((g, c) => ({ k: `${p.toLowerCase()}|${w.kode}|${g}`, p, w: JSON.stringify(w.kota), g, u: a * 10 + b * 3 + c }))));
  return JSON.stringify(tugas);
}
export const isiTugas = (env, data) => q(env, "INSERT INTO tugas (kunci, posisi, kota, grup, urut) SELECT value->>'k', value->>'p', value->>'w', value->>'g', value->>'u' FROM json_each(?1) WHERE true ON CONFLICT (kunci) DO UPDATE SET urut = MIN(urut, excluded.urut)", data);
export const isiCariTugas = (env, id, data) => q(env, "INSERT OR IGNORE INTO cari_tugas (cari_id, tugas_id) SELECT ?1, id FROM tugas WHERE kunci IN (SELECT value->>'k' FROM json_each(?2))", id, data);

// Kalau kelompok sumber bertambah setelah deploy, user yang sudah aktif ikut dapat pencarian barunya.
export async function segarkanTugas(env) {
  const tanda = Object.keys(GRUP).join();
  if (await ambil(env, 'grup') === tanda) return;
  for (const u of (await semua(env, `${PENCARIAN} WHERE c.lat IS NOT NULL`)).map(bacaUser)) { const data = daftarTugas(u); await env.DB.batch([isiTugas(env, data), isiCariTugas(env, u.cari_id, data)]); }
  await simpan(env, 'grup', tanda);
}
