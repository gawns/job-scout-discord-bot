// Melengkapi tanggal posting dan nama perusahaan dari halaman loker aslinya (data JobPosting yang dipasang situsnya sendiri).
import { semua, q, ambil, simpan } from './db.js';
import { halamanDaftar } from './sumber.js';
import { tanggalKe } from './saring.js';

const lepas = (s) => { try { return JSON.parse(`"${s}"`); } catch { return ''; } };
export function bacaJobPosting(html, kini = Date.now()) {
  // Satu halaman bisa memuat loker lain sebagai rekomendasi. Kalau datePosted-nya lebih dari satu, tidak ditebak.
  const t = [...new Set([...html.matchAll(/"datePosted"\s*:\s*"([^"]{8,40})"/g)].map((m) => m[1]))];
  if (t.length !== 1) return null;
  const p = html.match(/"hiringOrganization"\s*:\s*\{[^{}]{0,400}?"name"\s*:\s*"((?:[^"\\]|\\.){2,120})"/);
  return { tanggal: tanggalKe(t[0], kini), perusahaan: p ? lepas(p[1]).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 80) : '' };
}

async function buka(url) {
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(12_000), headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (compatible; JobScoutBot/1.0)' } });
  if (!r.ok || !/text\/html/.test(r.headers.get('content-type') || '')) { await r.body?.cancel(); return { sebab: `HTTP ${r.status}` }; }
  return bacaJobPosting((await r.text()).slice(0, 1_500_000)) || { sebab: 'tidak ada di halaman' };
}

// Dicoba sekali per loker, 2 per menit karena jatah CPU paket gratis kecil. Situs yang menolak dibuka dilewati saja. Yang belum terkirim didahulukan.
export async function langkahTanggal(env) {
  const semuaCalon = await semua(env, `SELECT l.id, l.link FROM loker l WHERE (l.tanggal IS NULL OR l.perusahaan = '') AND l.link LIKE 'https://%'
    AND l.sumber NOT IN ('x.com', 't.co', 'threads.com', 'instagram.com', 'facebook.com', 'linkedin.com', 'id.linkedin.com')
    AND EXISTS (SELECT 1 FROM kiriman k WHERE k.loker_id = l.id AND k.status IN ('antre', 'kirim')) AND NOT EXISTS (SELECT 1 FROM halaman h WHERE h.url = 'tgl:' || l.id)
    ORDER BY EXISTS (SELECT 1 FROM kiriman k WHERE k.loker_id = l.id AND k.status = 'antre') DESC, l.id DESC LIMIT 20`);
  // Link yang cuma menuju halaman daftar tidak punya tanggal sendiri, jadi langsung ditandai tanpa dibuka.
  let n = 0; const calon = semuaCalon.filter((l) => halamanDaftar(l.link) || n++ < 2);
  if (!calon.length) return;
  const hasil = await Promise.all(calon.map((l) => (halamanDaftar(l.link) ? { sebab: 'link ke halaman daftar' } : buka(l.link).catch(() => ({ sebab: 'tidak bisa dibuka' })))));
  const kini = Date.now();
  await env.DB.batch(calon.flatMap((l, i) => [
    q(env, "INSERT INTO halaman (url, daftar, at) VALUES (?1, 0, ?2) ON CONFLICT DO NOTHING", `tgl:${l.id}`, kini),
    ...(!hasil[i].sebab ? [q(env, "UPDATE loker SET tanggal = COALESCE(tanggal, ?2), perusahaan = CASE WHEN perusahaan = '' THEN ?3 ELSE perusahaan END WHERE id = ?1", l.id, hasil[i].tanggal, hasil[i].perusahaan)] : []),
  ]));
  // Rekap hasil per situs, ditampilkan di /status.
  const rekap = JSON.parse(await ambil(env, 'cek_tanggal') || '{}');
  for (const [i, l] of calon.entries()) { const k = `${new URL(l.link).hostname.replace(/^www\./, '')}: ${hasil[i].sebab || (hasil[i].tanggal ? 'dapat' : 'tanpa tanggal')}`; if (rekap[k] || Object.keys(rekap).length < 40) rekap[k] = (rekap[k] || 0) + 1; }
  await simpan(env, 'cek_tanggal', JSON.stringify(rekap));
}
