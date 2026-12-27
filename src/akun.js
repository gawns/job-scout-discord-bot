// Akun dan halaman loker yang diteliti AI: masih aktif atau tidak, dan ada tanda penipuan atau tidak.
import { ambil, simpan, catat, semua } from './db.js';
import { bukaHalaman } from './sumber.js';
import { mintaAI, CEK_AKUN, BACA_POSTER } from './ai.js';
import { berbahaya, HARI, tanggalKe } from './saring.js';

// wilayah = awalan kode provinsi. Akun hanya dicek kalau ada user aktif di provinsi itu. Kosong = seluruh Indonesia.
export const AKUN = [
  { url: 'https://www.lokerjogja.id/profesi/it-programmer/', wilayah: '34' },
  { url: 'https://www.instagram.com/magangjogja.id/', wilayah: '34' },
  { url: 'https://www.instagram.com/jogjaparttime/', wilayah: '34' },
  { url: 'https://www.instagram.com/lokerjogjayk/', wilayah: '34' },
  { url: 'https://www.instagram.com/yogyakartaloker.id/', wilayah: '34' },
  { url: 'https://www.instagram.com/lokerjogja_info/', wilayah: '34' },
  { url: 'https://x.com/lokerjogjax', wilayah: '34' },
  { url: 'https://www.facebook.com/infolokerjogja.official/', wilayah: '34' },
  { url: 'https://www.facebook.com/jogjalowker.co.id/', wilayah: '34' },
  { url: 'https://www.threads.com/@hiresflow', wilayah: '' },
];
const ULANG = { aman: 6 * 3600_000, sepi: 3 * HARI, bahaya: 7 * HARI, terkunci: HARI, gagal: 3600_000 };

// Jalan resmi dibaca tiap jam karena akunnya posting belasan kali sehari dan sekali baca cuma 4 postingan baru.
const jeda = (c) => (c?.jalur === 'resmi' && c.status === 'aman' ? 3600_000 : ULANG[c?.status] || 0);

export const bacaAkun = async (env) => JSON.parse(await ambil(env, 'akun') || '{}');

export function putuskan(j, kini = Date.now()) {
  const tanda = (Array.isArray(j?.tanda) ? j.tanda : []).map((x) => String(x).slice(0, 80)).slice(0, 3), terakhir = tanggalKe(j?.terakhir, kini);
  const minta = berbahaya(`${j?.bio || ''}`);
  if (j?.isi === false) return { status: 'terkunci', alasan: 'bio dan postingan tidak kelihatan' };
  if (tanda.length || minta) return { status: 'bahaya', alasan: tanda.join(', ') || minta, terakhir };
  if (!terakhir) return { status: 'sepi', alasan: 'tanggal postingan tidak kelihatan' };
  return kini - terakhir > 14 * HARI ? { status: 'sepi', alasan: 'postingan terakhir lebih dari 14 hari', terakhir } : { status: 'aman', alasan: '', terakhir };
}

// Dua jalan, hasilnya bisa dibandingkan di /status:
// 1. tanpa akun: halaman publik lewat Keenable, lalu browser Cloudflare untuk X dan Threads.
// 2. resmi: Instagram Business Discovery memakai akun Instagram sendiri (secret IG_TOKEN dan IG_ID). Tidak pernah login pakai password atau cookie.
const GAMBAR = /https:\/\/(?:pbs\.twimg\.com\/media|[a-z0-9.-]+\.cdninstagram\.com|[a-z0-9.-]+\.fbcdn\.net|www\.lokerjogja\.id\/wp-content)\/[^\s)"'<>\]]+/gi;

async function resmi(env, nama) {
  const kolom = `business_discovery.username(${nama}){biography,followers_count,media.limit(8){caption,media_type,media_url,permalink,timestamp}}`;
  const r = await fetch(`https://graph.facebook.com/${env.IG_ID}?fields=${encodeURIComponent(kolom)}`, { headers: { authorization: `Bearer ${env.IG_TOKEN}` }, signal: AbortSignal.timeout(25_000) });
  const j = await r.json().catch(() => null), b = j?.business_discovery;
  if (!r.ok || !b) throw Object.assign(new Error(`Instagram resmi HTTP ${r.status} kode ${j?.error?.code ?? '-'}`), { kode: j?.error?.code });
  const pos = (b.media?.data || []).map((m) => ({ kunci: m.permalink, link: m.permalink, tanggal: m.timestamp, teks: String(m.caption || ''), gambar: m.media_type === 'VIDEO' ? '' : m.media_url || '' })).filter((p) => p.kunci);
  return { jalur: 'resmi', pos, teks: `Bio: ${b.biography || ''}\nPengikut: ${b.followers_count}\n${pos.map((p) => `Postingan ${p.tanggal}: ${p.teks.slice(0, 700)}`).join('\n')}` };
}

async function isiAkun(env, url) {
  const u = new URL(url); let tanpaResmi = false;
  if (u.hostname === 'www.instagram.com' && env.IG_TOKEN && env.IG_ID) {
    // Kode 110: akunnya bukan akun profesional, jadi tidak bisa lewat jalan resmi. Kembali ke jalan tanpa akun.
    try { return await resmi(env, u.pathname.split('/')[1]); } catch (e) { if (e.kode !== 110) throw e; tanpaResmi = true; }
  }
  let teks = '', jalur = 'web', galat = null;
  try { teks = await bukaHalaman(env, url); } catch (e) { galat = e; }
  if (teks.length < 300 && /^(x|www\.threads)\.com$/.test(u.hostname) && env.BROWSER) {
    const r = await env.BROWSER.quickAction('snapshot', { url, gotoOptions: { waitUntil: 'domcontentloaded', timeout: 30_000 }, waitForTimeout: 5000, formats: ['markdown', 'links'] });
    if (r instanceof Response && !r.ok) { await r.body?.cancel(); throw new Error(`Browser akun HTTP ${r.status}`); }
    const j = r instanceof Response ? await r.json() : r;
    teks = String((j?.result || j)?.markdown || ''); jalur = 'browser'; galat = null;
  }
  if (galat) throw galat;
  const gambar = [...new Set((teks.match(GAMBAR) || []).filter((g) => !/profile_images|s150x150|avatar|logo/i.test(g)))];
  return { jalur, teks, tanpaResmi, pos: gambar.map((g) => ({ kunci: g.split('?')[0], link: url, tanggal: null, teks: '', gambar: g })) };
}

// Poster disalin kata per kata oleh AI. Yang tidak terbaca ditandai, bukan ditebak.
export async function bacaPoster(env, pos) {
  const ada = (await Promise.all(pos.map(async (p) => {
    try {
      const r = await fetch(p.gambar, { signal: AbortSignal.timeout(15_000) }), tipe = r.headers.get('content-type') || '';
      if (!r.ok || !/^image\/(jpeg|png|webp)/.test(tipe) || Number(r.headers.get('content-length')) > 4e6) { await r.body?.cancel(); return null; }
      const b = await r.arrayBuffer(); return b.byteLength > 4e6 ? null : { p, data: `data:${tipe.split(';')[0]};base64,${Buffer.from(b).toString('base64')}` };
    } catch { return null; }
  }))).filter(Boolean);
  if (!ada.length) return [];
  const j = await mintaAI(env, BACA_POSTER, `Ada ${ada.length} gambar, bernomor 0 sampai ${ada.length - 1} sesuai urutan.`, { gambar: ada.map((x) => x.data), maks: 8000 });
  return (Array.isArray(j.poster) ? j.poster : []).filter((x) => ada[x?.i] && String(x.teks || '').trim().length > 20).map((x) => ({ ...ada[x.i].p, poster: String(x.teks).slice(0, 2500) }));
}

// Meneliti satu akun per putaran. Mengembalikan halaman dan poster yang belum pernah dibaca kalau akunnya aman.
export async function telitiAkun(env, provinsi, kini = Date.now()) {
  const catatan = await bacaAkun(env);
  // Begitu token Instagram dipasang, akun Instagram yang dulu dibaca tanpa token langsung dicek ulang.
  const perluResmi = (x) => !!(env.IG_TOKEN && env.IG_ID) && x.url.includes('instagram.com') && catatan[x.url]?.status !== 'gagal' && catatan[x.url]?.jalur !== 'resmi' && !catatan[x.url]?.tanpaResmi;
  const a = AKUN.find((x) => (!x.wilayah || provinsi.has(x.wilayah)) && (perluResmi(x) || kini - (catatan[x.url]?.at || 0) > jeda(catatan[x.url])));
  if (!a) return null;
  let hasil, isi = { jalur: '-', teks: '', pos: [] }, hal = [], poster = 0;
  try {
    isi = await isiAkun(env, a.url);
    hasil = isi.teks.length < 300 ? { status: 'terkunci', alasan: 'halaman kosong atau minta login' }
      : putuskan(await mintaAI(env, CEK_AKUN, `Alamat: ${a.url}\n===\n${isi.teks.slice(0, 9000)}\n===`, { maks: 4000 }), kini);
  } catch (e) { await catat(env, 'akun', e); hasil = { status: 'gagal', alasan: String(e?.message || e).slice(0, 80) }; }
  if (hasil.status === 'aman') {
    if (isi.jalur !== 'resmi') hal.push({ url: a.url, judul: a.url, teks: isi.teks, tanggal: null, daftar: true });
    const dulu = new Set((await semua(env, 'SELECT url FROM halaman WHERE url IN (SELECT value FROM json_each(?1))', JSON.stringify(isi.pos.map((p) => p.kunci)))).map((x) => x.url));
    const baru = isi.pos.filter((p) => !dulu.has(p.kunci)).slice(0, 4);
    const dibaca = await bacaPoster(env, baru.filter((p) => p.gambar)).catch(async (e) => { await catat(env, 'poster', e); return []; });
    poster = dibaca.length;
    for (const p of baru) {
      const d = dibaca.find((x) => x.kunci === p.kunci);
      if (d || p.teks.length > 80) hal.push({ url: p.kunci, link: p.link, judul: a.url, teks: `${p.teks.slice(0, 1500)}\n${d ? `Tulisan di poster:\n${d.poster}` : ''}`.trim(), tanggal: p.tanggal, daftar: false, poster: true });
    }
  }
  catatan[a.url] = { ...hasil, jalur: isi.jalur, huruf: isi.teks.length, poster, ...(isi.tanpaResmi ? { tanpaResmi: true } : {}), at: kini };
  await simpan(env, 'akun', JSON.stringify(catatan));
  return { url: a.url, hal };
}
