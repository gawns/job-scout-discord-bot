// Pencarian lewat Keenable, dengan pembatas kuota harian dan jeda antar request.
import { ambil, tambah } from './db.js';
import { mintaAI, EKSTRAK } from './ai.js';
import { tanggalKe } from './saring.js';
const tunggu = (ms) => new Promise((ok) => setTimeout(ok, ms));

export const GRUP = {
  portal: ['id.jobstreet.com', 'glints.com', 'linkedin.com', 'id.indeed.com', 'kalibrr.com'],
  lokal: ['loker.id', 'kitalulus.com', 'dealls.com', 'karirhub.kemnaker.go.id', 'id.jooble.org'],
  tambahan: ['lokerjogja.id', 'id.jora.com', 'karir.com', 'topkarir.com', 'glassdoor.com'],
  medsos: ['x.com', 'threads.com', 'instagram.com', 'facebook.com'],
  web: [],
};

const kunciHari = (t) => `kuota:${new Date(t).toISOString().slice(0, 10)}`;
// Pemakaian disebar sepanjang hari. User baru (utama) boleh memakai sampai batas harian penuh.
export async function sisaKuota(env, kini = Date.now(), utama = false) {
  const maks = Number(env.MAX_KEENABLE) || 3000, pakai = Number(await ambil(env, kunciHari(kini))) || 0;
  return (utama ? maks : Math.min(maks, maks * ((kini % 86400_000) / 86400_000) + 200)) - pakai;
}

let akhir = 0;
async function keenable(env, jalur, body, biaya = 1) {
  const kirim = async () => {
    const sela = Number(env.JEDA_KEENABLE_MS ?? 300) - (Date.now() - akhir); if (sela > 0) await tunggu(sela); // maksimal sekitar 3 per detik
    akhir = Date.now();
    return fetch(`https://api.keenable.ai/v1/${jalur}`, { method: 'POST', signal: AbortSignal.timeout(25_000), headers: { 'content-type': 'application/json', 'X-API-Key': env.KEENABLE_API_KEY }, body: JSON.stringify(body) });
  };
  let r = await kirim();
  if (r.status === 429) { await r.body?.cancel(); await tunggu(Math.min(10, Number(r.headers.get('retry-after')) || 2) * 1000); r = await kirim(); }
  await tambah(env, kunciHari(Date.now()), biaya);
  if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error(`Keenable ${jalur} HTTP ${r.status}`), { status: r.status }); }
  const j = await r.json();
  return Array.isArray(j?.results) ? j.results : [];
}

const DAFTAR = /\/(find-jobs|job-location|explore|jobs?-in|search|lowongan-kerja-|l-[a-z-]+-lowongan|loker\/tipe|lokasi|tag|category|kategori)|-jobs(\/|$|\?)|[?&](q|keyword|page)=/i;
export const halamanDaftar = (url) => DAFTAR.test(url);

export function kueri(t) {
  const kota = JSON.parse(t.kota), situs = GRUP[t.grup];
  return `lowongan ${t.posisi} ${kota.length > 1 ? `(${kota.map((k) => `"${k}"`).join(' OR ')})` : kota[0]}${situs.length ? ` (${situs.map((s) => `site:${s}`).join(' OR ')})` : ''}`;
}

export async function cari(env, t) {
  const hasil = await keenable(env, 'search', { query: kueri(t), max_results: 10, snippet_max_length: 3000, acquired_after: '14d', disable_cards: true,
    objective: `Lowongan kerja ${t.posisi} yang masih buka di Indonesia, wilayah ${JSON.parse(t.kota).join(', ')}. Utamakan halaman lowongan asli yang memuat nama perusahaan, gaji, dan tanggal posting.` });
  return hasil.filter((h) => /^https?:\/\//.test(h?.url || '')).map((h) => ({ url: h.url.split('#')[0], judul: String(h.title || ''), teks: String(h.snippet || ''), tanggal: h.published_at || null, diambil: h.acquired_at || null, daftar: halamanDaftar(h.url) }));
}

// Halaman daftar atau cuplikan pendek dibuka penuh supaya lokernya kelihatan satu per satu.
export async function lengkapi(env, hal) {
  const perlu = hal.filter((h) => h.daftar || h.teks.length < 500).slice(0, 8);
  if (!perlu.length) return hal;
  const isi = await keenable(env, 'fetch', { urls: perlu.map((h) => h.url), content: { max_chars: 9000 } }, perlu.length).catch(() => []);
  for (const [i, x] of isi.entries()) {
    const h = perlu.find((p) => p.url === x?.url) || perlu[i];
    if (!h || typeof x?.content !== 'string') continue;
    if (x.content.length > 300) { h.penuh = true; h.diambil = x.acquired_at || h.diambil; }
    if (x.content.length > h.teks.length) h.teks = x.content;
  }
  return hal;
}

// Mencari bukti bahwa perusahaannya nyata. Hasilnya diringkas, karena disimpan 60 hari.
export async function cariPerusahaan(env, nama, kota) {
  const hasil = await keenable(env, 'search', { query: `${nama} ${kota && kota !== 'Remote' ? kota : ''} alamat`.replace(/\s+/g, ' '), max_results: 5, snippet_max_length: 300, disable_cards: true,
    objective: `Situs resmi, alamat, atau profil perusahaan ${nama}, dan laporan penipuan lowongan kerja atas nama perusahaan itu kalau ada.` });
  return hasil.filter((h) => /^https?:\/\//.test(h?.url || '')).slice(0, 4).map((h) => ({ u: h.url.slice(0, 200), j: String(h.title || '').replace(/\s+/g, ' ').slice(0, 100), s: String(h.snippet || '').replace(/\s+/g, ' ').slice(0, 300) }));
}
export async function bukaBanyak(env, urls) {
  const isi = await keenable(env, 'fetch', { urls, content: { max_chars: 3000 } }, urls.length);
  return new Map(isi.map((x, i) => [urls.includes(x?.url) ? x.url : urls[i], typeof x?.content === 'string' ? x.content.trim() : '']));
}

export async function bukaHalaman(env, url) {
  const [x] = await keenable(env, 'fetch', { urls: [url], content: { max_chars: 9000 } });
  return typeof x?.content === 'string' ? x.content.trim() : '';
}

export async function ekstrak(env, hal) {
  const j = await mintaAI(env, EKSTRAK, hal.map((h, i) => `Halaman ${i}: ${h.url}\nJudul: ${h.judul}${tanggalKe(h.diambil) ? `\nHalaman ini diambil tanggal: ${new Date(tanggalKe(h.diambil) + 7 * 3600_000).toISOString().slice(0, 10)}` : ''}\n===\n${h.teks.slice(0, h.daftar ? 9000 : 3000)}\n===`).join('\n\n'), { maks: 12000 });
  return (Array.isArray(j.loker) ? j.loker : []).filter((x) => hal[x?.i]);
}
