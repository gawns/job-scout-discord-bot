import test from 'node:test'; import assert from 'node:assert/strict';
import { berbahaya, rapikanLoker, lolos, samarkan, cekLink, HARI, sidik } from '../src/saring.js';
import { cariKab, cariKecamatan, wilayahCari, jarakKm } from '../src/wilayah.js';
import { petunjuk, soalUjian, KAMUS } from '../src/kamus.js';
import { kueri, halamanDaftar } from '../src/sumber.js';
import { maps, kartu } from '../src/discord.js';
const kini = Date.parse('2026-12-27T00:00:00Z');
const hal = { url: 'https://loker.id/a', teks: 'Kasir di Sleman', daftar: false, tanggal: '2026-12-26' };
const u = { lat: -7.79, lon: 110.32, kode: '34.04.01', umur: 7, jenis: ['part-time'], min_gaji: 0, pemula: 0 };
const L = (x = {}) => ({ judul: 'Kasir', jenis: ['part-time'], lat: -7.886, lon: 110.328, kode_kab: '34.02', remote: 0, tanggal: kini - HARI, gaji_max: null, tahun: null, ...x });

test('penipuan dibuang, "tanpa biaya" tidak salah tangkap', () => {
  for (const t of ['Biaya pendaftaran 150rb', 'transfer uang seragam dulu', 'Admin judi online', 'wajib bayar uang training']) assert.ok(berbahaya(t), t);
  for (const t of ['Tidak dipungut biaya pendaftaran', 'Rekrutmen gratis, tanpa biaya administrasi', 'Kasir toko, menerima pembayaran', 'Admin pembayaran', 'Biaya training ditanggung perusahaan', 'Bersedia training']) assert.equal(berbahaya(t), '', t);
});
test('wilayah: alias, kecamatan, dan 100 km', () => {
  assert.equal(cariKab('Yogyakarta, DI Yogyakarta').nama, 'Kota Yogyakarta'); assert.equal(cariKab('Jogja').nama, 'Kota Yogyakarta'); assert.equal(cariKab('Kab. Sleman, DI Yogyakarta').nama, 'Kab. Sleman'); assert.equal(cariKab('Solo').nama, 'Kota Surakarta');
  assert.equal(cariKab('Jawa Tengah'), null);
  assert.equal(cariKecamatan('Gamping', 'Sleman').label, 'Gamping, Kab. Sleman'); assert.equal(cariKecamatan('Entah', 'Sleman').label, 'Kab. Sleman'); assert.equal(cariKecamatan('.*', ''), null);
  const w = wilayahCari(u).flatMap((x) => x.kota); for (const k of ['Sleman', 'Bantul', 'Magelang', 'Yogyakarta']) assert.ok(w.includes(k), k);
  assert.ok(!w.includes('Jepara')); assert.ok(jarakKm(u, cariKab('Magelang')) < 60);
  assert.deepEqual(wilayahCari(cariKab('DKI Jakarta'))[0].kota, ['Jakarta Pusat']);
});
test('rapikan loker', () => {
  const l = rapikanLoker({ judul: 'Kasir', perusahaan: 'PT Toko', kota: 'Sleman', jenis: ['Paruh Waktu'], gaji: '-', tanggal: '', link: 'https://jahat.test/x' }, hal, kini);
  assert.deepEqual(l.jenis, ['part-time']); assert.equal(l.gaji, ''); assert.equal(l.link, hal.url, 'link karangan AI tidak dipakai'); assert.equal(l.tanggal, Date.parse('2026-12-26'));
  assert.deepEqual(rapikanLoker({ judul: 'Kasir', kota: 'Sleman', biaya: true }, hal, kini).tanda, ['bayar']); assert.equal(rapikanLoker({ judul: 'Kasir', kota: 'Sleman', tutup: true }, hal, kini), null); assert.equal(rapikanLoker({ judul: 'Kasir', kota: 'Entah' }, hal, kini), null);
  assert.equal(rapikanLoker({ judul: 'X', kota: 'Sleman' }, { ...hal, daftar: true }, kini).tanggal, null, 'tanggal halaman daftar bukan tanggal loker');
  assert.equal(sidik({ judul: 'Lowongan Kasir', perusahaan: 'PT. Toko', kode_kab: '1' }), sidik({ judul: 'kasir', perusahaan: 'Toko', kode_kab: '1' }));
  assert.notEqual(sidik({ judul: 'Kasir', perusahaan: '', kode_kab: '1', link: 'a' }), sidik({ judul: 'Kasir', perusahaan: '', kode_kab: '1', link: 'b' }));
});
test('lolos: umur, jenis, gaji, pengalaman, jarak, remote', () => {
  assert.equal(lolos(u, L(), kini).ok, true); assert.equal(lolos(u, L({ tanggal: kini - 8 * HARI }), kini).ok, false); assert.equal(lolos(u, L({ jenis: ['full-time'] }), kini).ok, false); assert.equal(lolos(u, L({ jenis: [] }), kini).sebab, 'jenis tidak jelas'); assert.equal(lolos({ ...u, jenis: ['full-time'] }, L({ jenis: [] }), kini).ok, true); assert.equal(lolos(u, L({ jenis: ['full-time'], judul: 'Web Developer Intern' }), kini).ok, u.jenis.includes('magang'));
  assert.equal(lolos(u, L({ lat: -6.2, lon: 106.8, kode_kab: '31.71' }), kini).sebab, 'jauh'); assert.equal(lolos({ ...u, min_gaji: 2e6 }, L({ gaji_max: 1e6 }), kini).ok, false); assert.equal(lolos({ ...u, pemula: 1 }, L({ tahun: 2 }), kini).ok, false);
  assert.equal(lolos({ ...u, jenis: ['remote'] }, L(), kini).ok, false); assert.equal(lolos({ ...u, jenis: ['remote'] }, L({ remote: 1, lat: null, lon: null, jenis: ['full-time'] }), kini).ok, true);
});
test('data pribadi disamarkan dan link disaring', () => {
  assert.equal(samarkan('a@b.com 0812-3456-7890 +62 812 3456 789 3320011234567890'), '[email] [hp] [hp] [nik]');
  for (const x of ['http://localhost', 'http://10.0.0.1/', 'https://a.internal', 'ftp://a.com', 'https://linkedin.com/in/x', 'https://a.com:8080']) assert.ok(cekLink(x).salah, x);
  assert.equal(cekLink('contoh-porto.vercel.app').url, 'https://contoh-porto.vercel.app/');
});
test('data latihan: soal ujian tidak bocor ke petunjuk', () => {
  assert.equal(KAMUS.length, 15); assert.equal(soalUjian.flatMap((s) => s.soal).length, 75);
  for (const s of soalUjian) { const p = petunjuk([s.nama]).split(`${s.nama}\n`)[1].split('\n').slice(0, 3).join(', ').toLowerCase().split(/, |: /); for (const x of s.soal) assert.ok(!p.includes(x.judul.toLowerCase()), x.judul); }
  assert.match(petunjuk(['Software Engineer']), /Backend Developer/);
});
test('kueri, halaman daftar, dan kartu', () => {
  assert.equal(kueri({ posisi: 'Kasir', kota: '["Klaten","Bantul"]', grup: 'medsos' }), 'lowongan Kasir ("Klaten" OR "Bantul") (site:x.com OR site:threads.com OR site:instagram.com OR site:facebook.com)');
  assert.ok(halamanDaftar('https://glints.com/id/find-jobs/loker-it-jogja')); assert.ok(halamanDaftar('https://id.jobstreet.com/id/part-time-jobs')); assert.ok(!halamanDaftar('https://id.jobstreet.com/id/job/812345'));
  assert.equal(maps({ alamat: '', kota: 'Sleman' }), ''); assert.match(maps({ alamat: 'Jl. Kaliurang (KM 5)', kota: 'Kab. Sleman' }), /query=Jl\.%20Kaliurang%20%28KM%205%29/);
  const k = kartu({ ...L(), jenis: '["part-time"]', kota: 'Kab. Bantul', jarak: 12, nilai: 'cocok', alasan: 'pernah jaga *toko*', link: 'https://a', sumber: 'a' }, kini);
  assert.equal(k.title, 'Kasir · Perusahaan tidak disebut'); assert.match(k.description, /\*\*Gaji:\*\* -\n/); assert.match(k.description, /±12 km/); assert.match(k.description, /\\\*toko/);
});
