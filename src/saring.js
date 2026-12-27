// Aturan pasti (tanpa AI): penipuan, umur, jarak, jenis kerja, gaji, pengalaman.
import { jarakKm, cariKab } from './wilayah.js';

export const JENIS = ['magang', 'part-time', 'full-time', 'kontrak', 'freelance', 'remote'];
export const HARI = 86400_000;

const BEBAS = /(tanpa|tidak|tdk|bukan|nggak|gak|free|gratis|bebas)[^.!\n]{0,25}(biaya|pungut|bayar|uang)|(biaya|uang)[^.!\n]{0,12}(gratis|ditanggung)|tidak (ada|memungut)[^.!\n]{0,20}(biaya|pungutan)/gi;
const MINTA = /(biaya|uang|bayar|transfer|deposit)[^.!\n]{0,30}(pendaftaran|daftar|administrasi|adm\b|training|pelatihan|seragam|jaminan|medical|travel|transport(asi)? (awal|pelamar))/i;
// Kalimat himbauan ("waspada penipuan yang minta biaya pendaftaran") bukan permintaan uang.
const HIMBAUAN = /[^.!\n]*\b(waspada|hati-hati|hati hati|hindari|penipuan|penipu|jangan(?! lupa))\b[^.!\n]*/gi;
export const mintaUang = (teks) => MINTA.test(String(teks || '').replace(HIMBAUAN, ' ').replace(BEBAS, ' '));
const LARANG = /\b(judi|togel|casino|kasino|slot gacor|situs slot|admin slot|bo slot|open bo)\b/i;
export function berbahaya(teks) {
  const t = String(teks || '');
  if (LARANG.test(t)) return 'judi atau ilegal';
  return mintaUang(t) ? 'minta uang pelamar' : '';
}

export const polos = (s) => String(s || '').toLowerCase().replace(/\b(pt|cv|tbk|lowongan|loker|kerja|dibutuhkan|urgent|hiring)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
// Loker yang sama dari situs berbeda punya sidik yang sama. Tanpa nama perusahaan, link ikut dipakai supaya tidak salah gabung.
export const sidik = (l) => [polos(l.judul), polos(l.perusahaan) || l.link, l.kode_kab || (l.remote ? 'remote' : polos(l.kota))].join('|').slice(0, 300);

// Loker kembar: judul dan daerahnya sama, dan perusahaannya sama atau salah satunya tidak disebut.
export function pisahKembar(calon, terkirim) {
  const kunci = (l) => `${polos(l.judul)}|${l.kode_kab || (l.remote ? 'remote' : polos(l.kota))}`, ada = new Map();
  const catat = (l) => { const k = kunci(l); if (!ada.has(k)) ada.set(k, []); ada.get(k).push(polos(l.perusahaan)); };
  terkirim.forEach(catat);
  const kembar = new Set();
  // Yang nama perusahaannya jelas didahulukan.
  for (const l of [...calon].sort((a, b) => !!polos(b.perusahaan) - !!polos(a.perusahaan))) {
    const p = polos(l.perusahaan);
    if ((ada.get(kunci(l)) || []).some((x) => !x || !p || x === p)) kembar.add(l); else catat(l);
  }
  return { baru: calon.filter((l) => !kembar.has(l)), kembar: [...kembar] };
}

const jenisKe = (s) => { const t = String(s || '').toLowerCase(); return /magang|intern/.test(t) ? 'magang' : /part|paruh/.test(t) ? 'part-time' : /freelance|harian|lepas|daily|kasual/.test(t) ? 'freelance' : /kontrak|contract/.test(t) ? 'kontrak' : /full|penuh|tetap/.test(t) ? 'full-time' : /remote|wfh/.test(t) ? 'remote' : ''; };
const teks = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const kosong = (s) => (/^(-|null|n\/a|tidak (disebut|ada|diketahui|dicantumkan).*|undefined|none|unknown)$/i.test(s) ? '' : s);

export function tanggalKe(v, kini = Date.now()) {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) && t <= kini + HARI && t > kini - 400 * HARI ? Math.min(t, kini) : null;
}

// Merapikan satu loker dari AI. null = dibuang.
export function rapikanLoker(x, hal, kini = Date.now()) {
  const judul = kosong(teks(x?.judul, 100));
  if (!judul || x.tutup === true) return null;
  // Judi dan sejenisnya dibuang. Yang minta uang tetap disimpan dengan tandanya, supaya masuk thread merah.
  const isi = `${judul} ${x.perusahaan} ${x.syarat} ${x.catatan}`, tanda = [];
  if (LARANG.test(isi) || (!hal.daftar && LARANG.test(String(hal.teks || '')))) return null;
  if (x.biaya === true || mintaUang(isi)) tanda.push('bayar'); else if (!hal.daftar && mintaUang(hal.teks)) tanda.push('biaya_halaman');
  const kota = kosong(teks(x.kota, 80)), kab = cariKab(kota), remote = x.remote === true;
  if (!kab && !remote) return null;
  let link = hal.link || hal.url;
  try { const l = new URL(String(x.link || ''), hal.url).href; if (/^https?:/.test(l) && (l === hal.url || hal.teks.includes(String(x.link)))) link = l; } catch {}
  const gaji = Number(x.gaji_max);
  const l = {
    judul, perusahaan: kosong(teks(x.perusahaan, 80)), gaji: kosong(teks(x.gaji, 60)), gaji_max: Number.isFinite(gaji) && gaji >= 100_000 ? Math.round(gaji) : null,
    jenis: [...new Set([].concat(x.jenis || []).map(jenisKe).filter(Boolean))], kota: kab ? kab.nama : 'Remote', kode_kab: kab?.kode || '', lat: kab?.lat ?? null, lon: kab?.lon ?? null,
    alamat: kosong(teks(x.alamat, 140)), remote: remote ? 1 : 0, tanggal: tanggalKe(x.tanggal, kini) ?? (hal.daftar ? null : tanggalKe(hal.tanggal, kini)),
    link, sumber: new URL(link).hostname.replace(/^www\./, ''), syarat: kosong(teks(x.syarat, 300)), tahun: Number.isFinite(Number(x.pengalaman_tahun)) && x.pengalaman_tahun !== null && x.pengalaman_tahun !== '' ? Number(x.pengalaman_tahun) : null,
  };
  if (hal.poster) { // Dari poster: yang tidak tertulis di poster atau caption dibuang, supaya AI tidak menebak.
    const poster = ` ${polos(hal.teks)} `, tertulis = (v) => polos(v).split(' ').filter(Boolean).every((k) => poster.includes(` ${k} `));
    if (!polos(l.judul).split(' ').some((k) => k.length > 2 && poster.includes(` ${k} `))) return null;
    if (!tertulis(l.perusahaan)) l.perusahaan = '';
    if ((l.gaji.match(/\d+/g) || []).some((n) => !poster.includes(n))) { l.gaji = ''; l.gaji_max = null; }
    if (!l.gaji) l.gaji_max = null;
    l.tanggal = tanggalKe(hal.tanggal, kini);
  }
  l.sidik = sidik(l); l.tanda = tanda;
  return l;
}

const MAGANG = /\b(magang|intern|internship|pkl)\b/i;
// Apakah loker ini boleh dinilai untuk user ini. Data yang tidak diketahui tidak menggugurkan, kecuali lokasi.
export function lolos(user, l, kini = Date.now()) {
  if (l.tanggal && l.tanggal < kini - user.umur * HARI) return { ok: false, sebab: 'terlalu lama' };
  const mau = user.jenis, mauRemote = mau.includes('remote'), lain = mau.filter((j) => j !== 'remote');
  const viaRemote = mauRemote && !!l.remote;
  if (!viaRemote) {
    if (!lain.length) return { ok: false, sebab: 'bukan remote' };
    const punya = l.jenis.filter((j) => j !== 'remote');
    if (MAGANG.test(l.judul || '') && !punya.includes('magang')) punya.push('magang');
    if (punya.length && !punya.some((j) => lain.includes(j))) return { ok: false, sebab: 'jenis' };
    // Loker yang jenisnya tidak ditulis hampir selalu kerja tetap, jadi cuma dikirim ke yang memang mencari kerja tetap.
    if (!punya.length && !lain.includes('full-time')) return { ok: false, sebab: 'jenis tidak jelas' };
  }
  if (user.min_gaji && l.gaji_max && l.gaji_max < user.min_gaji) return { ok: false, sebab: 'gaji' };
  if (user.pemula && l.tahun >= 1) return { ok: false, sebab: 'pengalaman' };
  if (l.remote) return { ok: true, jarak: null };
  if (l.lat == null) return { ok: false, sebab: 'lokasi' };
  // Loker sekabupaten dengan user: jarak ke titik tengah kabupaten bisa menyesatkan, jadi tetap lolos.
  const km = jarakKm(user, l);
  return km <= 100 || user.kode.startsWith(l.kode_kab) ? { ok: true, jarak: Math.round(km) } : { ok: false, sebab: 'jauh' };
}

// Sebelum dikirim ke AI: buang email, nomor HP, dan NIK.
export const samarkan = (s) => String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').replace(/\b\d{16}\b/g, '[nik]').replace(/(?:\+?62|\b0)[\s-]?8\d(?:[\s-]?\d){7,11}/g, '[hp]');

const MASUK = /(^|\.)(linkedin\.com|drive\.google\.com|docs\.google\.com|instagram\.com|facebook\.com|dropbox\.com)$/i;
export function cekLink(v) {
  let u; try { u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); } catch { return { salah: 'Link-nya belum benar, coba cek lagi.' }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.port || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) || /\.(local|internal|localhost|test)$/i.test(u.hostname)) return { salah: 'Link-nya harus web publik.' };
  if (MASUK.test(u.hostname)) return { salah: 'Link itu butuh login, jadi aku nggak bisa buka. Kirim PDF-nya aja ya.' };
  return { url: u.href };
}
