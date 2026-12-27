// Lokasi: nama tempat -> titik koordinat, jarak, dan wilayah pencarian yang melebar.
import { KAB, KEC } from './wilayah-data.js';

const rapi = (s) => String(s || '').toLowerCase().replace(/\b(kabupaten|kab\.?|kota administrasi|kecamatan|kec\.?|kapanewon|kemantren)\s+/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const ALIAS = { jogja: 'yogyakarta', yogya: 'yogyakarta', jogjakarta: 'yogyakarta', 'di yogyakarta': 'yogyakarta', 'd i yogyakarta': 'yogyakarta', 'daerah istimewa yogyakarta': 'yogyakarta', diy: 'yogyakarta', solo: 'surakarta', jakarta: 'jakarta pusat', 'dki jakarta': 'jakarta pusat', 'jakarta raya': 'jakarta pusat', gunungkidul: 'gunungkidul', 'gunung kidul': 'gunungkidul', kulonprogo: 'kulon progo' };

let kabs;
export function semuaKab() {
  kabs ||= KAB.split('\n').map((b) => { const [kode, nama, lat, lon] = b.split('|'); return { kode, nama, polos: rapi(nama), kota: nama.startsWith('Kota'), lat: +lat, lon: +lon }; });
  return kabs;
}

// "Sleman, DI Yogyakarta" -> Kab. Sleman. Bagian paling kiri didahulukan karena biasanya paling rinci.
export function cariKab(teks) {
  const asli = String(teks || '').toLowerCase();
  for (const bagian of asli.split(/[,/()|]| - /)) {
    const p = rapi(bagian); if (!p) continue;
    const nama = ALIAS[p] || p;
    const cocok = semuaKab().filter((k) => k.polos === nama || k.polos.replace(/^kota /, '') === nama);
    if (cocok.length) return cocok.find((k) => k.kota === /\bkota\b/.test(bagian)) || cocok[0];
  }
  return null;
}

export function cariKecamatan(kec, kab) {
  const k = cariKab(kab), cari = rapi(kec);
  if (cari) {
    const dekat = [];
    for (const m of KEC.matchAll(new RegExp(`^([\\d.]+)\\|(${cari.replace(/ /g, '[ -]?')})\\|([-\\d.]+)\\|([-\\d.]+)$`, 'gim'))) dekat.push({ kode: m[1], nama: m[2], lat: +m[3], lon: +m[4] });
    const pas = k ? dekat.find((d) => d.kode.startsWith(k.kode)) : dekat.length === 1 ? dekat[0] : null;
    if (pas) { const induk = semuaKab().find((x) => x.kode === pas.kode.slice(0, 5)); return { ...pas, label: `${pas.nama}, ${induk.nama}` }; }
  }
  return k ? { kode: k.kode, nama: k.nama, lat: k.lat, lon: k.lon, label: k.nama } : null;
}

export function jarakKm(a, b) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

// 3 wilayah terdekat dicari satu-satu, sisanya digabung per 3. Maksimal 12 kabupaten/kota dalam 100 km.
export function wilayahCari(titik, maks = 100) {
  const urut = semuaKab().map((k) => ({ k, km: jarakKm(titik, k) })).filter((x) => x.km <= maks).sort((a, b) => a.km - b.km).slice(0, 12).map((x) => x.k);
  if (!urut.length) { const d = semuaKab().map((k) => ({ k, km: jarakKm(titik, k) })).sort((a, b) => a.km - b.km)[0]; urut.push(d.k); }
  const grup = urut.slice(0, 3).map((k) => [k]);
  for (let i = 3; i < urut.length; i += 3) grup.push(urut.slice(i, i + 3));
  return grup.map((g) => ({ kode: g.map((k) => k.kode).join('+'), kota: g.map((k) => k.nama.replace(/^(Kab\.|Kota Administrasi|Kota) /, '')) }));
}
