import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, sign } from 'node:crypto';
export function d1() {
  const db = new DatabaseSync(':memory:'); let antre = Promise.resolve(); // D1 mengantrekan batch
  const buat = (sql, isi = []) => ({
    sql, bind: (...x) => buat(sql, x),
    args() { if (isi.some((v) => v === undefined)) throw new Error(`D1_TYPE_ERROR undefined: ${sql}`); return isi.map((v) => (typeof v === 'boolean' ? Number(v) : v)); },
    async first() { return db.prepare(sql).get(...this.args()) ?? null; },
    async all() { return { results: db.prepare(sql).all(...this.args()) }; },
    async run() { const r = db.prepare(sql).run(...this.args()); return { meta: { changes: Number(r.changes) } }; },
  });
  return { raw: db, prepare: buat, batch(l) { const kerja = antre.then(() => this.jalankan(l)); antre = kerja.catch(() => {}); return kerja; }, async jalankan(l) { db.exec('BEGIN'); try { const o = []; for (const s of l) o.push(await s.run()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
export const PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
export const tanda = (isi, waktu = '1798300000') => new Request('https://x/interactions', { method: 'POST', body: isi, headers: { 'x-signature-ed25519': sign(null, Buffer.from(waktu + isi), privateKey).toString('hex'), 'x-signature-timestamp': waktu } });
export const G = '100000', C = '200000';
export function lingkungan(lebih = {}) {
  return { DB: d1(), PUBLIC_KEY, APP_ID: '1', ALAMAT: 'https://w.test', GUILD_ID: G, CHANNEL_ID: C, AI_BASE_URL: 'https://ai.test/v1', AI_MODEL: 'm', MAX_KEENABLE: '3000', BETA_BUKA: '0', MAX_USER: '20', DISCORD_TOKEN: 'bot-rahasia', KEENABLE_API_KEY: 'k', AI_API_KEY: 'a',
    CV_KEY: Buffer.alloc(32, 7).toString('base64'), JEDA_AI_MS: 1, JEDA_KEENABLE_MS: 0, JEDA_BROWSER_MS: 1, TAHAN_TANGGAL_MS: 0, JEDA_HAPUS_MS: 1,
    AI: { toMarkdown: async () => ({ format: 'markdown', data: '# cv.pdf\n## Contents\n### Page 1\nBudi, budi@contoh.test, 0800-0000-0000, NIK 0000000000000000. Mahasiswa informatika, bisa React, PHP, MySQL, pernah bikin web toko mebel dan dashboard penjualan.' }) }, ...lebih };
}
