import test from 'node:test'; import assert from 'node:assert/strict';
import { putuskan, bacaKontak } from '../src/lampu.js'; import { mintaUang, rapikanLoker } from '../src/saring.js'; import { CONTOH } from '../src/contoh-scam.js';
import { tandaiPindah, pesanBanyak } from '../src/discord.js'; import { pesanPanduan } from '../src/utas.js';

const L = (x = {}) => ({ judul: 'Admin', perusahaan: 'PT Maju Jaya', gaji: '', syarat: '', teks: 'Kantor di Sleman. Bawa uang seragam 200 ribu.', sumber: 'lokerjogja.id', tanda: [], kontak: [], ...x });
const H = [{ u: 'https://majujaya.co.id/', j: 'PT Maju Jaya', s: 'Pabrik di Sleman' }], AI = (x = {}) => ({ nyata: true, bukti: 0, tanda: [], ...x });
test('lampu: hijau butuh bukti, kuning kalau kurang, merah butuh kutipan', () => {
  assert.equal(putuskan(L(), H, AI()).lampu, 'hijau'); assert.match(putuskan(L(), H, AI()).alasan, /majujaya\.co\.id/);
  assert.equal(putuskan(L(), H, AI({ bukti: 5 })).lampu, 'kuning', 'nomor bukti ngawur');
  assert.equal(putuskan(L(), [{ u: 'https://x.id', j: 'PT Lain', s: 'beda' }], AI()).lampu, 'kuning', 'nama tidak ada di hasil');
  assert.equal(putuskan(L({ sumber: 'majujaya.co.id' }), H, AI()).lampu, 'kuning', 'bukti dari situs lokernya sendiri tidak dihitung');
  assert.equal(putuskan(L({ perusahaan: '' }), [], AI()).lampu, 'kuning');
  assert.equal(putuskan(L({ teks: '' }), H, AI()).lampu, 'kuning'); assert.equal(putuskan(L({ teks: '', sumber: 'id.jobstreet.com' }), H, AI()).lampu, 'hijau');
  assert.equal(putuskan(L(), H, AI({ tanda: [{ k: 'bayar', kutip: 'uang seragam 200 ribu' }] })).lampu, 'merah');
  assert.equal(putuskan(L(), H, AI({ tanda: [{ k: 'bayar', kutip: 'transfer dulu ya kak' }] })).lampu, 'kuning', 'kutipan karangan AI tidak jadi tuduhan');
  assert.equal(putuskan(L({ tanda: ['bayar'] }), H, AI()).lampu, 'merah'); assert.equal(putuskan(L({ tanda: ['nomor_banyak'] }), H, AI()).lampu, 'kuning');
  assert.equal(putuskan(L(), H, null).lampu, 'kuning');
});
test('himbauan penipuan bukan permintaan uang, tapi yang minta uang ketahuan', () => {
  for (const t of ['Waspada penipuan yang meminta biaya pendaftaran', 'Hati-hati oknum minta transfer uang administrasi', 'Jangan pernah bayar biaya training']) assert.equal(mintaUang(t), false, t);
  for (const t of ['Biaya pendaftaran 150rb', 'Jangan lupa transfer biaya pendaftaran']) assert.equal(mintaUang(t), true, t);
  const hal = { url: 'https://a.id/1', teks: 'Biaya pendaftaran 150rb', daftar: false }; assert.deepEqual(rapikanLoker({ judul: 'Kasir', kota: 'Sleman' }, hal).tanda, ['biaya_halaman']);
  assert.equal(rapikanLoker({ judul: 'Admin judi online', kota: 'Sleman' }, hal), null);
});
test('kontak, contoh nyata, dan panduan', () => {
  assert.deepEqual(bacaKontak('hrd@maju.co.id atau WA 0812-3456-7890 / +62 812 3456 7890'), ['mail:maju.co.id', 'wa:081234567890']);
  assert.equal(CONTOH.length, 18); for (const c of CONTOH) { assert.match(c.bukti, /^https:\/\//); assert.ok(c.judul && c.teks.length > 60, c.nama); assert.doesNotMatch(JSON.stringify(c), /08\d{8}/); }
  const t = { hijau: '1', kuning: '2', merah: '3' }; for (const l of Object.keys(t)) assert.ok(JSON.stringify(pesanPanduan(l, t, { no: 1, posisi: ['Kasir'], label: 'Sleman' })).length < 4000);
});
test('batas Discord: 5 kartu kuning dengan 4 tombol, dan kartu yang dipindah', () => {
  const l = (n) => ({ loker_id: n, judul: `Kerja ${n} ${'panjang '.repeat(10)}`, perusahaan: 'PT '.repeat(20), jenis: '["magang"]', nilai: 'cocok', alasan: 'alasan '.repeat(11), lampu: 'kuning', asal: 'kuning', cek: 'x'.repeat(160), link: `https://a.id/${'x'.repeat(450)}`, kota: 'Sleman', alamat: 'Jl. '.repeat(30), sumber: 'a.id' });
  const p = pesanBanyak([1, 2, 3, 4, 5].map(l), 'judul'), semua = (c) => c.flatMap((x) => [x, ...semua(x.components || [])]), k = semua(p.components);
  assert.ok(k.length <= 40, String(k.length)); assert.ok(k.filter((x) => x.type === 10).map((x) => x.content).join('').length <= 4000);
  const q = tandaiPindah(p, 1, 'Kerja 1', '9'); assert.doesNotMatch(JSON.stringify(q), /"gh:1"/); assert.match(JSON.stringify(q), /"gh:2"/); assert.match(JSON.stringify(q), /dipindah ke <#9>/);
});
