// Yang jalan tiap menit.
import { semua, satu, jalan, ambil, simpan, catat, bacaUser, q, hapusUser, KOLOM, DARI, PENCARIAN } from './db.js';
import { cari, lengkapi, ekstrak, sisaKuota } from './sumber.js';
import { rapikanLoker, lolos, pisahKembar, HARI } from './saring.js';
import { nilai } from './ai.js';
import { rest, kirim, bersih, pesanSatu, pesanBanyak, PER_PESAN } from './discord.js';
import { pasangPanel } from './panel.js';
import { prosesProfil } from './profil.js';
import { telitiAkun, bacaAkun } from './akun.js';
import { langkahUlang } from './ulang.js';
import { langkahTanggal } from './tanggal.js';
import { langkahRekap } from './rekap.js';
import { segarkanTugas } from './tugas.js';
import { langkahPeriksa, langkahUjianScam, bacaKontak, sidikKontak } from './lampu.js';
import { hentikanCari } from './draf.js';
import { langkahUtas, langkahPisah, bacaUtas } from './utas.js';
import { soalUjian } from './kamus.js';

const MENIT = 60_000;

export async function langkahCari(env) {
  const kini = Date.now();
  // Satu per satu: pencarian yang dibuat duluan diselesaikan dulu, baru yang berikutnya.
  const baru = await semua(env, "SELECT t.* FROM tugas t WHERE t.terakhir = 0 AND EXISTS (SELECT 1 FROM cari_tugas ut JOIN cari c ON c.id = ut.cari_id JOIN user u ON u.id = c.user_id WHERE ut.tugas_id = t.id AND u.status = 'aktif') ORDER BY (SELECT MIN(cari_id) FROM cari_tugas x WHERE x.tugas_id = t.id), t.urut LIMIT 4");
  const tugas = baru.length ? baru : await semua(env, "SELECT t.* FROM tugas t WHERE t.terakhir < ?1 AND EXISTS (SELECT 1 FROM cari_tugas ut JOIN cari c ON c.id = ut.cari_id JOIN user u ON u.id = c.user_id WHERE ut.tugas_id = t.id AND u.status = 'aktif') ORDER BY t.terakhir LIMIT 1", kini - 20 * MENIT);
  if (!tugas.length || await sisaKuota(env, kini, !!baru.length) < tugas.length + 4) return 0;
  const hal = new Map(), beres = [];
  for (const t of tugas) {
    try { for (const h of await cari(env, t)) if (!hal.has(h.url)) hal.set(h.url, h); beres.push(t.id); }
    catch (e) { await catat(env, 'cari', e); if ([401, 402, 403].includes(e.status)) return 0; if (e.status === 400) beres.push(t.id); }
  }
  if (beres.length) await jalan(env, 'UPDATE tugas SET terakhir = ?1 WHERE id IN (SELECT value FROM json_each(?2))', kini, JSON.stringify(beres));
  if (!hal.size) return 0;
  // Halaman loker cukup dibaca sekali. Halaman daftar dibaca lagi setelah 6 jam karena isinya berubah.
  const sudah = new Set((await semua(env, 'SELECT url FROM halaman WHERE url IN (SELECT value FROM json_each(?1)) AND (daftar = 0 OR at > ?2)', JSON.stringify([...hal.keys()]), kini - 6 * 3600_000)).map((x) => x.url));
  const bahaya = Object.entries(await bacaAkun(env)).filter(([, a]) => a.status === 'bahaya').map(([u]) => u.replace(/\/$/, ''));
  const segar = [...hal.values()].filter((h) => !sudah.has(h.url) && !bahaya.some((u) => h.url.startsWith(u))).slice(0, 12);
  if (!segar.length) return 0;
  await lengkapi(env, segar);
  // Halaman daftar yang belum terbuka penuh cuma berisi judul tanpa perusahaan dan tanggal, jadi ditunda ke putaran berikutnya.
  const siap = segar.filter((h) => !h.daftar || h.penuh);
  return siap.length ? simpanLoker(env, siap, kini) : 0;
}

// AI mengambil loker dari halaman, lalu disimpan.
async function simpanLoker(env, segar, kini) {
  const bagian = []; for (let i = 0; i < segar.length; i += 4) bagian.push(segar.slice(i, i + 4));
  const jawab = await Promise.allSettled(bagian.map((b) => ekstrak(env, b)));
  const dibaca = [], loker = new Map();
  for (const [n, r] of jawab.entries()) {
    if (r.status === 'rejected') { await catat(env, 'ekstrak', r.reason); continue; } // halamannya dicoba lagi lain kali
    dibaca.push(...bagian[n].map((h) => ({ u: h.url, d: h.daftar ? 1 : 0 })));
    for (const x of r.value) {
      const h = bagian[n][x.i], l = rapikanLoker(x, h, kini); if (!l) continue;
      // Halaman daftar memuat banyak loker, jadi kontaknya tidak bisa dipastikan milik siapa.
      if (!h.daftar) { l.teks = String(h.teks || '').slice(0, 2500); l.kontak = await sidikKontak(env, bacaKontak(h.teks)); }
      loker.set(l.sidik, l);
    }
  }
  const isi = JSON.stringify([...loker.values()].map((l) => ({ ...l, jenis: JSON.stringify(l.jenis), tanda: JSON.stringify(l.tanda), ...(l.kontak ? { kontak: JSON.stringify(l.kontak) } : {}) })));
  await env.DB.batch([
    q(env, "INSERT INTO halaman (url, daftar, at) SELECT value->>'u', value->>'d', ?2 FROM json_each(?1) WHERE true ON CONFLICT (url) DO UPDATE SET at = ?2", JSON.stringify(dibaca), kini),
    q(env, `INSERT INTO loker (sidik, judul, perusahaan, gaji, gaji_max, jenis, kota, kode_kab, lat, lon, alamat, remote, tanggal, link, sumber, syarat, tahun, at)
      SELECT value->>'sidik', value->>'judul', value->>'perusahaan', value->>'gaji', value->>'gaji_max', value->>'jenis', value->>'kota', value->>'kode_kab', value->>'lat', value->>'lon', value->>'alamat', value->>'remote', value->>'tanggal', value->>'link', value->>'sumber', value->>'syarat', value->>'tahun', ?2 FROM json_each(?1) WHERE true ON CONFLICT (sidik) DO NOTHING`, isi, kini),
    // Loker yang sama diposting lagi lebih dari 45 hari kemudian: dicek ulang, bisa jadi lowongannya fiktif.
    q(env, `INSERT INTO cek (loker_id, tanda, kontak, teks, pertama, at) SELECT l.id, value->>'tanda', COALESCE(value->>'kontak', '[]'), COALESCE(value->>'teks', ''), l.tanggal, ?2 FROM json_each(?1) JOIN loker l ON l.sidik = value->>'sidik' WHERE true
      ON CONFLICT (loker_id) DO UPDATE SET pertama = COALESCE(pertama, excluded.pertama)`, isi, kini),
    q(env, `UPDATE cek SET ulang = ?2, lampu = NULL WHERE ulang IS NULL AND loker_id IN (SELECT l.id FROM json_each(?1) JOIN loker l ON l.sidik = value->>'sidik' WHERE value->>'tanggal' > l.tanggal + ?3)`, isi, kini, 45 * HARI),
  ]);
  return loker.size;
}

// AI meneliti satu akun loker. Kalau aktif dan tidak ada tanda penipuan, lokernya ikut diambil.
export async function langkahAkun(env) {
  const kini = Date.now();
  // User yang kiriman pertamanya belum selesai didahulukan.
  const users = await semua(env, `${PENCARIAN} WHERE u.status = 'aktif'`);
  if (!users.length || users.some((u) => !u.batch_selesai) || await sisaKuota(env, kini) < 2) return;
  const a = await telitiAkun(env, new Set(users.map((u) => u.kode.slice(0, 2))), kini);
  if (!a?.hal.length) return;
  const n = await simpanLoker(env, a.hal, kini), catatan = await bacaAkun(env);
  catatan[a.url].loker = n; await simpan(env, 'akun', JSON.stringify(catatan));
}

export async function langkahNilai(env) {
  const kini = Date.now();
  const users = (await semua(env, `${PENCARIAN} WHERE u.status = 'aktif' AND c.nilai_sampai < (SELECT COALESCE(MAX(id), 0) FROM loker) ORDER BY c.batch_selesai, c.nilai_sampai LIMIT 3`)).map(bacaUser);
  await Promise.all(users.map(async (u) => {
    try {
      const baru = await semua(env, "SELECT * FROM loker l WHERE id > ?2 AND NOT EXISTS (SELECT 1 FROM kiriman k WHERE k.user_id = ?1 AND k.loker_id = l.id AND (k.status != 'bukan' OR k.cari_id = ?3)) ORDER BY id LIMIT 60", u.id, u.nilai_sampai, u.cari_id);
      const calon = []; let sampai = null;
      for (const l of baru) {
        const r = lolos(u, { ...l, jenis: JSON.parse(l.jenis) }, kini);
        if (r.ok) { if (calon.length === 20) break; calon.push({ ...l, jarak: r.jarak }); }
        sampai = l.id;
      }
      sampai ??= (await satu(env, 'SELECT COALESCE(MAX(id), 0) n FROM loker')).n;
      const kerja = [];
      if (calon.length) {
        const koreksi = await semua(env, "SELECT l.judul, k.klik_alasan FROM kiriman k JOIN loker l ON l.id = k.loker_id WHERE k.user_id = ?1 AND k.klik = 'tidak' AND (k.klik_alasan IS NULL OR k.klik_alasan IN ('posisi', 'syarat')) ORDER BY k.at DESC LIMIT 6", u.id);
        const n = await nilai(env, u, calon, koreksi);
        kerja.push(q(env, "INSERT INTO kiriman (user_id, loker_id, nilai, alasan, jarak, status, at, cari_id) SELECT c.user_id, value->>'l', value->>'n', value->>'a', value->>'j', CASE WHEN value->>'n' = 'bukan' THEN 'bukan' ELSE 'antre' END, ?3, c.id FROM json_each(?2), cari c WHERE c.id = ?1 ON CONFLICT (user_id, loker_id) DO UPDATE SET nilai = excluded.nilai, alasan = excluded.alasan, jarak = excluded.jarak, status = 'antre', at = excluded.at, cari_id = excluded.cari_id WHERE kiriman.status = 'bukan' AND kiriman.klik IS NULL AND excluded.status = 'antre'",
          u.cari_id, JSON.stringify(calon.map((l, i) => ({ l: l.id, n: n[i].n, a: n[i].a, j: l.jarak }))), kini)); // tidak cocok untuk satu pencarian masih bisa cocok untuk pencarian lain
      }
      kerja.push(q(env, 'UPDATE cari SET nilai_sampai = ?2 WHERE id = ?1', u.cari_id, sampai));
      await env.DB.batch(kerja);
    } catch (e) { await catat(env, 'nilai', e); }
  }));
}

// Loker baru dikirim setelah dicek scam. Kalau 30 menit belum juga, dikirim ke kuning.
const AMBIL = `SELECT ${KOLOM} ${DARI}
  WHERE k.user_id = ?1 AND k.cari_id = ?5 AND k.status = 'antre' AND (l.tanggal IS NULL OR l.tanggal >= ?2)
  AND (c.lampu IS NOT NULL OR k.at <= ?4) AND (l.tanggal IS NOT NULL OR k.at <= ?3 OR EXISTS (SELECT 1 FROM halaman h WHERE h.url = 'tgl:' || l.id)) `; // yang belum ada tanggalnya ditahan sebentar, menunggu langkahTanggal
const PEMBUKA = { hijau: (n) => `${n} loker baru:`, kuning: (n) => `${n} loker yang perlu kamu cek dulu:`, merah: (n) => `${n} loker yang kelihatan scam, jangan dilamar dulu:` };
export async function langkahKirim(env) {
  const kini = Date.now();
  const users = (await semua(env, `${PENCARIAN} WHERE u.status = 'aktif' AND (c.batch_selesai = 0 OR EXISTS (SELECT 1 FROM kiriman k WHERE k.status = 'antre' AND k.cari_id = c.id AND k.user_id = u.id)) ORDER BY c.batch_selesai, random() LIMIT 8`)).map(bacaUser);
  const tahan = Number(env.TAHAN_TANGGAL_MS ?? 10 * MENIT), tahanCek = kini - 30 * MENIT;
  // Setelah tanggalnya ketahuan ternyata terlalu lama: tidak dikirim.
  await jalan(env, "UPDATE kiriman SET status = 'lama' WHERE status = 'antre' AND EXISTS (SELECT 1 FROM loker l, cari u WHERE l.id = kiriman.loker_id AND u.id = kiriman.cari_id AND l.tanggal < ?1 - u.umur * ?2)", kini, HARI);
  let jatah = 12; // pesan per menit untuk semua user, supaya tidak melewati batas request keluar
  for (const u of users) {
    if (jatah < 8) break;
    const utas = await bacaUtas(env, u.cari_id); if (!utas.hijau || !utas.kuning || !utas.merah) continue; // thread-nya disiapkan langkahUtas dulu
    let sekarang = 'hijau';
    const tandai = (isi, lampu) => jalan(env, "UPDATE kiriman SET status = 'kirim', at = ?2, lampu = ?4 WHERE user_id = ?1 AND loker_id IN (SELECT value FROM json_each(?3))", u.id, kini, JSON.stringify(isi.map((l) => l.loker_id)), lampu);
    // Dibagi per lampu, lalu dikirim ke thread-nya masing-masing.
    const sebar = async (isi, pembukaHijau) => {
      for (const lampu of ['hijau', 'kuning', 'merah']) {
        // User bisa menghentikan pencarian di tengah pengiriman.
        if (!await satu(env, "SELECT 1 x FROM cari c JOIN user u ON u.id = c.user_id WHERE c.id = ?1 AND u.status = 'aktif'", u.cari_id)) return;
        const milik = isi.filter((l) => (l.lampu || 'kuning') === lampu).map((l) => ({ ...l, lampu, untuk: null })); sekarang = lampu;
        if (milik.length === 1 && !pembukaHijau) { jatah--; await kirim(env, utas[lampu], pesanSatu(milik[0])); await tandai(milik, lampu); continue; }
        for (let i = 0; i < milik.length; i += PER_PESAN) {
          const b = milik.slice(i, i + PER_PESAN); jatah--;
          await kirim(env, utas[lampu], pesanBanyak(b, i ? '' : (lampu === 'hijau' && pembukaHijau ? pembukaHijau : PEMBUKA[lampu])(milik.length))); await tandai(b, lampu);
        }
      }
      sekarang = 'hijau';
    };
    // Loker yang sama (juga dari situs lain) tidak dikirim dua kali.
    const tanpaKembar = async (isi) => {
      if (!isi.length) return isi;
      const r = pisahKembar(isi, await semua(env, "SELECT l.judul, l.perusahaan, l.kode_kab, l.kota, l.remote FROM kiriman k JOIN loker l ON l.id = k.loker_id WHERE k.user_id = ?1 AND k.status = 'kirim' ORDER BY k.at DESC LIMIT 1000", u.id));
      if (r.kembar.length) await jalan(env, "UPDATE kiriman SET status = 'kembar' WHERE user_id = ?1 AND loker_id IN (SELECT value FROM json_each(?2))", u.id, JSON.stringify(r.kembar.map((l) => l.loker_id)));
      return r.baru;
    };
    try {
      if (!u.batch_selesai) {
        const s = await satu(env, 'SELECT (SELECT COUNT(*) FROM cari_tugas ut JOIN tugas t ON t.id = ut.tugas_id WHERE ut.cari_id = ?1 AND t.terakhir = 0) sisa, (SELECT MIN(t.terakhir) FROM cari_tugas ut JOIN tugas t ON t.id = ut.tugas_id WHERE ut.cari_id = ?1 AND t.terakhir >= ?2) mulai, (SELECT COALESCE(MAX(id), 0) FROM loker) akhir, (SELECT COUNT(*) FROM kiriman k LEFT JOIN cek c ON c.loker_id = k.loker_id WHERE k.cari_id = ?1 AND k.status = \'antre\' AND c.lampu IS NULL) belum', u.cari_id, u.aktif_at);
        const lama = s.mulai ? kini - s.mulai : s.sisa ? 0 : kini - u.aktif_at; // dihitung sejak gilirannya dimulai, bukan sejak dibuat
        if ((s.sisa || s.belum || u.nilai_sampai < s.akhir) && lama < 20 * MENIT) {
          // Pencarian awal masih jalan: yang sudah dicek dikirim bertahap, yang paling cocok duluan. Tidak menunggu semuanya selesai.
          await sebar((await tanpaKembar(await semua(env, `${AMBIL} AND l.tanggal IS NOT NULL AND c.lampu IS NOT NULL ORDER BY k.nilai = 'cocok' DESC, COALESCE(k.jarak, 999), l.tanggal DESC LIMIT 40`, u.id, kini - u.umur * HARI, kini - tahan, tahanCek, u.cari_id))).slice(0, 10));
          continue;
        }
        const isi = (await tanpaKembar(await semua(env, `${AMBIL} AND l.tanggal IS NOT NULL ORDER BY k.nilai = 'cocok' DESC, COALESCE(k.jarak, 999), l.tanggal DESC LIMIT 120`, u.id, kini - u.umur * HARI, kini - tahan, tahanCek, u.cari_id))).slice(0, 40);
        await sebar(isi, (n) => `Ini ${n} loker yang paling pas buat **${bersih(u.posisi.join(', '))}** sejauh ini:`);
        if (isi.length < 40) {
          const ada = isi.length || (await satu(env, "SELECT COUNT(*) n FROM kiriman WHERE cari_id = ?1 AND status = 'kirim'", u.cari_id)).n;
          if (!ada) { jatah--; await kirim(env, utas.hijau, { content: `Belum ada loker yang pas buat **${bersih(u.posisi.join(', '))}** sekarang. Aku tetap nyari, begitu ada langsung kukirim.` }); }
          await jalan(env, 'UPDATE cari SET batch_selesai = 1 WHERE id = ?1', u.cari_id);
        }
        continue;
      }
      const isi = (await tanpaKembar(await semua(env, `${AMBIL} ORDER BY k.nilai = 'cocok' DESC, l.tanggal DESC LIMIT 40`, u.id, kini - u.umur * HARI, kini - tahan, tahanCek, u.cari_id))).slice(0, 10);
      await sebar(isi);
    } catch (e) {
      await catat(env, 'kirim', e);
      if (e.status !== 404) continue;
      if (sekarang !== 'hijau') await jalan(env, 'DELETE FROM utas_cari WHERE cari_id = ?1 AND lampu = ?2', u.cari_id, sekarang); // dibuatkan lagi oleh langkahUtas
      else await hentikanCari(env, u.id, u.cari_id); // user menghapus thread hijaunya: pencarian itu saja yang berhenti
    }
  }
}

// Ujian kecocokan memakai penilaian yang sama dengan loker sungguhan. Satu bidang per menit.
export async function langkahUjian(env) {
  const VERSI = 1; let s = JSON.parse(await ambil(env, 'ujian') || '{}');
  if (s.versi !== VERSI) s = { versi: VERSI, ke: 0, benar: 0, total: 0, salah: [] };
  const b = soalUjian[s.ke]; if (!b) return;
  try {
    const n = await nilai(env, { posisi: [b.nama], skill: [], pengalaman: '' }, b.soal);
    b.soal.forEach((x, i) => { s.total++; if (n[i].n === x.benar) s.benar++; else s.salah.push(`${b.nama}: ${x.judul} = ${n[i].n}, harusnya ${x.benar}`); });
    s.ke++; s.nilai = s.ke === soalUjian.length ? Math.round(s.benar / s.total * 100) : null;
    await simpan(env, 'ujian', JSON.stringify(s));
  } catch (e) { await catat(env, 'ujian', e); }
}

export async function harian(env) {
  const kini = Date.now(), hari = new Date(kini).toISOString().slice(0, 10);
  if (await ambil(env, 'harian') === hari) return;
  await simpan(env, 'harian', hari);
  const selesai = Date.parse(env.BETA_SELESAI || '');
  await env.DB.batch([
    q(env, 'DELETE FROM log WHERE at < ?1', kini - 30 * HARI), q(env, 'DELETE FROM halaman WHERE at < ?1', kini - 30 * HARI),
    q(env, "DELETE FROM kiriman WHERE status IN ('antre', 'bukan', 'kembar', 'lama') AND at < ?1", kini - 30 * HARI),
    q(env, 'DELETE FROM loker WHERE at < ?1 AND id NOT IN (SELECT loker_id FROM kiriman)', kini - 30 * HARI),
    q(env, "DELETE FROM meta WHERE k LIKE 'balas:%' OR k LIKE 'draf:%' AND v->>'at' < ?1", kini - HARI),
    q(env, 'DELETE FROM cek WHERE loker_id NOT IN (SELECT id FROM loker)'), q(env, 'DELETE FROM perusahaan WHERE at < ?1', kini - 60 * HARI),
    q(env, "DELETE FROM meta WHERE k LIKE 'kuota:%' AND k < ?1", `kuota:${new Date(kini - 40 * HARI).toISOString().slice(0, 10)}`),
    ...(Number.isFinite(selesai) && kini > selesai + 30 * HARI ? [q(env, 'UPDATE user SET cv = NULL')] : []),
  ]);
  for (const u of await semua(env, 'SELECT id FROM user WHERE keluar_at < ?1', kini - 30 * HARI)) await hapusUser(env, u.id);
  // User yang keluar dari server dijeda, datanya dihapus 30 hari kemudian.
  for (const u of await semua(env, 'SELECT id FROM user WHERE keluar_at IS NULL ORDER BY random() LIMIT 10')) {
    try { await rest(env, 'GET', `/guilds/${env.GUILD_ID}/members/${u.id}`); }
    catch (e) { if (e.status === 404) await jalan(env, "UPDATE user SET keluar_at = ?2, status = CASE WHEN status = 'aktif' THEN 'jeda' ELSE status END WHERE id = ?1", u.id, kini); }
  }
}

export async function putaran(env) {
  const kini = Date.now();
  // Satu putaran bisa lebih dari semenit. Kunci ini mencegah dua putaran jalan bersamaan.
  await jalan(env, "INSERT INTO meta (k, v) VALUES ('kunci', '0') ON CONFLICT DO NOTHING");
  if (!(await jalan(env, "UPDATE meta SET v = ?1 WHERE k = 'kunci' AND CAST(v AS INTEGER) < ?2", String(kini), kini - 6 * MENIT)).meta.changes) return 'sibuk';
  const langkah = async (nama, f) => { try { return await f(env); } catch (e) { await catat(env, nama, e); } };
  try {
    await langkah('panel', pasangPanel);
    if (await langkah('ulang', langkahUlang)) { await simpan(env, 'putaran', Date.now()); return 'selesai'; }
    const membaca = await langkah('profil', prosesProfil);
    const menyiapkan = await langkah('utas', langkahUtas) || await langkah('pisah', langkahPisah); // banyak request sekaligus, jadi pencarian menunggu semenit
    await langkah('kirim', langkahKirim);
    if (!membaca && !menyiapkan) { await langkah('tugas', segarkanTugas); await langkah('cari', langkahCari); await langkah('tanggal', langkahTanggal); await langkah('akun', langkahAkun); await langkah('nilai', langkahNilai); await langkah('periksa', langkahPeriksa); await langkah('rekap', langkahRekap); await langkah('ujian', langkahUjian); await langkah('ujian_scam', langkahUjianScam); await langkah('harian', harian); }
    await simpan(env, 'putaran', Date.now());
  } finally { await jalan(env, "UPDATE meta SET v = '0' WHERE k = 'kunci' AND v = ?1", String(kini)); }
  return 'selesai';
}
