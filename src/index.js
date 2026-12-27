// job-scout: bot Discord pencari loker. Penjelasan dan cara pasang: README.md
import { bacaAkun } from './akun.js';
import { siapkan, satu, semua, ambil, catat } from './db.js';
import { sah } from './discord.js';
import { tangani } from './interaksi.js';
import { rapikanBalasan } from './rapi.js';
import { putaran } from './cron.js';
import { pasangPanel } from './panel.js';

// Ringkasan kesehatan tanpa data user, supaya bisa dicek dari luar.
async function status(env) {
  const hari = new Date().toISOString().slice(0, 10), kini = Date.now();
  const [j, log, sumber] = await Promise.all([
    satu(env, `SELECT (SELECT COUNT(*) FROM user) user, (SELECT COUNT(*) FROM user WHERE status = 'aktif') aktif, (SELECT COUNT(*) FROM cari) pencarian, (SELECT COUNT(*) FROM cari WHERE batch_selesai = 0) pencarian_awal, (SELECT COUNT(*) FROM baca) menunggu_baca, (SELECT COUNT(*) FROM tugas) tugas, (SELECT COUNT(*) FROM tugas WHERE terakhir = 0) tugas_baru,
      (SELECT COUNT(*) FROM loker) loker, (SELECT COUNT(*) FROM loker WHERE tanggal IS NOT NULL) ada_tanggal, (SELECT COUNT(*) FROM loker WHERE perusahaan != '') ada_perusahaan, (SELECT COUNT(*) FROM kiriman WHERE status = 'kirim') terkirim, (SELECT COUNT(*) FROM kiriman WHERE status = 'antre') antre, (SELECT COUNT(*) FROM kiriman WHERE status = 'kembar') kembar_dibuang,
      (SELECT COUNT(*) FROM cek WHERE lampu = 'hijau') lampu_hijau, (SELECT COUNT(*) FROM cek WHERE lampu = 'kuning') lampu_kuning, (SELECT COUNT(*) FROM cek WHERE lampu = 'merah') lampu_merah, (SELECT COUNT(*) FROM perusahaan) perusahaan_dicari`),
    semua(env, 'SELECT jenis, pesan, COUNT(*) n, MAX(at) akhir FROM log WHERE at > ?1 GROUP BY jenis, pesan ORDER BY akhir DESC LIMIT 10', kini - 86400_000),
    semua(env, 'SELECT sumber, COUNT(*) n FROM loker GROUP BY sumber ORDER BY n DESC LIMIT 15'),
  ]);
  const u = JSON.parse(await ambil(env, 'ujian') || '{}'), p = Number(await ambil(env, 'putaran')) || 0;
  return { putaran_terakhir_detik: p ? Math.round((kini - p) / 1000) : null, panel: !!(await ambil(env, 'panel')), kunci_kurang: ['DISCORD_TOKEN', 'KEENABLE_API_KEY', 'AI_API_KEY', 'CV_KEY'].filter((k) => !env[k]), kuota_keenable: Number(await ambil(env, `kuota:${hari}`)) || 0, ...j, sumber, ujian_scam: JSON.parse(await ambil(env, 'ujian_scam') || '{}'), cek_tanggal: JSON.parse(await ambil(env, 'cek_tanggal') || '{}'),
    akun: Object.entries(await bacaAkun(env)).map(([url, a]) => ({ url, status: a.status, alasan: a.alasan, jalur: a.jalur, huruf: a.huruf, poster: a.poster, loker: a.loker || 0, postingan_terakhir: a.terakhir ? new Date(a.terakhir).toISOString().slice(0, 10) : null })),
    ujian: { nilai: u.nilai ?? null, bidang: `${u.ke || 0}/15`, benar: u.benar || 0, total: u.total || 0, salah: u.salah || [] }, error_24_jam: log.map(({ jenis, pesan, n }) => ({ jenis, pesan, n })) };
}

// Jatah harian D1 paket gratis direset 00.00 UTC = 07.00 WIB.
const pesanGangguan = (e) => (/daily row (read|write) limit/i.test(String(e?.message)) ? 'Jatah harian bot lagi habis. Nyala lagi jam 7 pagi WIB, datamu aman kok.' : 'Maaf, lagi ada gangguan. Coba lagi sebentar ya.');

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (req.method === 'POST' && pathname === '/interactions') {
      const isi = await req.text();
      if (!await sah(env, req, isi)) return new Response('tanda tangan salah', { status: 401 });
      const i = JSON.parse(isi);
      if (i.type === 1) return Response.json({ type: 1 });
      try { await siapkan(env); const jawab = await tangani(env, ctx, i); ctx.waitUntil(rapikanBalasan(env, i, jawab).catch((e) => catat(env, 'rapi', e))); return Response.json(jawab); }
      catch (e) { await catat(env, 'interaksi', e); return Response.json({ type: 4, data: { flags: 64, content: pesanGangguan(e) } }); }
    }
    if (req.method === 'GET' && pathname === '/status') { await siapkan(env); ctx.waitUntil(pasangPanel(env).catch((e) => catat(env, 'panel', e))); // buka /status setelah deploy = panel langsung terpasang
      return Response.json(await status(env)); }
    return new Response('Job Scout', { status: pathname === '/' ? 200 : 404 });
  },
  async scheduled(_, env, ctx) { ctx.waitUntil(siapkan(env).then(() => putaran(env))); },
};
