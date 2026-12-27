import test from 'node:test'; import assert from 'node:assert/strict';
import worker from '../src/index.js'; import { putaran } from '../src/cron.js'; import { dekripsi } from '../src/db.js';
import { lingkungan, tanda, G, C } from './bantu.js';
const U = '555555';
const hariIni = () => new Date().toISOString().slice(0, 10);

function dunia(env, atur = {}) {
  const log = [], tunggu = []; let no = 900000;
  const J = (x, s = 200, h = {}) => new Response(JSON.stringify(x), { status: s, headers: h });
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url), b = typeof o.body === 'string' ? JSON.parse(o.body) : null; log.push({ u, m: o.method || 'GET', b, h: o.headers });
    const khusus = atur.fetch?.(u, b, o, J); if (khusus) return khusus;
    if (u.startsWith('https://cdn.')) return new Response('pdf');
    if (u.endsWith('/search') && b.query.endsWith(' alamat')) return J({ results: [{ url: 'https://profil.test/x', title: b.query, snippet: 'Profil perusahaan' }] });
    if (u.endsWith('/v1/fetch') && b.content.max_chars === 3000) return J({ results: b.urls.map((url) => ({ url, content: 'isi halaman loker '.repeat(30) })) });
    if (u.endsWith('/search')) return J({ results: [{ url: `https://loker.id/${atur.unik ? log.length : b.query.includes('Kasir') ? 'kasir' : 'web'}`, title: 'Loker', snippet: 'x'.repeat(600), published_at: new Date().toISOString() }] });
    if (u.endsWith('/v1/fetch')) return J({ results: [] });
    if (u.endsWith('/chat/completions')) {
      const p = b.messages[0].content, isi = JSON.stringify(b.messages[1].content); let j;
      if (p.includes('simpulkan pekerjaan')) j = atur.profil?.(isi, b) || { posisi: ['Web Developer', 'IT Support'], skill: ['React'], pengalaman: 'Pernah bikin web toko.', kurang: ['tambahin link GitHub'], kecamatan: 'Gamping', kabupaten: 'Sleman' };
      else if (p.includes('asli atau penipuan')) { const n = b.messages[1].content.match(/^Loker \d+$/gm).length; j = atur.periksa?.(b.messages[1].content, n) || { cek: Array.from({ length: n }, (_, i) => ({ i, nyata: true, bukti: 0, tanda: [] })) }; }
      else if (p.includes('mengambil lowongan')) j = { loker: atur.loker?.() || [{ i: 0, judul: 'Web Developer', perusahaan: 'PT Maju', kota: 'Sleman', jenis: ['magang'], tanggal: hariIni(), alamat: 'Jl. Kaliurang KM 5' }, { i: 0, judul: 'Sales Software', perusahaan: 'PT Jual', kota: 'Bantul', jenis: ['magang'], tanggal: hariIni() }, { i: 0, judul: 'Web Developer', perusahaan: 'PT Jauh', kota: 'Jakarta Pusat', jenis: ['magang'], tanggal: hariIni() }] };
      else { const n = isi.split('===')[1].split('\\n').filter((x) => /^\d+\. /.test(x)); j = { nilai: n.map((x, i) => ({ i, n: /Sales/.test(x) ? 'bukan' : 'cocok', a: 'bisa React' })) }; }
      return J({ choices: [{ message: { content: '```json\n' + JSON.stringify(j) + '\n```' } }] });
    }
    if (u.includes('/thread-members/') || o.method === 'PATCH' || o.method === 'PUT') return u.includes('@original') || o.method === 'PATCH' ? J({}) : new Response(null, { status: 204 });
    return J({ id: String(++no) });
  };
  const ctx = { waitUntil: (p) => tunggu.push(p) };
  const klik = async (data, lebih = {}) => {
    const isi = JSON.stringify({ type: 3, token: 'tok', guild_id: G, channel_id: C, channel: { id: C }, member: { user: { id: U, username: 'budi' }, permissions: '8', roles: [] }, data, ...lebih });
    const r = await worker.fetch(tanda(isi), env, ctx); assert.equal(r.status, 200); const j = await r.json(); await Promise.all(tunggu.splice(0)); return j;
  };
  const kirimForm = (x = {}, lampiran) => klik({ custom_id: 'form', components: Object.entries({ cv: lampiran ? ['7'] : [], link: '', posisi: '', lokasi: 'RSA UGM Sleman', jenis: ['magang'], ...x }).map(([k, v]) => ({ type: 18, component: Array.isArray(v) ? { custom_id: k, values: v } : { custom_id: k, value: v } })), ...(lampiran ? { resolved: { attachments: { 7: lampiran } } } : {}) }, { type: 5 });
  return { log, klik, kirimForm, pesan: () => log.filter((x) => /channels\/\d+\/messages$/.test(x.u) && x.m === 'POST'), balasan: () => log.filter((x) => x.u.includes('@original')).at(-1)?.b, err: () => env.DB.raw.prepare('SELECT jenis, pesan FROM log').all().map((x) => ({ ...x })) };
}
const pdf = (size = 1000, t = 'application/pdf') => ({ url: 'https://cdn.discordapp.com/x.pdf', size, content_type: t });
const lokerDi = (p) => p.flatMap((x) => [...(x.b.embeds || []).map((e) => e.title), ...(x.b.components || []).filter((c) => c.accent_color && c.components[1]?.components?.[0]?.custom_id?.match(/^(s|gh):/)).map((c) => c.components[0].content.match(/\*\*\[(.+?)\]\(/)[1])]);
async function sampaiAktif(env, d) { await d.klik({ custom_id: 'setuju:0' }); await d.kirimForm({}, pdf()); await putaran(env); await d.klik({ custom_id: 'pas' }); }

test('tanda tangan salah ditolak, ping dijawab', async () => {
  const env = lingkungan(); dunia(env);
  const r = tanda('{"type":1}'); assert.deepEqual(await (await worker.fetch(r, env, {})).json(), { type: 1 });
  const palsu = new Request('https://x/interactions', { method: 'POST', body: '{"type":1,"a":1}', headers: tanda('{"type":1}').headers }); assert.equal((await worker.fetch(palsu, env, {})).status, 401);
  assert.equal((await worker.fetch(new Request('https://x/interactions', { method: 'POST', body: '{}' }), env, {})).status, 401);
});
test('hanya job-search: channel dan server lain ditolak', async () => {
  const env = lingkungan(), d = dunia(env);
  for (const x of [{ channel_id: '9', channel: { id: '9', parent_id: '8' } }, { guild_id: '9' }, { guild_id: undefined }]) assert.match((await d.klik({ custom_id: 'mulai' }, x)).data.content, /cuma bisa dipakai di channel job-search/);
  assert.match((await d.klik({ custom_id: 'mulai' }, { channel_id: '9', channel: { id: '9', parent_id: C } })).data.content, /Sebelum mulai/);
});
test('beta tertutup untuk member biasa sampai dibuka DAN ujian 80%', async () => {
  const env = lingkungan(), d = dunia(env), biasa = { member: { user: { id: U }, permissions: '0', roles: [] } };
  assert.match((await d.klik({ custom_id: 'mulai' }, biasa)).data.content, /masih dites/); assert.match((await d.klik({ custom_id: 'setuju:0' }, biasa)).data.content, /masih dites/);
  env.BETA_BUKA = '1'; assert.match((await d.klik({ custom_id: 'mulai' }, biasa)).data.content, /masih dites/);
  env.DB.raw.prepare("INSERT INTO meta VALUES ('ujian', '{\"nilai\":85}')").run(); assert.match((await d.klik({ custom_id: 'mulai' }, biasa)).data.content, /Sebelum mulai/);
  env.MAX_USER = '1'; env.DB.raw.prepare("INSERT INTO user (id, dibuat_at) VALUES ('1', 1)").run(); assert.match((await d.klik({ custom_id: 'mulai' }, biasa)).data.content, /penuh/);
});
test('alur penuh: CV, konfirmasi, thread, batch, klik, hapus', async () => {
  const env = lingkungan(), d = dunia(env);
  assert.equal((await d.klik({ custom_id: 'setuju:1' })).type, 9); assert.match((await d.kirimForm({}, pdf())).data.content, /CV-mu lagi kubaca/);
  await putaran(env); assert.deepEqual(d.err(), []);
  assert.equal(d.pesan()[0].b.flags, 32768); assert.match(JSON.stringify(d.pesan()[0].b), /w\.test\/banner\.png[\s\S]*Masukin data[\s\S]*Lihat CV[\s\S]*ls:0[\s\S]*lb:0/); assert.equal(d.pesan()[0].u.split('/').at(-2), C);
  assert.match(d.balasan().content, /1\. \*\*Web Developer\*\*[\s\S]*Gamping, Kab\. Sleman/);
  const keAI = JSON.stringify(d.log.find((x) => x.u.includes('/chat/')).b); for (const x of ['budi@contoh.test', '0800-0000', '0000000000000000']) assert.ok(!keAI.includes(x), x);
  const b = env.DB.raw.prepare('SELECT * FROM user').get(); assert.ok(b.cv && !b.cv.includes('Mahasiswa')); assert.match(await dekripsi(env, b.cv, U), /Mahasiswa informatika/); await assert.rejects(dekripsi(env, b.cv, 'orang-lain')); assert.equal(b.izin_latih, 1);
  assert.match(JSON.stringify((await d.klik({ custom_id: 'umur', values: ['3'] })).data.components), /"value":"3","default":true/);
  await d.klik({ custom_id: 'pas' }); const t = { ...env.DB.raw.prepare('SELECT * FROM user').get(), thread_id: env.DB.raw.prepare("SELECT thread_id t FROM utas_cari WHERE lampu = 'hijau'").get().t }; assert.equal(t.status, 'aktif'); assert.equal(t.umur, 3);
  const th = d.log.find((x) => x.u.endsWith('/threads')); assert.equal(th.b.type, 12); assert.equal(th.b.invitable, false);
  for (let i = 0; i < 16; i++) { await putaran(env); } assert.deepEqual(d.err(), []);
  const kartu = lokerDi(d.pesan());
  assert.deepEqual(kartu, ['Web Developer · PT Maju'], 'yang jauh, yang bidangnya beda, dan duplikat tidak terkirim');
  assert.equal(d.pesan().find((x) => lokerDi([x]).length).u.split('/').at(-2), t.thread_id);
  assert.ok(d.pesan().every((x) => x.b.allowed_mentions.parse.length === 0));
  const id = env.DB.raw.prepare("SELECT loker_id FROM kiriman WHERE status = 'kirim'").get().loker_id, diThread = { channel_id: t.thread_id, channel: { id: t.thread_id, parent_id: C } };
  assert.match((await d.klik({ custom_id: `t:${id}` }, diThread)).data.content, /Apanya/); await d.klik({ custom_id: `r:gaji:${id}` }, diThread);
  assert.deepEqual({ ...env.DB.raw.prepare('SELECT klik, klik_alasan FROM kiriman WHERE loker_id = ?').get(id) }, { klik: 'tidak', klik_alasan: 'gaji' });
  await d.klik({ custom_id: 'hapus!' }, diThread); for (const x of ['user', 'kiriman', 'cari_tugas', 'tugas', 'baca']) assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${x}`).get().n, 0, x);
  assert.deepEqual(d.log.at(-1).b, { archived: true, locked: true });
});
test('setelah batch, loker baru dikirim satu-satu dengan tombol', async () => {
  let n = 0; const env = lingkungan(), d = dunia(env, { unik: true, loker: () => (n ? [{ i: 0, judul: 'Web Developer', perusahaan: `PT ${n}`, kota: 'Sleman', jenis: ['magang'], tanggal: hariIni() }] : []) });
  await sampaiAktif(env, d); for (let i = 0; i < 16; i++) await putaran(env);
  assert.match(d.pesan().at(-1).b.content, /Belum ada loker yang pas/); assert.equal(env.DB.raw.prepare('SELECT batch_selesai b FROM cari').get().b, 1);
  n = 1; env.DB.raw.prepare('UPDATE tugas SET terakhir = 1').run(); await putaran(env); await putaran(env);
  const p = d.pesan().at(-1).b; assert.equal(p.embeds.length, 1); assert.deepEqual(p.components[0].components.map((x) => x.label), ['Simpan', 'Buang', 'Lihat loker', 'Lapor scam']);
});
test('pencarian awal: 45 loker dikirim bertahap tanpa menunggu pencarian selesai', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d);
  const s = env.DB.raw.prepare("INSERT INTO loker (sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, tanggal, link, sumber, at) VALUES (?, 'Web Developer', ?, '[\"magang\"]', 'Kab. Sleman', '34.04', -7.7, 110.35, ?, 'https://a.id/1', 'a.id', ?)"); for (let i = 0; i < 45; i++) s.run(`s${i}`, `PT ${i}`, Date.now(), Date.now());
  for (let i = 0; i < 6; i++) await putaran(env); assert.ok(lokerDi(d.pesan()).length >= 10, 'sudah ada yang masuk'); assert.ok(env.DB.raw.prepare('SELECT COUNT(*) n FROM tugas WHERE terakhir = 0').get().n > 0, 'padahal pencarian masih jalan');
  for (let i = 0; i < 24; i++) await putaran(env);
  const b = d.pesan().map((x) => lokerDi([x]).length).filter(Boolean); assert.ok(b.every((n) => n <= 5)); assert.equal(b.reduce((x, y) => x + y), 45); assert.equal(new Set(lokerDi(d.pesan())).size, 45); assert.deepEqual(d.err(), []);
});
test('form salah dijawab jelas', async () => {
  const env = lingkungan(), d = dunia(env); assert.match((await d.kirimForm()).data.content, /panel/); await d.klik({ custom_id: 'setuju:0' });
  assert.match((await d.kirimForm({}, pdf(9e6))).data.content, /8\.6 MB[\s\S]*ilovepdf/); assert.match((await d.kirimForm({}, pdf(10, 'application/zip'))).data.content, /PDF, JPG/); assert.match((await d.kirimForm({ link: 'linkedin.com/in/x' })).data.content, /login/); assert.match((await d.kirimForm()).data.content, /minimal salah satu/);
});
test('CV foto, terlalu panjang, dan lokasi tidak ketemu', async () => {
  const env = lingkungan(), d = dunia(env, { profil: () => ({ posisi: ['Kasir'], kecamatan: '', kabupaten: 'Wakanda' }) }); await d.klik({ custom_id: 'setuju:0' });
  env.AI.toMarkdown = async () => [{ format: 'markdown', data: '# cv\n### Page 1\n' }]; await d.kirimForm({}, pdf()); await putaran(env); assert.match(d.balasan().content, /JPG atau PNG/);
  env.AI.toMarkdown = async () => [{ format: 'markdown', data: [1, 2, 3, 4, 5, 6].map((n) => `### Page ${n}\nisi panjang sekali untuk halaman ini`).join('\n') }]; await d.kirimForm({}, pdf()); await putaran(env); assert.match(d.balasan().content, /5 halaman/);
  await d.kirimForm({ posisi: 'kasir', lokasi: 'entah @everyone' }); await putaran(env); assert.match(d.balasan().content, /belum nemu lokasi "entah everyone"/);
});
test('portofolio: 5 screenshot, gambar ikut ke AI, sekali sehari', async () => {
  const buka = []; const env = lingkungan({ BROWSER: { quickAction: async (a, o) => { buka.push(o.url); return Response.json({ success: true, result: { screenshot: 'AAAA', markdown: '# Porto', links: ['/a', '/b', '/c', '/d', '/e', 'https://lain.com/x', '/cv.pdf', '/a#x'].map((x) => new URL(x, o.url).href) } }); } } });
  const d = dunia(env); await d.klik({ custom_id: 'setuju:0' }); await d.kirimForm({ link: 'porto.com' }); await putaran(env); assert.deepEqual(d.err(), []);
  assert.deepEqual(buka, ['https://porto.com/', 'https://porto.com/a', 'https://porto.com/b', 'https://porto.com/c', 'https://porto.com/d']);
  assert.equal(d.log.find((x) => x.u.includes('/chat/')).b.messages[1].content.filter((x) => x.type === 'image_url').length, 5);
  await d.kirimForm({ link: 'porto.com' }); await putaran(env); assert.equal(buka.length, 5); assert.match(d.balasan().content, /sekali sehari/);
});
test('gangguan: AI mati, Keenable habis, thread dihapus', async () => {
  let mati = true; const env = lingkungan(), d = dunia(env, { fetch: (u, b, o, J) => (mati && u.includes('/chat/') ? J({}, 503) : null) });
  await d.klik({ custom_id: 'setuju:0' }); await d.kirimForm({}, pdf()); await putaran(env); await putaran(env); assert.equal(d.balasan(), undefined); mati = false; await putaran(env); assert.match(d.balasan().content, /Udah pas/);
  await d.klik({ custom_id: 'pas' });
  dunia(env, { fetch: (u, b, o, J) => (u.endsWith('/search') ? J({}, 402) : null) }); await putaran(env); assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM tugas WHERE terakhir > 0').get().n, 0);
  const e = dunia(env, { fetch: (u, b, o, J) => (/channels\/\d+\/messages$/.test(u) ? J({}, 404) : null) }); for (let i = 0; i < 18; i++) await putaran(env);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM cari').get().n, 0, 'thread dihapus: pencariannya berhenti');
  assert.ok(!JSON.stringify(e.err()).includes('tok'), 'token tidak masuk log');
});
test('klik kartu orang lain tidak berpengaruh', async () => {
  const env = lingkungan(), d = dunia(env); await sampaiAktif(env, d); for (let i = 0; i < 16; i++) await putaran(env);
  const id = env.DB.raw.prepare("SELECT loker_id FROM kiriman WHERE status = 'kirim'").get().loker_id; env.DB.raw.prepare("INSERT INTO user (id, dibuat_at) VALUES ('777777', 1)").run();
  assert.match((await d.klik({ custom_id: `s:${id}` }, { member: { user: { id: '777777' }, permissions: '0' } })).data.content, /bukan dari pencarianmu/); assert.equal(env.DB.raw.prepare('SELECT klik FROM kiriman WHERE loker_id = ?').get(id).klik, null);
});
test('kuota dibatasi, putaran tidak dobel, status tanpa data user', async () => {
  const env = lingkungan(), d = dunia(env); await sampaiAktif(env, d);
  env.DB.raw.prepare('INSERT OR REPLACE INTO meta VALUES (?, ?)').run(`kuota:${hariIni()}`, '3000'); const n = d.log.length; await putaran(env); assert.equal(d.log.slice(n).filter((x) => x.u.includes('keenable')).length, 0);
  const [a, b] = await Promise.all([putaran(env), putaran(env)]); assert.deepEqual([a, b].sort(), ['selesai', 'sibuk']);
  const s = await (await worker.fetch(new Request('https://x/status'), env, { waitUntil() {} })).text(); assert.ok(!s.includes(U) && !s.includes('bot-rahasia') && !s.includes('React')); assert.equal(JSON.parse(s).user, 1);
});
test('request keluar per putaran di bawah 50, ujian selesai', async () => {
  const env = lingkungan(), d = dunia(env, { unik: true }); await sampaiAktif(env, d);
  let maks = 0; for (let i = 0; i < 20; i++) { const n = d.log.length; await putaran(env); maks = Math.max(maks, d.log.length - n); } assert.ok(maks < 50, String(maks));
  const u = JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'ujian'").get().v); assert.equal(u.total, 75); assert.equal(typeof u.nilai, 'number');
});
test('panel: jenis terisi otomatis, dipasang sekali, diperbarui saat pindah versi', async () => {
  const env = lingkungan(), d = dunia(env);
  assert.match(JSON.stringify((await d.klik({ custom_id: 'mulai:magang' })).data.components), /setuju:0:magang/);
  const pilih = (f) => f.data.components[4].component.options.filter((o) => o.default).map((o) => o.value);
  assert.deepEqual(pilih(await d.klik({ custom_id: 'setuju:0:magang' })), ['magang']); assert.deepEqual(pilih(await d.klik({ custom_id: 'mulai:remote' })), ['remote']); assert.deepEqual(pilih(await d.klik({ custom_id: 'mulai:' })), []); assert.deepEqual(pilih(await d.klik({ custom_id: 'mulai:ngawur' })), []);
  assert.match((await d.klik({ custom_id: 'lokerku' })).data.content, /belum mulai/);
  const tunggu = [], ctx = { waitUntil: (p) => tunggu.push(p) }; for (let i = 0; i < 2; i++) { await worker.fetch(new Request('https://x/status'), env, ctx); await Promise.all(tunggu.splice(0)); } await putaran(env); assert.equal(d.pesan().length, 1);
  env.DB.raw.prepare("UPDATE meta SET v = '0|lama' WHERE k = 'panel'").run(); env.DB.raw.prepare("DELETE FROM meta WHERE k = 'panel_coba'").run(); await putaran(env); assert.equal(d.pesan().length, 1); assert.equal(d.log.filter((x) => x.m === 'DELETE').length, 0); assert.match(JSON.stringify(d.log.filter((x) => x.m === 'PATCH' && x.u.includes(`/channels/${C}/messages/`)).at(-1).b), /Yang dibuang/); assert.deepEqual(d.err(), []);
  await sampaiAktif(env, d); assert.match((await d.klik({ custom_id: 'lokerku' })).data.content, /Lokermu ada di/);
});
test('portofolio gagal: dicoba lagi teks saja, dan gagal total boleh diulang hari itu', async () => {
  let n = 0, mati = false; const env = lingkungan({ BROWSER: { quickAction: async (a, o) => { n++; return mati || o.formats.includes('screenshot') ? Response.json({ success: false, errors: [{ message: 'Timeout di https://porto.com/x' }] }, { status: 422 }) : Response.json({ result: { markdown: '# Porto', links: [] } }); } } });
  const d = dunia(env); await d.klik({ custom_id: 'setuju:0' }); await d.kirimForm({ link: 'porto.com' }); await putaran(env); assert.equal(n, 2); assert.deepEqual(d.err(), []); assert.match(JSON.stringify(d.log.find((x) => x.u.includes('/chat/')).b), /# Porto/);
  mati = true; env.DB.raw.prepare('UPDATE user SET scan_at = 0').run(); for (let i = 0; i < 2; i++) { n = 0; await d.kirimForm({ link: 'porto.com' }); await putaran(env); assert.equal(n, 2); assert.match(d.balasan().content, /gagal kubuka/); }
  assert.equal(d.err()[0].pesan, 'Browser HTTP 422 Timeout di [link]');
});
test('akun loker: diteliti AI, yang aman diambil lokernya, yang bahaya, sepi, dan terkunci tidak', async () => {
  const kini = Date.now(), tgl = (n) => new Date(kini - n * 86400_000).toISOString().slice(0, 10), env = lingkungan(); let halaman = 'x'.repeat(400), vonis = { isi: true, bio: 'info loker', terakhir: tgl(1), tanda: [] }, dibaca = 0;
  const d = dunia(env, { fetch: (u, b, o, J) => { if (u.endsWith('/v1/fetch')) return J({ results: b.urls.map((url) => ({ url, content: halaman })) }); if (u.endsWith('/chat/completions') && b.messages[0].content.includes('memeriksa apakah sebuah akun')) { dibaca++; return J({ choices: [{ message: { content: JSON.stringify(vonis) } }] }); } } });
  await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run(); env.DB.raw.prepare('UPDATE tugas SET terakhir = ?').run(kini);
  const akun = () => Object.values(JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'akun'").get().v)).map((a) => a.status), loker = () => env.DB.raw.prepare('SELECT COUNT(*) n FROM loker').get().n;
  await putaran(env); assert.deepEqual(akun(), ['aman']); const n = loker(); assert.ok(n > 0); env.DB.raw.prepare('DELETE FROM loker').run();
  vonis = { ...vonis, tanda: ['pelamar diminta bayar'] }; await putaran(env); vonis = { ...vonis, tanda: [], terakhir: tgl(40) }; await putaran(env); halaman = 'Log in'; await putaran(env);
  assert.deepEqual(akun(), ['aman', 'bahaya', 'sepi', 'terkunci']); assert.equal(loker(), 0); assert.equal(dibaca, 3); assert.deepEqual(d.err(), []);
  const s = await (await worker.fetch(new Request('https://x/status'), env, { waitUntil() {} })).json(); assert.equal(s.akun.length, 4); assert.equal(s.akun[1].alasan, 'pelamar diminta bayar');
});
test('poster: disalin AI, yang tidak tertulis dibuang, dan tidak dibaca dua kali; jalan resmi Instagram', async () => {
  const kini = Date.now(), kemarin = new Date(kini - 86400_000).toISOString(), env = lingkungan({ IG_TOKEN: 'ig-rahasia', IG_ID: '178' }); let salin = 0, ambilGambar = 0;
  const jawab = (J, x) => J({ choices: [{ message: { content: JSON.stringify(x) } }] });
  const d = dunia(env, { fetch: (u, b, o, J) => {
    if (u.startsWith('https://graph.facebook.com/')) { assert.ok(!u.includes('ig-rahasia')); assert.match(decodeURIComponent(u), /178\?fields=business_discovery\.username\(magangjogja\.id\)/); return J({ business_discovery: { biography: 'Loker magang '.repeat(30), followers_count: 9, media: { data: [{ caption: 'Loker baru!', media_type: 'IMAGE', media_url: 'https://scontent.cdninstagram.com/a.jpg?x=1', permalink: 'https://www.instagram.com/p/AAA/', timestamp: kemarin }] } } }); }
    if (u.startsWith('https://scontent.')) { ambilGambar++; return new Response('gambar', { headers: { 'content-type': 'image/jpeg' } }); }
    if (u.endsWith('/v1/fetch')) return J({ results: [] });
    if (!u.endsWith('/chat/completions')) return;
    const p = b.messages[0].content;
    if (p.includes('memeriksa apakah sebuah akun')) return jawab(J, { isi: true, bio: '', terakhir: kemarin.slice(0, 10), tanda: [] });
    if (p.includes('menyalin tulisan')) { salin++; assert.match(b.messages[1].content[1].image_url.url, /^data:image\/jpeg;base64,/); return jawab(J, { poster: [{ i: 0, teks: 'WE ARE HIRING Frontend Developer Intern CV Kopi Senja, Sleman. Benefit uang saku' }] }); }
    if (p.includes('mengambil lowongan') && JSON.stringify(b.messages[1]).includes('Tulisan di poster')) return jawab(J, { loker: [{ i: 0, judul: 'Frontend Developer Intern', perusahaan: 'CV Kopi Senja', gaji: 'Rp 5.000.000', gaji_max: 5000000, kota: 'Sleman', jenis: ['magang'] }, { i: 0, judul: 'Barista', perusahaan: 'PT Ngarang', kota: 'Sleman', jenis: ['magang'] }] });
  } });
  await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run(); env.DB.raw.prepare('UPDATE tugas SET terakhir = ?').run(kini);
  await putaran(env); await putaran(env); assert.deepEqual(d.err(), []);
  const l = env.DB.raw.prepare('SELECT judul, perusahaan, gaji, gaji_max, link, tanggal FROM loker').all().map((x) => ({ ...x }));
  assert.deepEqual(l, [{ judul: 'Frontend Developer Intern', perusahaan: 'CV Kopi Senja', gaji: '', gaji_max: null, link: 'https://www.instagram.com/p/AAA/', tanggal: Date.parse(kemarin) }]);
  const url = 'https://www.instagram.com/magangjogja.id/', c = JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'akun'").get().v); assert.equal(c[url].jalur, 'resmi'); assert.equal(c[url].poster, 1); assert.equal(c[url].loker, 1);
  c[url].at = 0; env.DB.raw.prepare("UPDATE meta SET v = ? WHERE k = 'akun'").run(JSON.stringify(c)); await putaran(env); assert.equal(salin, 1); assert.equal(ambilGambar, 1); const c2 = JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'akun'").get().v); for (const k of Object.keys(c2)) Object.assign(c2[k], { at: Date.now(), status: k === url ? 'terkunci' : 'sepi', jalur: k === url ? 'web' : k.includes('instagram') ? 'resmi' : 'web' }); env.DB.raw.prepare("UPDATE meta SET v = ? WHERE k = 'akun'").run(JSON.stringify(c2)); await putaran(env); assert.equal(JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'akun'").get().v)[url].jalur, 'resmi');
});
test('loker kembar tidak dikirim dua kali', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run();
  const s = env.DB.raw.prepare("INSERT INTO loker (sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, link, sumber, at) VALUES (?, ?, ?, '[\"magang\"]', 'x', ?, -7.7, 110.35, ?, 'a.id', ?)"), isi = (a) => a.forEach((x, i) => s.run(`${x}${i}${Math.random()}`, ...x, `https://a.id/${Math.random()}`, Date.now()));
  isi([['Programmer', '', '34.04'], ['PROGRAMMER', 'PT Satu', '34.04'], ['Programmer', 'PT Dua', '34.04'], ['Programmer', '', '34.71']]); for (let i = 0; i < 3; i++) await putaran(env);
  assert.deepEqual(lokerDi(d.pesan()).sort(), ['PROGRAMMER · PT Satu', 'Programmer · PT Dua', 'Programmer · Perusahaan tidak disebut']);
  isi([['programmer', 'Satu', '34.04'], ['Programmer', '', '34.71']]); for (let i = 0; i < 3; i++) await putaran(env); assert.equal(lokerDi(d.pesan()).length, 3);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM kiriman WHERE status = 'kembar'").get().n, 3); assert.deepEqual(d.err(), []);
});
test('panel: lihat CV, yang disimpan, yang dibuang', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }); for (const c of ['cv', 'ls:0', 'lb:0']) assert.match((await d.klik({ custom_id: c })).data.content, /Masukin data/);
  await sampaiAktif(env, d); const cv = (await d.klik({ custom_id: 'cv' })).data; assert.equal(cv.flags, 64); assert.match(cv.content, /Web Developer[\s\S]*Mahasiswa informatika/); assert.ok(cv.content.length <= 2000);
  assert.match(JSON.stringify((await d.klik({ custom_id: 'ls:0' })).data), /Belum ada loker/);
  const s = env.DB.raw.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, kode_kab, link, sumber, at) VALUES (?, ?, ?, 'PT', '[]', 'Kab. Sleman', '34.04', ?, 'a.id', 1)"), k = env.DB.raw.prepare("INSERT INTO kiriman (user_id, loker_id, nilai, alasan, jarak, status, at) VALUES (?, ?, 'cocok', 'pas', 5, 'kirim', 1)");
  for (let i = 1; i <= 7; i++) { s.run(i, `s${i}`, `Kerja ${i}`, `https://a.id/${i}`); k.run(i === 7 ? '999' : U, i); }
  for (let i = 1; i <= 7; i++) await d.klik({ custom_id: `s:${i}` });
  const isi = (x) => [...JSON.stringify(x.data.components).matchAll(/Kerja (\d)/g)].map((m) => Number(m[1]));
  let x = await d.klik({ custom_id: 'ls:0' }); assert.equal(x.type, 4); assert.equal(x.data.flags, 32768 | 64); assert.deepEqual(isi(x), [6, 5, 4, 3, 2]); assert.match(JSON.stringify(x.data), /\(6\)/);
  x = await d.klik({ custom_id: 'LS:1' }); assert.equal(x.type, 7); assert.deepEqual(isi(x), [1]);
  x = await d.klik({ custom_id: 'pb:1:1' }); assert.deepEqual(isi(x), [6, 5, 4, 3, 2], 'halaman terakhir kosong, mundur sendiri');
  x = await d.klik({ custom_id: 'lb:0' }); assert.deepEqual(isi(x), [1]); x = await d.klik({ custom_id: 'ps:1:0' }); assert.match(JSON.stringify(x.data), /Belum ada loker yang kamu buang/);
  await d.klik({ custom_id: 'pb:7:0' }); assert.equal(env.DB.raw.prepare('SELECT klik FROM kiriman WHERE loker_id = 7').get().klik, null, 'milik orang lain tidak bisa diubah'); assert.deepEqual(d.err(), []);
});
test('panel lama diedit di tempat, dikirim ulang hanya kalau sudah dihapus', async () => {
  for (const hilang of [false, true]) {
    const env = lingkungan(), d = dunia(env, { fetch: (u, b, o, J) => { if (u.endsWith('/messages/555') && o.method === 'PATCH') return hilang ? J({}, 404) : J({ id: '555' }); } }); await worker.fetch(new Request('https://x/'), env, {});
    await putaran(env).catch(() => {}); await d.klik({ custom_id: 'batal' }); env.DB.raw.prepare("DELETE FROM meta WHERE k IN ('panel', 'panel_coba', 'sambutan')").run(); env.DB.raw.prepare("INSERT INTO meta VALUES ('sambutan', '555')").run();
    const n = d.pesan().length; await putaran(env); assert.equal(d.pesan().length - n, hilang ? 1 : 0); assert.equal(d.log.filter((x) => x.m === 'DELETE').length, 0);
  }
});
test('jenis kerja: semua loker per jenis, bisa disaring, batas Discord aman', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d);
  const s = env.DB.raw.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, kode_kab, link, sumber, remote, at) VALUES (?, ?, ?, ?, ?, 'Kab. Sleman', '34.04', ?, 'a.id', ?, 1)"), k = env.DB.raw.prepare('INSERT INTO kiriman (user_id, loker_id, nilai, alasan, jarak, status, klik, at) VALUES (?, ?, ?, ?, 5, ?, ?, 1)');
  const isi = [['["magang"]', 'cocok', 'kirim', 'simpan'], ['["magang"]', 'boleh', 'kirim', 'tidak'], ['["magang","part-time"]', 'bukan', 'bukan', null], ['["magang"]', 'cocok', 'kembar', null], ['[]', 'boleh', 'kirim', null, 0], ['[]', 'boleh', 'kirim', null, 1], ...Array(6).fill(['["full-time"]', 'cocok', 'kirim', null])];
  isi.forEach(([j, n, st, kl, r = 0], i) => { s.run(i + 1, `s${i}`, `Kerja ${i + 1}# ${'panjang '.repeat(10)}`, 'PT '.repeat(20), j, `https://a.id/${'x'.repeat(400)}`, r); k.run(U, i + 1, n, 'alasan '.repeat(12), st, kl); });
  const no = (x) => [...JSON.stringify(x.data.components).matchAll(/Kerja (\d+)#/g)].map((m) => Number(m[1])), teks = (x) => JSON.stringify(x.data), semuaK = (c) => c.flatMap((x) => [x, ...semuaK(x.components || [])]);
  const aman = (x) => { const c = semuaK(x.data.components); assert.ok(c.length <= 40, String(c.length)); assert.ok(c.filter((y) => y.type === 10).map((y) => y.content).join('').length <= 4000); assert.equal(new Set(c.map((y) => y.custom_id).filter(Boolean)).size, c.filter((y) => y.custom_id).length); return x; };
  let x = aman(await d.klik({ custom_id: 'jk' })); assert.equal(x.type, 4); assert.equal(x.data.flags, 32768 | 64); assert.match(teks(x), /Magang \(3\)[\s\S]*Part-time \(1\)[\s\S]*Full-time \(6\)[\s\S]*Remote \(1\)[\s\S]*tidak disebut \(1\)/);
  x = aman(await d.klik({ custom_id: 'JJ:semua', values: ['magang'] })); assert.equal(x.type, 7); assert.deepEqual(no(x), [1, 2, 3]); assert.match(teks(x), /Disimpan[\s\S]*Dibuang[\s\S]*Nggak cocok/); assert.match(teks(x), new RegExp(String(0x95a5a6)));
  for (const [f, h] of [['cocok', [1]], ['boleh', [2]], ['bukan', [3]], ['simpan', [1]], ['tidak', [2]]]) assert.deepEqual(no(await d.klik({ custom_id: 'JF:magang', values: [f] })), h, f);
  assert.deepEqual(no(await d.klik({ custom_id: 'JJ:semua', values: ['remote'] })), [6]); assert.deepEqual(no(await d.klik({ custom_id: 'JJ:semua', values: ['lain'] })), [5]);
  x = aman(await d.klik({ custom_id: 'JJ:semua', values: ['full-time'] })); assert.deepEqual(no(x), [12, 11, 10, 9, 8]); assert.deepEqual(no(await d.klik({ custom_id: 'JH:full-time.semua.1' })), [7]);
  x = await d.klik({ custom_id: 'js:3:magang.simpan.0' }); assert.deepEqual(no(x), [1, 3]); x = await d.klik({ custom_id: 'jb:1:magang.tidak.0' }); assert.deepEqual(no(x), [1, 2]);
  assert.match(teks(await d.klik({ custom_id: 'JJ:semua', values: ['kontrak'] })), /Belum ada loker di sini/); assert.deepEqual(d.err(), []);
});
test('rekap: men-tag tiap putaran selesai kalau ada yang baru, dan tiap jam 7 pagi WIB', async () => {
  const { langkahRekap } = await import('../src/rekap.js'), env = lingkungan(), d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d);
  const wib = (hari, jam) => Date.UTC(2027, 0, hari, jam - 7, 5), db = env.DB.raw, rekap = () => d.pesan().filter((x) => /kali ini selesai|pagi! Ini rekapan/.test(x.b.content || '')).map((x) => x.b);
  db.prepare('UPDATE cari SET batch_selesai = 1, aktif_at = ?').run(wib(1, 9)); const selesai = (t) => db.prepare('UPDATE tugas SET terakhir = ?').run(t);
  const tambah = (id, nilai, st, at, klik = null) => { db.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, link, sumber, at) VALUES (?, ?, ?, 'PT [A]', '[\"magang\"]', 'x', ?, 'glints.com', ?)").run(id, `s${id}`, `Kerja ${id}`, `https://a.id/${id}`, at); db.prepare("INSERT INTO kiriman (user_id, loker_id, nilai, alasan, jarak, status, klik, at, lampu, cari_id) VALUES (?, ?, ?, ?, 5, ?, ?, ?, 'hijau', (SELECT MIN(id) FROM cari))").run(U, id, nilai, 'a', st, klik, at); db.prepare('UPDATE cari SET nilai_sampai = ?').run(id); };
  tambah(1, 'cocok', 'kirim', wib(1, 9) + 1, 'simpan'); tambah(2, 'boleh', 'kirim', wib(1, 9) + 2); tambah(3, 'bukan', 'bukan', wib(1, 9) + 3); tambah(4, 'cocok', 'kembar', wib(1, 9) + 3);
  selesai(1); await langkahRekap(env, wib(1, 10)); assert.equal(rekap().length, 0, 'pencarian belum selesai');
  selesai(wib(1, 10)); await langkahRekap(env, wib(1, 11)); await langkahRekap(env, wib(1, 11) + 60_000); assert.equal(rekap().length, 1);
  const r = rekap()[0]; assert.deepEqual(r.allowed_mentions, { parse: [], users: [U] }); assert.match(r.content, new RegExp(`<@${U}>[\\s\\S]*2 loker baru[\\s\\S]*2 hijau[\\s\\S]*1 cocok[\\s\\S]*1 masih[\\s\\S]*Magang 2[\\s\\S]*glints\\.com 2[\\s\\S]*1 nggak cocok, 1 kembar[\\s\\S]*1 disimpan[\\s\\S]*Kerja 1`));
  selesai(wib(1, 13)); await langkahRekap(env, wib(1, 14)); assert.equal(rekap().length, 1, 'tidak ada yang baru, tidak men-tag');
  tambah(5, 'cocok', 'kirim', wib(1, 20)); selesai(wib(1, 22)); await langkahRekap(env, wib(1, 23)); await langkahRekap(env, wib(2, 6)); assert.equal(rekap().length, 1, 'malam tidak men-tag');
  await langkahRekap(env, wib(2, 7)); await langkahRekap(env, wib(2, 8)); assert.equal(rekap().length, 2); assert.match(rekap()[1].content, /pagi![\s\S]*3 loker baru/);
  await langkahRekap(env, wib(3, 7)); assert.equal(rekap().length, 3); assert.match(rekap()[2].content, /Belum ada loker baru/); assert.deepEqual(d.err(), []);
  await d.klik({ custom_id: 'hapus!' }); assert.equal(db.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'rekap:%'").get().n, 0);
});
test('sumber bertambah: user aktif ikut dapat pencarian barunya', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d); const n = () => env.DB.raw.prepare('SELECT COUNT(*) n FROM cari_tugas').get().n, penuh = n();
  env.DB.raw.prepare("DELETE FROM tugas WHERE grup = 'tambahan'").run(); env.DB.raw.prepare('DELETE FROM cari_tugas WHERE tugas_id NOT IN (SELECT id FROM tugas)').run(); assert.ok(n() < penuh);
  await putaran(env); assert.equal(n(), penuh); assert.deepEqual(d.err(), []);
});
test('tanggal: diambil dari halaman loker, ditahan sampai dicek, yang lama dibuang', async () => {
  const { bacaJobPosting } = await import('../src/tanggal.js'), hari = 86400_000, iso = (n) => new Date(Date.now() - n * hari).toISOString();
  const html = (n, pt = 'PT Asli &amp; Co') => `<script type="application/ld+json">{"@type":"JobPosting","datePosted":"${iso(n)}","hiringOrganization":{"@type":"Organization","name":"${pt}"}}</script>`;
  assert.equal(bacaJobPosting(html(1)).perusahaan, 'PT Asli & Co'); assert.equal(bacaJobPosting(html(1) + html(3)), null, 'dua tanggal: tidak ditebak'); assert.equal(bacaJobPosting('<p>x</p>'), null);
  const isi = { a: html(2), b: html(60), c: '<p>tanpa tanggal</p>' }; let buka = 0;
  const env = lingkungan({ TAHAN_TANGGAL_MS: 600_000 }), d = dunia(env, { loker: () => [], fetch: (u) => { const k = u.match(/^https:\/\/kerja\.id\/(\w)$/)?.[1]; if (k) { buka++; return new Response(isi[k], { headers: { 'content-type': 'text/html' } }); } } });
  await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run(); env.DB.raw.prepare('UPDATE tugas SET terakhir = ?').run(Date.now());
  ['a', 'b', 'c'].forEach((k, i) => env.DB.raw.prepare("INSERT INTO loker (sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, link, sumber, at) VALUES (?, ?, '', '[\"magang\"]', 'Kab. Sleman', '34.04', -7.7, 110.35, ?, 'kerja.id', ?)").run(k, `Web Developer ${k}`, `https://kerja.id/${k}`, Date.now()));
  await putaran(env); assert.equal(lokerDi(d.pesan()).length, 0); await putaran(env); assert.equal(lokerDi(d.pesan()).length, 0, 'belum dicek, belum dikirim'); for (let i = 0; i < 4; i++) await putaran(env);
  assert.deepEqual(lokerDi(d.pesan()).sort(), ['Web Developer a · PT Asli & Co', 'Web Developer c · Perusahaan tidak disebut']); assert.equal(buka, 3, 'tiap loker dicek sekali');
  assert.match(JSON.stringify(d.pesan().map((x) => x.b)), /Diposting 2 hari lalu/); assert.match(JSON.stringify(d.pesan().map((x) => x.b)), /Tanggal tidak jelas/);
  assert.deepEqual(env.DB.raw.prepare('SELECT status FROM kiriman ORDER BY loker_id').all().map((x) => x.status), ['kirim', 'lama', 'kirim']); assert.deepEqual(d.err(), []);
});
test('halaman daftar yang belum terbuka penuh ditunda', async () => {
  let penuh = false, ai = 0; const url = 'https://id.jooble.org/lowongan-kerja-web/Jogja', env = lingkungan(), d = dunia(env, { fetch: (u, b, o, J) => { if (u.endsWith('/search')) return J({ results: [{ url, title: 'Loker', snippet: 'judul saja '.repeat(80) }] }); if (u.endsWith('/v1/fetch')) return J({ results: penuh ? [{ url: b.urls[0], content: 'isi lengkap '.repeat(100), acquired_at: '2026-12-20T00:00:00Z' }] : [] }); if (u.endsWith('/chat/completions') && b.messages[0].content.includes('mengambil lowongan')) { ai++; assert.match(b.messages[1].content, /diambil tanggal: 2026-12-20/); } } });
  await sampaiAktif(env, d); await putaran(env); assert.equal(ai, 0); assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM halaman WHERE daftar = 1').get().n, 0); penuh = true; await putaran(env); assert.equal(ai, 1); assert.deepEqual(d.err(), []);
});
test('akun Instagram bukan profesional: kembali ke jalan tanpa akun, tidak diulang tiap menit', async () => {
  let coba = 0; const env = lingkungan({ IG_TOKEN: 'x', IG_ID: '1' }), d = dunia(env, { loker: () => [], fetch: (u, b, o, J) => { if (u.startsWith('https://graph.facebook.com/')) { if (decodeURIComponent(u).includes('(magangjogja.id)')) coba++; return J({ error: { code: 110 } }, 400); } if (u.endsWith('/v1/fetch')) return J({ results: b.urls.map((url) => ({ url, content: 'postingan '.repeat(60) })) }); if (u.endsWith('/chat/completions') && b.messages[0].content.includes('memeriksa apakah sebuah akun')) return J({ choices: [{ message: { content: JSON.stringify({ isi: true, terakhir: hariIni(), tanda: ['diminta bayar'] }) } }] }); } });
  await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run(); env.DB.raw.prepare('UPDATE tugas SET terakhir = ?').run(Date.now()); for (let i = 0; i < 14; i++) await putaran(env);
  const c = JSON.parse(env.DB.raw.prepare("SELECT v FROM meta WHERE k = 'akun'").get().v)['https://www.instagram.com/magangjogja.id/']; assert.equal(c.status, 'bahaya'); assert.equal(c.jalur, 'web'); assert.equal(coba, 1); assert.deepEqual(d.err(), []);
});
test('ulang dari awal: pesan bot dihapus, riwayat kosong, lalu cari magang saja', async () => {
  let isi = []; const env = lingkungan(), d = dunia(env, { loker: () => [], fetch: (u, b, o, J) => {
    if (o.method === 'DELETE' && /channels\/\d+$/.test(u)) return J({}, 403); // tanpa izin hapus thread
    if (o.method === 'DELETE' && u.includes('/messages/')) { isi = isi.filter((p) => p.id !== u.split('/').at(-1)); return new Response(null, { status: 204 }); }
    if (u.includes('/messages?limit=100')) { const x = BigInt(new URL(u).searchParams.get('before') || '9999999999999999999'); return J(isi.filter((p) => BigInt(p.id) < x).slice(0, 100)); } } });
  await sampaiAktif(env, d); await putaran(env); const db = env.DB.raw, t0 = db.prepare('SELECT * FROM user').get();
  db.prepare("UPDATE user SET jenis = '[\"full-time\"]'").run(); db.prepare("INSERT INTO kiriman (user_id, loker_id, nilai, status, klik, at) VALUES (?, 5, 'cocok', 'kirim', 'simpan', 1)").run(U);
  isi = Array.from({ length: 60 }, (_, i) => ({ id: String(1000 - i), type: 0, author: { id: '1' } })); isi.push({ id: '20', type: 0, author: { id: U } }, { id: '19', type: 1, author: { id: '1' } });
  assert.match(JSON.stringify((await d.klik({ custom_id: 'atur' })).data), /Ulang dari awal/); assert.match((await d.klik({ custom_id: 'reset' })).data.content, /permanen/); assert.equal(db.prepare('SELECT COUNT(*) n FROM kiriman').get().n, 1, 'belum dikonfirmasi');
  const r = await d.klik({ custom_id: 'reset!' }); assert.equal(r.type, 7); assert.equal(db.prepare('SELECT COUNT(*) n FROM kiriman').get().n, 0); assert.ok(db.prepare('SELECT cv FROM user').get().cv);
  await putaran(env); assert.equal(isi.length, 62 - 35); await putaran(env); assert.deepEqual(isi.map((p) => p.id), ['20', '19'], 'pesan user dan sistem tetap ada');
  assert.match(JSON.stringify((await d.klik({ custom_id: 'uj', values: ['magang'] })).data), /"value":"magang","default":true/); await d.klik({ custom_id: 'pas' });
  const u = db.prepare('SELECT * FROM user').get(); assert.equal(u.status, 'aktif'); assert.equal(u.jenis, '["magang"]'); assert.ok(db.prepare('SELECT posisi FROM tugas').all().every((x) => x.posisi.startsWith('magang ')));
  const s = db.prepare("INSERT INTO loker (sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, tanggal, link, sumber, at) VALUES (?, ?, 'PT A', ?, 'Kab. Sleman', '34.04', -7.7, 110.35, ?, 'https://a.id/1', 'a.id', 1)");
  [['Web Developer Intern', '["full-time"]'], ['Web Developer', '["full-time"]'], ['Web Programmer', '[]'], ['Magang Web', '["magang"]']].forEach(([j, k], i) => s.run(`z${i}`, j, k, Date.now()));
  for (let i = 0; i < 30; i++) await putaran(env); assert.deepEqual(lokerDi(d.pesan()).sort(), ['Magang Web · PT A', 'Web Developer Intern · PT A']); assert.deepEqual(d.err(), []);
});
const PINDAH = async (periksa, atur = {}) => {
  const env = lingkungan(), d = dunia(env, { loker: () => [], periksa, ...atur }); await sampaiAktif(env, d); env.DB.raw.prepare('UPDATE cari SET batch_selesai = 1').run();
  const s = env.DB.raw.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, tanggal, link, sumber, at) VALUES (?, ?, 'Web Developer', ?, '[\"magang\"]', 'Kab. Sleman', '34.04', -7.7, 110.35, ?, ?, 'a.id', 1)");
  ['Aman', 'Ragu', 'Palsu'].forEach((p, i) => s.run(i + 1, `s${i}`, `PT ${p}`, Date.now(), `https://a.id/${i}`)); for (let i = 0; i < 3; i++) await putaran(env);
  const db = env.DB.raw, utas = {}; for (const x of db.prepare('SELECT * FROM utas_cari').all()) utas[x.lampu] = x.thread_id;
  return { env, d, db, utas, di: (l) => d.pesan().filter((x) => x.u.includes(`/channels/${utas[l]}/`)), lampu: (id) => db.prepare('SELECT lampu, klik FROM kiriman WHERE loker_id = ?').get(id) };
};
const tigaWarna = (isi) => ({ cek: isi.split(/^Loker \d+$/m).slice(1).map((t, i) => ({ i, nyata: !/Ragu/.test(t), bukti: 0, tanda: /Palsu/.test(t) ? [{ k: 'bayar', kutip: 'isi halaman loker' }] : [] })) });
test('tiga thread: tiap loker masuk thread sesuai lampunya, dibuka dengan cara pakai', async () => {
  const { d, db, di, lampu, utas } = await PINDAH(tigaWarna); assert.deepEqual(d.err(), []); assert.equal(new Set(Object.values(utas)).size, 3);
  assert.equal(d.log.filter((x) => x.u.endsWith('/threads')).length, 3);
  for (const [l, id, nama] of [['hijau', 1, 'Aman'], ['kuning', 2, 'Ragu'], ['merah', 3, 'Palsu']]) { assert.match(JSON.stringify(di(l)[0].b), /Cara (pakai|ngecek)/); assert.deepEqual(lokerDi(di(l)), [`Web Developer · PT ${nama}`]); assert.equal(lampu(id).lampu, l); }
  assert.match(JSON.stringify(di('merah').at(-1).b), /Pelamar diminta bayar/); assert.equal(db.prepare("SELECT COUNT(*) n FROM cek WHERE teks != ''").get().n, 0, 'teks halaman dihapus');
});
test('pindah ke hijau dan lapor scam: sekali saja, kartu lama diganti keterangan', async () => {
  const { d, di, lampu, utas, db } = await PINDAH(tigaWarna);
  let r = await d.klik({ custom_id: 'gh:3' }, { message: { flags: 0, embeds: [{ title: 'x' }] } }); assert.equal(r.type, 7); assert.match(r.data.content, new RegExp(`dipindah ke <#${utas.hijau}>`)); assert.deepEqual(r.data.components, []);
  assert.deepEqual({ ...lampu(3) }, { lampu: 'hijau', klik: 'simpan' }); assert.match(JSON.stringify(di('hijau').at(-1).b), /Kamu yang mindahin[\s\S]*Pelamar diminta bayar/);
  const n = d.pesan().length; r = await d.klik({ custom_id: 'gh:3' }, { message: { flags: 0 } }); assert.match(r.data.content, /sudah ada di/); assert.equal(d.pesan().length, n);
  await d.klik({ custom_id: 'lp:1' }, { message: { flags: 0 } }); assert.equal(lampu(1).lampu, 'merah'); assert.match(JSON.stringify(di('merah').at(-1).b), /Kamu laporkan/); assert.equal(db.prepare('SELECT lampu FROM cek WHERE loker_id = 1').get().lampu, 'kuning');
  assert.match((await d.klik({ custom_id: 'gh:99' }, { message: {} })).data.content, /bukan dari pencarianmu/); assert.deepEqual(d.err(), []);
});
test('pindah gagal terkirim: kartunya dikembalikan', async () => {
  let rusak = false; const { d, lampu } = await PINDAH(tigaWarna, { fetch: (u, b, o, J) => (rusak && /channels\/\d+\/messages$/.test(u) ? J({}, 500) : null) }); rusak = true;
  await d.klik({ custom_id: 'gh:2' }, { message: { flags: 0, content: '', embeds: [{ title: 'asli' }], components: [{ type: 1 }] } }); assert.deepEqual({ ...lampu(2) }, { lampu: 'kuning', klik: null }); assert.deepEqual(d.balasan().embeds, [{ title: 'asli' }]);
});
test('dua pencarian yang terlanjur campur dipisah: thread lama jadi milik yang pertama', async () => {
  const isi = { 7001: [], 7002: [], 7003: [] }, env = lingkungan(), d = dunia(env, { loker: () => [], fetch: (u, b, o, J) => { const c = u.match(/channels\/(\d+)\/messages/)?.[1]; if (o.method === 'DELETE' && isi[c]) { isi[c] = isi[c].filter((p) => p.id !== u.split('/').at(-1)); return new Response(null, { status: 204 }); } if (u.includes('/messages?limit=100')) return J(isi[c] || []); } });
  await sampaiAktif(env, d); const db = env.DB.raw;
  // Kondisi versi sebelumnya: dua pencarian, satu set thread.
  db.exec("DELETE FROM cari; DELETE FROM cari_tugas; DROP TABLE utas_cari; ALTER TABLE cari DROP COLUMN no; UPDATE meta SET v = '3' WHERE k = 'skema'; CREATE TABLE utas (user_id TEXT NOT NULL, lampu TEXT NOT NULL, thread_id TEXT NOT NULL, panduan INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, lampu)) WITHOUT ROWID");
  [['hijau', '7001'], ['kuning', '7002'], ['merah', '7003']].forEach((x) => db.prepare('INSERT INTO utas VALUES (?, ?, ?, 1)').run(U, ...x));
  [['Full Stack Developer Intern', 11], ['Staf Administrasi', 12]].forEach(([p, id]) => db.prepare("INSERT INTO cari (id, user_id, posisi, skill, label, kode, lat, lon, jenis, umur, aktif_at) VALUES (?, ?, ?, '[]', 'Gamping, Kab. Sleman', '34.04.01', -7.7, 110.3, '[\"magang\"]', 7, 1)").run(id, U, JSON.stringify([p])));
  const l = db.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, kode_kab, link, sumber, tanggal, at) VALUES (?, ?, ?, ?, '[]', 'x', '34.04', 'https://a.id/1', 'a.id', ?, 1)"), k = db.prepare("INSERT INTO kiriman (user_id, loker_id, nilai, status, lampu, cari_id, at) VALUES (?, ?, 'cocok', 'kirim', 'hijau', ?, 1)"); [[1, 11], [2, 12]].forEach(([i, c]) => { l.run(i, `q${i}`, `Kerja ${i}`, `PT ${i}`, Date.now()); k.run(U, i, c); });
  const p = (id, content, kartu) => ({ id, type: 0, author: { id: '1' }, content, components: kartu ? [{ type: 1, components: [{ type: 2, custom_id: `s:${kartu}` }] }] : [] });
  isi[7001] = [p('1', '', 0), p('2', 'Siap <@5>, aku mulai nyari **Full Stack Developer Intern**'), p('3', 'Siap <@5>, aku mulai nyari **Staf Administrasi** di'), p('4', '', 1), p('5', '', 2), { ...p('6', 'Siap <@5> Staf Administrasi'), author: { id: U } }];
  const { siapkan } = await import('../src/db.js'), lagi = { ...env, DB: { ...env.DB } }; await siapkan(lagi); const n = d.log.length; for (let i = 0; i < 4; i++) await putaran(lagi); assert.deepEqual(d.err(), []);
  assert.deepEqual(d.log.slice(n).filter((x) => x.u.endsWith('/threads')).map((x) => x.b.name), ['🟢 2 · Staf Administrasi', '🟡 2 · Staf Administrasi', '🔴 2 · Staf Administrasi']);
  assert.deepEqual(isi[7001].map((x) => x.id), ['1', '2', '4', '6'], 'yang milik pencarian pertama dan pesan user tetap ada'); assert.equal(d.log.find((x) => x.m === 'PATCH' && x.u.endsWith('/7001')).b.name, '🟢 1 · Full Stack Developer Intern');
  const baru = db.prepare("SELECT thread_id t FROM utas_cari WHERE cari_id = 12 AND lampu = 'hijau'").get().t, kirim = d.log.slice(n).filter((x) => /\/messages$/.test(x.u) && x.m === 'POST'); assert.deepEqual(lokerDi(kirim), ['Kerja 2 · PT 2']); assert.ok(kirim.find((x) => lokerDi([x]).length).u.includes(`/${baru}/`));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cari_tugas WHERE cari_id = 12').get().n, 30); assert.equal(db.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'pisah:%'").get().n, 0);
});
test('AI pemeriksa mati: tiga kali gagal masuk kuning, tidak hilang', async () => {
  const { env, d, di, lampu } = await PINDAH(() => ({ cek: [] })); for (let i = 0; i < 3; i++) await putaran(env); assert.equal(lampu(1).lampu, 'kuning'); assert.equal(lokerDi(di('kuning')).length, 3); assert.match(JSON.stringify(di('kuning').at(-1).b), /Belum sempat dicek/);
});
test('banyak pencarian: dibandingkan dulu, ditambah tanpa mengganggu yang lama, maksimal 5', async () => {
  let kota = 'Gamping'; const env = lingkungan(), db = env.DB.raw, d = dunia(env, { loker: () => [], profil: (x) => ({ posisi: [x.match(/dicari: (\w+)/)?.[1] || 'Web Developer'], skill: ['x'], pengalaman: '', kurang: [], kecamatan: kota, kabupaten: 'Sleman' }) });
  await sampaiAktif(env, d); const cari = () => db.prepare('SELECT * FROM cari ORDER BY id').all().map((x) => ({ ...x })), awal = cari(); assert.equal(awal.length, 1); assert.equal((await d.klik({ custom_id: 'pas' })).data.content.includes('sama persis'), true);
  const isi = async (posisi) => { await d.kirimForm({ posisi, lokasi: 'Sleman' }); await putaran(env); };
  await isi('admin'); assert.deepEqual(d.err(), []); assert.match(d.balasan().content, /punya 1 pencarian[\s\S]*Web Developer[\s\S]*nomor 2[\s\S]*admin/); assert.equal(cari().length, 1);
  const r = await d.klik({ custom_id: 'umur', values: ['3'] }); assert.match(r.data.content, /7 hari terakhir[\s\S]*nomor 2[\s\S]*3 hari terakhir/); assert.equal(cari()[0].umur, 7);
  await d.klik({ custom_id: 'tetap' }); assert.equal(cari().length, 1); assert.match((await d.klik({ custom_id: 'pas' })).data.content, /sudah kuproses/); assert.equal(cari().length, 1);
  await isi('admin'); await d.klik({ custom_id: 'pas' }); await d.klik({ custom_id: 'pas' }); assert.deepEqual(cari().map((x) => x.posisi), ['["Web Developer"]', '["admin"]']); assert.equal(cari()[0].aktif_at, awal[0].aktif_at); assert.match(d.pesan().at(-1).b.content, /mulai sekitar \d+ menit lagi/);
  for (const p of ['kasir', 'barista', 'driver']) { await isi(p); await d.klik({ custom_id: 'pas' }); } assert.equal(cari().length, 5); { const t = d.log.filter((x) => x.u.endsWith('/threads')).map((x) => x.b.name); assert.equal(new Set(t).size, 15); assert.equal(t[0], '🟢 1 · Web Developer'); assert.equal(t[3], '🟢 2 · admin'); }
  for (const k of ['ubah', 'mulai:']) { const x = await d.klik({ custom_id: k }); assert.equal(x.type, 4); assert.match(x.data.content, /maksimalnya/); }
  const atur = await d.klik({ custom_id: 'atur' }); assert.match(atur.data.content, /5 dari 5/); assert.ok(atur.data.content.length <= 2000);
  const id = cari()[1].id; await d.klik({ custom_id: 'henti', values: [String(id)] }); assert.equal(cari().length, 4); assert.equal(db.prepare('SELECT COUNT(*) n FROM cari_tugas WHERE cari_id = ?').get(id).n, 0); assert.equal((await d.klik({ custom_id: 'ubah' })).type, 9);
  await d.klik({ custom_id: 'henti', values: [String(cari()[0].id)] }, { member: { user: { id: '777777' }, permissions: '8' } }); assert.equal(cari().length, 4, 'milik orang lain aman'); assert.deepEqual(d.err(), []);
});
test('dua pencarian: satu per satu, kartunya bertanda, dan yang ditolak satu masih bisa cocok untuk yang lain', async () => {
  const env = lingkungan(), db = env.DB.raw, d = dunia(env, { loker: () => [], profil: (x) => ({ posisi: [/admin/.test(x) ? 'admin' : 'Web Developer'], skill: [], pengalaman: '', kurang: [], kecamatan: 'Gamping', kabupaten: 'Sleman' }),
    fetch: (u, b, o, J) => { if (u.endsWith('/chat/completions') && /Posisi dicari/.test(b.messages[1].content)) { const t = b.messages[1].content, a = /Posisi dicari: admin/.test(t); return J({ choices: [{ message: { content: JSON.stringify({ nilai: t.split('===')[1].trim().split('\n').map((x, i) => ({ i, n: /Admin/.test(x) === a ? 'cocok' : 'bukan', a: 'x' })) }) } }] }); } } });
  await sampaiAktif(env, d); await d.kirimForm({ posisi: 'admin' }); await putaran(env); await d.klik({ custom_id: 'pas' });
  const s = db.prepare("INSERT INTO loker (id, sidik, judul, perusahaan, jenis, kota, kode_kab, lat, lon, tanggal, link, sumber, at) VALUES (?, ?, ?, 'PT Maju', '[\"magang\"]', 'Kab. Sleman', '34.04', -7.7, 110.35, ?, ?, 'a.id', 1)"); ['Admin Kantor', 'Web Developer'].forEach((j, i) => s.run(i + 1, `s${i}`, j, Date.now(), `https://a.id/${i}`));
  const sisa = () => db.prepare("SELECT c.posisi p, SUM(t.terakhir = 0) n FROM cari_tugas x JOIN cari c ON c.id = x.cari_id JOIN tugas t ON t.id = x.tugas_id GROUP BY c.id ORDER BY c.id").all().map((x) => x.n), penuh = sisa()[1]; let i = 0;
  while (sisa()[0] && i++ < 40) { if (sisa()[0] >= 4) assert.equal(sisa()[1], penuh, 'yang kedua menunggu giliran'); await putaran(env); } for (let k = 0; k < 30; k++) await putaran(env); assert.deepEqual(sisa(), [0, 0]);
  const p = JSON.stringify(d.pesan().map((x) => x.b)); const milik = (no) => db.prepare("SELECT thread_id t FROM utas_cari u JOIN cari c ON c.id = u.cari_id WHERE c.no = ?").all(no).map((x) => x.t), isi = (no) => d.pesan().filter((x) => milik(no).some((t) => x.u.includes(`/${t}/`))); assert.deepEqual(lokerDi(isi(1)), ['Web Developer · PT Maju']); assert.deepEqual(lokerDi(isi(2)), ['Admin Kantor · PT Maju']); assert.ok(p.length); assert.equal(lokerDi(d.pesan()).length, 2); assert.deepEqual(d.err(), []);
});
test('balasan pribadi tidak menumpuk, yang masih dipakai tidak terhapus', async () => {
  const env = lingkungan(), d = dunia(env, { loker: () => [] }), hapus = () => d.log.filter((x) => x.m === 'DELETE' && x.u.includes('/webhooks/')).map((x) => x.u.split('/').at(-3)); await sampaiAktif(env, d);
  env.DB.raw.prepare("DELETE FROM meta WHERE k LIKE 'balas:%'").run(); const n = hapus().length;
  await d.klik({ custom_id: 'cv' }, { token: 'a' }); await d.klik({ custom_id: 'ls:0' }, { token: 'b' }); assert.deepEqual(hapus().slice(n), ['a']);
  await d.klik({ custom_id: 'jeda' }, { token: 'c', message: { id: '1', flags: 64 } }); await d.kirimForm({ posisi: 'kasir' }); const m = hapus().length; await d.klik({ custom_id: 'cv' }, { token: 'e' }); assert.ok(!hapus().slice(m).includes('tok'), 'yang sedang dibaca aman');
  await putaran(env); const k = hapus().length; await d.klik({ custom_id: 'lb:0' }, { token: 'f' }); assert.equal(hapus().length, k, 'pilihan belum dijawab, tidak dihapus');
  await d.klik({ custom_id: 'hapus!' }, { token: 'z', message: { id: '9', flags: 64 } }); assert.equal(hapus().at(-1), 'z'); assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'balas:%'").get().n, 0); assert.deepEqual(d.err(), []);
});
test('ulang dari awal: thread semua pencarian dihapus, lalu mulai lagi dengan thread baru', async () => {
  const env = lingkungan(), db = env.DB.raw, d = dunia(env, { loker: () => [] }); await sampaiAktif(env, d); const lama = db.prepare('SELECT thread_id t FROM utas_cari').all().map((x) => x.t);
  await d.klik({ custom_id: 'reset!' }); await putaran(env); assert.deepEqual(d.log.filter((x) => x.m === 'DELETE' && /channels\/\d+$/.test(x.u)).map((x) => x.u.split('/').at(-1)), lama); assert.equal(db.prepare("SELECT COUNT(*) n FROM meta WHERE k LIKE 'ulang:%'").get().n, 0);
  await d.klik({ custom_id: 'pas' }); assert.equal(db.prepare('SELECT COUNT(*) n FROM utas_cari WHERE panduan = 1').get().n, 3); assert.ok(db.prepare('SELECT thread_id t FROM utas_cari').all().every((x) => !lama.includes(x.t))); assert.deepEqual(d.err(), []);
});
test('hentikan satu: thread-nya ditutup, lokernya masih bisa dibuka', async () => {
  const { d, db, utas } = await PINDAH(tigaWarna); await d.klik({ custom_id: 'henti', values: [String(db.prepare('SELECT id FROM cari').get().id)] }); assert.equal(db.prepare('SELECT COUNT(*) n FROM cari').get().n, 0);
  assert.deepEqual(d.log.filter((x) => x.b?.archived === true).map((x) => x.u.split('/').at(-1)).sort(), Object.values(utas).sort()); assert.equal(db.prepare("SELECT COUNT(*) n FROM kiriman WHERE status = 'kirim'").get().n, 3);
  await d.klik({ custom_id: 'gh:2' }, { message: { flags: 0 } }); assert.equal(db.prepare('SELECT lampu l FROM kiriman WHERE loker_id = 2').get().l, 'hijau'); assert.deepEqual(d.err(), []);
});
