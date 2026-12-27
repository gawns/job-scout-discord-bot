// Jatah harian D1: query berat harus lewat index, dan user diberi tahu kapan bot nyala lagi.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { siapkan } from '../src/db.js';
import { langkahTanggal } from '../src/tanggal.js';
import { langkahPeriksa } from '../src/lampu.js';
import { lingkungan, tanda, G, C } from './bantu.js';

test('kiriman dicari per loker lewat index, juga di database lama', async () => {
  const env = lingkungan(); await siapkan(env);
  env.DB.raw.exec("DROP INDEX kiriman_loker; DELETE FROM meta WHERE k = 'index_loker'"); // keadaan database yang sekarang
  const lagi = { ...env, DB: { ...env.DB } }; await siapkan(lagi);
  const sql = [], asli = lagi.DB.prepare; lagi.DB.prepare = (s) => { sql.push(s); return asli(s); };
  await langkahTanggal(lagi); await langkahPeriksa(lagi);
  const berat = sql.filter((s) => s.includes('k.loker_id = l.id')); assert.equal(berat.length, 2);
  for (const s of berat) {
    const cari = env.DB.raw.prepare(`EXPLAIN QUERY PLAN ${s}`).all().map((x) => x.detail).filter((d) => /\bk\b/.test(d));
    assert.ok(cari.length && cari.every((d) => d.includes('kiriman_loker (loker_id=? AND status=?)')), cari.join('; '));
  }
});

const klik = async (pesan) => {
  const env = lingkungan(), rusak = () => { throw new Error(pesan); };
  env.DB = { prepare: () => ({ bind() { return this; }, first: async () => rusak(), all: async () => rusak(), run: async () => rusak() }), batch: async () => rusak() };
  const isi = JSON.stringify({ type: 3, guild_id: G, channel_id: C, token: 't', member: { user: { id: '12345' }, permissions: '8' }, data: { custom_id: 'jk' } });
  return (await (await worker.fetch(tanda(isi), env, { waitUntil() {} })).json()).data.content;
};
test('jatah harian habis: pesannya menyebut jam nyala lagi', async () => {
  assert.match(await klik("D1_ERROR: Your account has exceeded D1's free tier daily row read limit. Upgrade to a paid plan"), /jam 7 pagi/);
  assert.match(await klik('D1_ERROR: lainnya'), /lagi ada gangguan/);
});
