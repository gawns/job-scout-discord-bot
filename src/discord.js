// Discord: tanda tangan, REST, dan bentuk pesan.
import { HARI } from './saring.js';
const API = 'https://discord.com/api/v10';
const tunggu = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function sah(env, req, isi) {
  const ttd = req.headers.get('x-signature-ed25519') || '', waktu = req.headers.get('x-signature-timestamp') || '';
  if (!/^[0-9a-f]{128}$/i.test(ttd) || !/^\d{1,12}$/.test(waktu)) return false;
  try {
    const k = await crypto.subtle.importKey('raw', Buffer.from(env.PUBLIC_KEY, 'hex'), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, k, Buffer.from(ttd, 'hex'), new TextEncoder().encode(waktu + isi));
  } catch { return false; }
}

export async function rest(env, method, jalur, body, { bot = true } = {}) {
  const kirim = () => fetch(API + jalur, { method, signal: AbortSignal.timeout(10_000), headers: { ...(bot ? { authorization: `Bot ${env.DISCORD_TOKEN}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let r = await kirim();
  if (r.status === 429) { await r.body?.cancel(); await tunggu(Math.min(10, Number(r.headers.get('retry-after')) || 1) * 1000 + 200); r = await kirim(); }
  // Jalur berisi token interaksi, jadi yang ditulis di error hanya bagian depannya.
  if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error(`Discord ${method} ${jalur.split('/')[1]} HTTP ${r.status}`), { status: r.status }); }
  return r.status === 204 ? null : r.json();
}
export const kirim = (env, channel, isi) => rest(env, 'POST', `/channels/${channel}/messages`, { allowed_mentions: { parse: [] }, ...isi });
export const ubahBalasan = (env, token, isi) => rest(env, 'PATCH', `/webhooks/${env.APP_ID}/${token}/messages/@original`, { allowed_mentions: { parse: [] }, ...isi }, { bot: false });

export const baris = (...c) => ({ type: 1, components: c });
export const tombol = (custom_id, label, style = 2) => ({ type: 2, style, label, custom_id });
export const tautan = (label, url) => ({ type: 2, style: 5, label, url });
export const pilihan = (custom_id, placeholder, options, more = {}) => ({ type: 3, custom_id, placeholder, options, ...more });

export const bersih = (s) => String(s || '').replace(/([*_~`|>\[\]\\])/g, '\\$1');
export function lamanya(t, kini = Date.now()) {
  if (!t) return 'Tanggal tidak jelas';
  const h = Math.floor((kini - t) / HARI);
  return h < 1 ? 'Diposting hari ini' : `Diposting ${h} hari lalu`;
}
// Link Maps memakai alamat di loker, tanpa key. Tanpa alamat, tidak ada link.
export const maps = (l) => (l.alamat ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.alamat}, ${l.kota}`.slice(0, 200)).replace(/[()']/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}` : '');
export const LAMPU = { hijau: { emoji: '🟢', warna: 0x2ecc71, kata: 'Ada buktinya' }, kuning: { emoji: '🟡', warna: 0xf1c40f, kata: 'Perlu dicek' }, merah: { emoji: '🔴', warna: 0xe74c3c, kata: 'Kelihatan scam' } };
const ABU = 0x95a5a6;
// Baris pertama kartu: kenapa loker ini ada di thread ini.
function barisCek(l) {
  const p = LAMPU[l.lampu]; if (!p) return '';
  if (l.lampu === 'hijau' && l.asal && l.asal !== 'hijau') return `**🟢 Kamu yang mindahin ke sini.** Catatan bot: ${bersih(l.cek)}`;
  if (l.lampu === 'merah' && l.asal && l.asal !== 'merah') return '**🔴 Kamu laporkan sebagai scam.**';
  return `**${p.emoji} ${p.kata}:** ${bersih(l.cek) || 'Belum sempat dicek bot, jadi cek sendiri dulu.'}`;
}
export const jenisTeks = { magang: 'Magang', 'part-time': 'Part-time', 'full-time': 'Full-time', kontrak: 'Kontrak', freelance: 'Freelance/harian', remote: 'Remote' };
export function kartu(l, kini = Date.now()) {
  const m = maps(l), jenis = JSON.parse(l.jenis).map((j) => jenisTeks[j]).filter(Boolean);
  if (l.remote && !jenis.includes('Remote')) jenis.push('Remote');
  return {
    title: `${l.judul} · ${l.perusahaan || 'Perusahaan tidak disebut'}`.slice(0, 200), url: l.link, color: LAMPU[l.lampu]?.warna || ABU,
    description: [
      barisCek(l),
      l.untuk ? `**Buat pencarian:** ${bersih(JSON.parse(l.untuk).join(', '))}` : '',
      `**Gaji:** ${bersih(l.gaji) || '-'}`, `**Jenis:** ${jenis.join(', ') || '-'}`,
      `**Lokasi:** ${bersih(l.kota)}${l.jarak != null ? ` (±${l.jarak} km)` : ''}${m ? ` · [Buka Maps](${m})` : ''}`,
      l.alasan ? `**${{ cocok: 'Cocok', bukan: 'Nggak cocok' }[l.nilai] || 'Masih nyambung'}:** ${bersih(l.alasan)}` : '',
    ].filter(Boolean).join('\n'),
    footer: { text: `${lamanya(l.tanggal, kini)} · ${l.sumber}` },
  };
}
export const pesanSatu = (l) => ({ embeds: [kartu(l)], components: [baris(...tombolLoker(l))] });
// Tombol kartu mengikuti thread-nya. gh = pindah ke hijau, lp = lapor scam.
function tombolLoker(l) {
  const id = l.loker_id, buang = tombol(`t:${id}`, 'Buang'), lihat = l.link.length <= 512 ? [tautan('Lihat loker', l.link)] : [], hijau = tombol(`gh:${id}`, 'Simpan ke loker hijau', 3), lapor = tombol(`lp:${id}`, 'Lapor scam', 4);
  if (l.lampu === 'merah') return [hijau, buang, ...lihat];
  if (l.lampu === 'kuning') return [hijau, buang, lapor, ...lihat];
  return [tombol(`s:${id}`, 'Simpan', 3), buang, ...lihat, ...(l.lampu ? [lapor] : [])];
}
// Beberapa loker dalam satu pesan, tiap loker punya tombolnya sendiri.
// Batas Discord: 40 komponen dan 4.000 huruf per pesan. Satu kotak lengkap = 7 komponen, bentuk ringkas = 4.
export const PER_PESAN = 5;
// Isi tombol "Jenis kerja": semua loker satu jenis, apa pun lampunya, sudah disimpan atau dibuang.
export const SARING = { semua: 'Semua', hijau: '🟢 Loker hijau', kuning: '🟡 Perlu dicek', merah: '🔴 Kelihatan scam', cocok: '⭐ Cocok', boleh: '👍 Masih nyambung', bukan: '✖️ Nggak cocok', simpan: '📌 Disimpan', tidak: '🗑️ Dibuang' };
export function daftarJenis(jenis, saring, isi, hal, total, jumlah) {
  const akhir = Math.max(0, Math.ceil(total / PER_PESAN) - 1), nama = { ...jenisTeks, lain: 'Jenis tidak disebut' }, sini = `${jenis}.${saring}.${hal}`;
  const opsi = Object.entries(nama).map(([value, label]) => ({ label: `${label} (${jumlah[value] || 0})`, value, default: value === jenis }));
  return { flags: (1 << 15) | 64, allowed_mentions: { parse: [] }, components: [
    { type: 10, content: jenis ? `**💼 ${nama[jenis]} · ${SARING[saring]}** (${total})${total ? '' : '\nBelum ada loker di sini.'}` : '**Mau lihat loker jenis apa?**' },
    baris(pilihan(`JJ:${saring}`, 'Pilih jenis kerja', opsi)),
    ...(jenis ? [baris(pilihan(`JF:${jenis}`, 'Saring', Object.entries(SARING).map(([value, label]) => ({ label, value, default: value === saring }))))] : []),
    ...isi.map((l) => { const k = kartu(l), tanda = { simpan: ' · 📌 Disimpan', tidak: ' · 🗑️ Dibuang' }[l.klik] || ''; return { type: 17, accent_color: k.color, components: [{ type: 10, content: `**${bersih(k.title)}**\n${k.description}`.slice(0, 640) + `\n-# ${k.footer.text}${tanda}` },
      baris(...(l.klik === 'simpan' ? [] : [tombol(`js:${l.loker_id}:${sini}`, 'Simpan', 3)]), ...(l.klik === 'tidak' ? [] : [tombol(`jb:${l.loker_id}:${sini}`, 'Buang')]), ...(l.link.length <= 512 ? [tautan('Lihat loker', l.link)] : []))] }; }),
    ...(akhir ? [baris({ ...tombol(`JH:${jenis}.${saring}.${hal - 1}`, 'Sebelumnya'), disabled: hal <= 0 }, { ...tombol(`JH:${jenis}.${saring}.${hal + 1}`, 'Berikutnya'), disabled: hal >= akhir })] : []),
  ] };
}

// Isi tombol "Yang disimpan" dan "Yang dibuang". Cuma pemiliknya yang bisa lihat.
export function daftarLoker(jenis, isi, hal, total) {
  const simpan = jenis === 's', akhir = Math.max(0, Math.ceil(total / PER_PESAN) - 1), id = simpan ? 'LS' : 'LB';
  const kosong = simpan ? 'Belum ada loker yang kamu simpan. Pencet **Simpan** di kartu lokernya, nanti muncul di sini.' : 'Belum ada loker yang kamu buang.';
  return { flags: (1 << 15) | 64, allowed_mentions: { parse: [] }, components: [
    { type: 10, content: total ? `**${simpan ? '📌 Yang disimpan' : '🗑️ Yang dibuang'}** (${total})` : kosong },
    ...isi.map((l) => { const k = kartu(l); return { type: 17, accent_color: simpan ? 0x2ecc71 : 0x95a5a6, components: [{ type: 10, content: `**${bersih(k.title)}**\n${k.description}\n-# ${k.footer.text}`.slice(0, 780) },
      baris(...(l.link.length <= 512 ? [tautan('Lihat loker', l.link)] : []), simpan ? tombol(`pb:${l.loker_id}:${hal}`, 'Buang') : tombol(`ps:${l.loker_id}:${hal}`, 'Balikin ke simpanan', 3))] }; }),
    ...(akhir ? [baris({ ...tombol(`${id}:${hal - 1}`, 'Sebelumnya'), disabled: hal <= 0 }, { ...tombol(`${id}:${hal + 1}`, 'Berikutnya'), disabled: hal >= akhir })] : []),
  ] };
}

export function pesanBanyak(isi, content) {
  const lengkap = isi.length <= PER_PESAN;
  const susun = (tingkat) => isi.map((l, n) => {
    const k = kartu(tingkat ? { ...l, alamat: '', ...(tingkat > 1 ? { alasan: '' } : {}) } : l), judul = bersih(k.title);
    const kepala = l.link.length <= 512 && tingkat < 3 ? `[${judul}](${l.link.replace(/[()\s]/g, (c) => encodeURIComponent(c).replace('(', '%28').replace(')', '%29'))})` : judul;
    return `${n === 0 && !lengkap && content ? `${content}\n\n` : ''}**${kepala}**\n${k.description}\n-# ${k.footer.text}`;
  });
  let teks; for (const t of [0, 1, 2, 3]) { teks = susun(t); if (teks.join('').length + String(content || '').length <= 3900) break; }
  const klik = (l) => [tombol(`s:${l.loker_id}`, 'Simpan', 3), tombol(`t:${l.loker_id}`, 'Buang')];
  return { flags: 1 << 15, components: lengkap
    ? [...(content ? [{ type: 10, content }] : []), ...isi.map((l, n) => ({ type: 17, accent_color: kartu(l).color, components: [{ type: 10, content: teks[n] }, baris(...tombolLoker(l))] }))]
    : isi.flatMap((l, n) => [{ type: 10, content: teks[n] }, baris(...klik(l))]) };
}

// Setelah dipindah, kartu lamanya diganti keterangan supaya tidak ada dua kartu yang sama.
export function tandaiPindah(pesan, id, judul, thread) {
  const ket = `~~${bersih(judul)}~~\nSudah dipindah ke <#${thread}>.`;
  if (!((pesan?.flags || 0) & (1 << 15))) return { content: ket, embeds: [], components: [], allowed_mentions: { parse: [] } };
  const punya = (k) => (k.components || []).some((b) => (b.components || []).some((t) => String(t.custom_id || '').split(':')[1] === String(id)));
  return { flags: 1 << 15, allowed_mentions: { parse: [] }, components: pesan.components.map((k) => (k.type === 17 && punya(k) ? { type: 17, accent_color: ABU, components: [{ type: 10, content: ket }] } : k)) };
}
