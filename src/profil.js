// Membaca CV (PDF/gambar) dan link portofolio, lalu meminta user memastikan hasilnya.
import { jalan, satu, user, enkripsi, catat } from './db.js';
import { mintaAI, PROFIL } from './ai.js';
import { samarkan, HARI } from './saring.js';
import { cariKecamatan } from './wilayah.js';
import { tungguJawaban, daftarCari, pesanBanding } from './draf.js';
import { ubahBalasan, baris, tombol, pilihan } from './discord.js';
const tunggu = (ms) => new Promise((ok) => setTimeout(ok, ms));
const salah = (pesan) => Object.assign(new Error('profil'), { pesan });

export const KOMPRES = 'Coba kompres dulu di <https://www.ilovepdf.com/compress_pdf> atau <https://smallpdf.com/compress-pdf>, terus kirim lagi ya.';
export const ulang = () => [baris(tombol('ubah', 'Isi lagi', 1))];

async function bacaPdf(env, url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw salah('CV-nya gagal kuambil dari Discord. Kirim ulang ya.');
  const j = await env.AI.toMarkdown({ name: 'cv.pdf', blob: new Blob([await r.arrayBuffer()], { type: 'application/pdf' }) });
  const h = Array.isArray(j) ? j[0] : j, teks = String(h?.data || '');
  if ((teks.match(/^#+ Page \d+/gm) || []).length > 5) throw salah('CV-nya lebih dari 5 halaman. Pilih halaman yang paling penting dulu ya.');
  const isi = teks.replace(/^#+ .*$/gm, '').trim();
  if (h?.format === 'error' || isi.length < 80) throw salah('PDF-nya kayak hasil foto, jadi teksnya nggak kebaca. Kirim versi JPG atau PNG ya.');
  return teks.slice(0, 20_000);
}

// Halaman utama ditambah maksimal 4 halaman lain di situs yang sama. Paket gratis: 1 permintaan per 10 detik.
async function scan(env, url) {
  // Web beranimasi sering tidak pernah "sepi", jadi cukup tunggu halamannya siap lalu beri 4 detik untuk isinya muncul.
  const ambil = async (alamat, ringan = false) => {
    const r = await env.BROWSER.quickAction('snapshot', { url: alamat, viewport: { width: 1200, height: 1600 }, gotoOptions: { waitUntil: 'domcontentloaded', timeout: 45_000 }, waitForTimeout: 4000,
      ...(ringan ? { formats: ['markdown', 'links'] } : { formats: ['screenshot', 'markdown', 'links'], screenshotOptions: { type: 'jpeg', quality: 40 } }) });
    if (r instanceof Response && !r.ok) {
      const sebab = String((await r.json().catch(() => null))?.errors?.[0]?.message || '').replace(/https?:\S+/g, '[link]').slice(0, 100);
      throw Object.assign(new Error(`Browser HTTP ${r.status} ${sebab}`.trim()), { status: r.status });
    }
    const j = r instanceof Response ? await r.json() : r;
    return j?.result || j;
  };
  const asal = new URL(url), hasil = [], gambar = [], sudah = new Set([asal.href]);
  const simpan = (h, u) => { if (h?.markdown) hasil.push(`Halaman ${u}\n${String(h.markdown).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\n{3,}/g, '\n\n').slice(0, hasil.length ? 4000 : 12_000)}`); if (h?.screenshot && gambar.length < 5) gambar.push(String(h.screenshot).startsWith('data:') ? h.screenshot : `data:image/jpeg;base64,${h.screenshot}`); };
  // Gagal dengan screenshot (web berat atau crash): coba sekali lagi, teksnya saja.
  const utama = await ambil(url).catch(async (e) => { if (e.status === 429) throw e; await tunggu(Number(env.JEDA_BROWSER_MS ?? 11_000)); return ambil(url, true); }); simpan(utama, url);
  const lain = [];
  for (const l of Array.isArray(utama?.links) ? utama.links : []) {
    try { const u = new URL(typeof l === 'string' ? l : l.url || l.href, url); u.hash = ''; if (u.hostname === asal.hostname && !sudah.has(u.href) && !/\.(pdf|zip|png|jpe?g|svg|mp4|webp|gif)$/i.test(u.pathname) && !/login|logout|signup/i.test(u.pathname)) { sudah.add(u.href); lain.push(u.href); } } catch {}
  }
  for (const u of lain.slice(0, 4)) { await tunggu(Number(env.JEDA_BROWSER_MS ?? 11_000)); try { simpan(await ambil(u), u); } catch { break; } }
  if (!hasil.length && !gambar.length) throw new Error('Portofolio kosong');
  return { teks: hasil.join('\n\n'), gambar };
}

const UMUR = [1, 3, 7, 14];
export function pesanCek(u, kurang = []) {
  const filter = [['pemula', 'Tanpa pengalaman / fresh graduate', !!u.pemula], ...[2, 3, 5].map((n) => [`gaji${n}`, `Gaji minimal ${n} juta`, u.min_gaji === n * 1e6])];
  return {
    content: `Kamu kelihatannya cocok jadi:\n${u.posisi.map((p, i) => `${i + 1}. **${p}**`).join('\n')}\n\nLokasi: **${u.label}**, dicari sampai 100 km${u.skill.length ? `\nSkill: ${u.skill.slice(0, 8).join(', ')}` : ''}${kurang.length ? `\n\nBiar lebih pas (boleh dilewati):\n${kurang.map((k) => `- ${k}`).join('\n')}` : ''}\n\nUdah pas?`,
    components: [
      baris(pilihan('umur', 'Umur loker', UMUR.map((n) => ({ label: `Loker ${n} hari terakhir`, value: String(n), default: u.umur === n })))),
      baris(pilihan('filter', 'Filter tambahan (boleh kosong)', filter.map(([value, label, d]) => ({ label, value, default: d })), { min_values: 0, max_values: 2 })),
      baris(tombol('pas', 'Pas, cari', 3), tombol('ubah', 'Ubah')),
    ],
  };
}

export async function prosesProfil(env) {
  const kini = Date.now();
  await jalan(env, 'DELETE FROM baca WHERE at < ?1', kini - 14 * 60_000); // token balasan Discord hanya berlaku 15 menit
  const b = await satu(env, 'SELECT * FROM baca ORDER BY at LIMIT 1');
  if (!b) return false;
  const d = JSON.parse(b.data);
  try {
    const lama = await user(env, b.user_id); if (!lama) throw salah('Datamu sudah dihapus. Mulai lagi dari panel ya.');
    let cv = '', gambar = [], situs = '', catatan = '';
    if (d.cv) { if (d.cv.tipe === 'application/pdf') cv = await bacaPdf(env, d.cv.url); else gambar.push(d.cv.url); }
    if (d.link) {
      if (kini - lama.scan_at < HARI) catatan = 'Link portofolio cuma bisa kubuka sekali sehari, jadi kali ini kulewati.';
      else {
        await jalan(env, 'UPDATE user SET scan_at = ?2 WHERE id = ?1', b.user_id, kini);
        await scan(env, d.link).then((s) => { situs = s.teks; gambar = gambar.concat(s.gambar); }, async (e) => { await catat(env, 'scan', e); await jalan(env, 'UPDATE user SET scan_at = 0 WHERE id = ?1', b.user_id); catatan = 'Link portofoliomu gagal kubuka, jadi kali ini kulewati. Boleh dicoba lagi lewat **Ubah**.'; });
      }
    }
    const isi = `Posisi yang dicari: ${d.posisi || '(tidak ditulis)'}\nTempat user: ${d.lokasi}\nJenis kerja: ${d.jenis.join(', ')}\n${!cv && !d.cv && lama.skill.length ? `Profil sebelumnya: ${lama.skill.join(', ')}. ${lama.pengalaman}\n` : ''}
=== CV
${samarkan(cv) || (d.cv ? '(lihat gambar pertama)' : '(tidak ada)')}
=== PORTOFOLIO
${samarkan(situs) || '(tidak ada)'}
===`;
    let j;
    try { j = await mintaAI(env, PROFIL, isi, { gambar }); }
    catch (e) { // Model menolak gambar: coba lagi dengan teks saja kalau teksnya ada.
      if (!gambar.length || !(e.status >= 400 && e.status < 500 && e.status !== 429)) throw e;
      if (!cv && !situs && !d.posisi) throw salah('Gambarnya belum bisa kubaca. Kirim versi PDF, atau tulis posisi yang kamu cari ya.');
      j = await mintaAI(env, PROFIL, isi);
    }
    const daftar = (v, n, p) => [...new Set((Array.isArray(v) ? v : []).map((x) => samarkan(String(x)).replace(/\s+/g, ' ').trim().slice(0, p)).filter(Boolean))].slice(0, n);
    const posisi = daftar(j.posisi, 3, 50), titik = cariKecamatan(j.kecamatan, j.kabupaten) || cariKecamatan('', d.lokasi);
    if (!posisi.length) throw salah('Aku belum bisa nebak kerjaan yang cocok. Tulis posisi yang kamu cari ya.');
    if (!titik) throw salah(`Aku belum nemu lokasi "${d.lokasi.replace(/[`*_@<>]/g, '')}". Tulis tempat terkenal plus kabupatennya, misalnya "RSA UGM, Sleman".`);
    const teksCv = cv || (d.cv ? '' : null); // null = tidak kirim CV baru, yang lama dipertahankan
    const enc = teksCv ? await enkripsi(env, teksCv, b.user_id) : null;
    await jalan(env, `UPDATE user SET status = CASE WHEN status IN ('aktif', 'jeda') THEN status ELSE 'cek' END, posisi = ?2, skill = ?3, pengalaman = ?4, minta = ?5, lokasi = ?6, label = ?7, kode = ?8, lat = ?9, lon = ?10, jenis = ?11, cv = CASE WHEN ?12 = 1 THEN ?13 ELSE cv END WHERE id = ?1`,
      b.user_id, JSON.stringify(posisi), JSON.stringify(daftar(j.skill, 12, 40)), samarkan(j.pengalaman).slice(0, 200), d.posisi, d.lokasi, titik.label, titik.kode, titik.lat, titik.lon, JSON.stringify(d.jenis), teksCv === null ? 0 : 1, enc);
    const u = await user(env, b.user_id);
    if (!u) return true; // user menghapus datanya saat CV sedang dibaca
    // Tabel user cuma menyimpan isian terakhir, jadi pencarian yang sedang jalan tidak berubah.
    const jalanSekarang = await daftarCari(env, u.id), kurang = daftar(j.kurang, 2, 120); let pesan;
    if (jalanSekarang.length) pesan = pesanBanding(u, jalanSekarang, { kurang, catatan });
    else { const { content, components } = pesanCek(u, kurang); pesan = { content: catatan ? `${catatan}\n\n${content}` : content, components }; }
    await tungguJawaban(env, u.id, { kurang, catatan }); await ubahBalasan(env, b.token, pesan);
    await jalan(env, 'DELETE FROM baca WHERE user_id = ?1 AND at = ?2', b.user_id, b.at);
  } catch (e) {
    if (!e.pesan) await catat(env, 'profil', e);
    if (!e.pesan && b.coba < 2) { await jalan(env, 'UPDATE baca SET coba = coba + 1 WHERE user_id = ?1 AND at = ?2', b.user_id, b.at); return true; }
    await jalan(env, 'DELETE FROM baca WHERE user_id = ?1 AND at = ?2', b.user_id, b.at);
    await ubahBalasan(env, b.token, { content: e.pesan || 'Maaf, lagi ada gangguan waktu baca datamu. Coba lagi sebentar ya.', components: ulang() }).catch((x) => catat(env, 'balasan', x));
  }
  return true;
}
