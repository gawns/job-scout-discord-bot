// Semua klik tombol dan form dari Discord. Harus dijawab di bawah 3 detik, jadi kerja berat diserahkan ke cron.
import { satu, semua, jalan, user, hapusUser, ambil, q, catat, dekripsi, KOLOM, DARI, PENCARIAN, bacaUser } from './db.js';
import { rest, kirim, ubahBalasan, baris, tombol, pilihan, daftarLoker, daftarJenis, pesanBanyak, tandaiPindah, LAMPU, SARING, PER_PESAN } from './discord.js';
import { JENIS, cekLink } from './saring.js';
import { daftarTugas, isiTugas, isiCariTugas } from './tugas.js';
import { pesanCek, KOMPRES, ulang } from './profil.js';
import { mulaiUlang, pesanUlang } from './ulang.js';
import { MAKS_CARI, tungguJawaban, isiTunggu, ambilJawaban, daftarCari, samaDengan, buatCari, hentikanCari, urutan, pilihHenti, pesanPenuh, pesanBanding } from './draf.js';
import { bacaUtas, semuaUtas, siapkanUtas, tutupUtas } from './utas.js';

const balas = (content, components = []) => ({ type: 4, data: { content, components, flags: 64, allowed_mentions: { parse: [] } } });
const ganti = (content, components = []) => ({ type: 7, data: { content, components, embeds: [] } });
const NAMA = { magang: 'Magang', 'part-time': 'Part-time', 'full-time': 'Full-time', kontrak: 'Kontrak', freelance: 'Freelance / harian', remote: 'Remote' };
const ALASAN = { posisi: 'Posisinya', lokasi: 'Lokasinya', gaji: 'Gajinya', syarat: 'Syaratnya' };

const form = (u, jenis) => {
  const dipilih = jenis ? [jenis] : u?.jenis || [];
  const isian = (label, description, component) => ({ type: 18, label, ...(description ? { description } : {}), component });
  return { type: 9, data: { custom_id: 'form', title: 'Cari kerja', components: [
    isian('CV (boleh kosong)', 'PDF, JPG, atau PNG. Maks 5 MB dan 5 halaman.', { type: 19, custom_id: 'cv', min_values: 0, max_values: 1, required: false }),
    isian('Link portofolio (boleh kosong)', 'Web publik yang bisa dibuka tanpa login.', { type: 4, custom_id: 'link', style: 1, required: false, max_length: 300, placeholder: 'https://' }),
    isian('Mau kerja apa?', 'Kosongkan kalau mau ditebak dari CV.', { type: 4, custom_id: 'posisi', style: 1, required: false, max_length: 100, placeholder: 'kasir, web developer', ...(u?.minta ? { value: u.minta } : {}) }),
    isian('Kamu di mana?', 'Tempat terkenal di dekatmu plus kabupatennya.', { type: 4, custom_id: 'lokasi', style: 1, required: true, min_length: 3, max_length: 100, placeholder: 'RSA UGM, Sleman', ...(u?.lokasi ? { value: u.lokasi } : {}) }),
    isian('Jenis kerja', 'Boleh lebih dari satu.', { type: 3, custom_id: 'jenis', required: true, min_values: 1, max_values: JENIS.length, options: JENIS.map((j) => ({ label: NAMA[j], value: j, default: dipilih.includes(j) })) }),
  ] } };
};

// Hanya Owner/Admin selama BETA_BUKA = "0". Setelah dibuka pun menunggu nilai ujian 80%.
async function bolehMulai(env, i, ada) {
  if (ada || BigInt(i.member?.permissions || 0) & 8n) return '';
  if (env.BETA_BUKA !== '1' || !(JSON.parse(await ambil(env, 'ujian') || '{}').nilai >= 80)) return 'Job Scout masih dites dulu ya. Nanti dikabari kalau beta dibuka.';
  if (env.BETA_ROLE_ID && !i.member.roles?.includes(env.BETA_ROLE_ID)) return 'Beta ini masih khusus member yang diundang ya.';
  if ((await satu(env, 'SELECT COUNT(*) n FROM user')).n >= (Number(env.MAX_USER) || 20)) return 'Kuota beta sudah penuh. Coba lagi nanti ya.';
  return '';
}

async function kirimForm(env, i, id) {
  const isi = {}; for (const b of i.data.components || []) { const c = b.component; if (c) isi[c.custom_id] = c.values ?? c.value; }
  const u = await user(env, id); if (!u?.setuju_at) return balas('Pencet Masukin data di panel dulu ya.');
  const d = { posisi: String(isi.posisi || '').trim().slice(0, 100), lokasi: String(isi.lokasi || '').trim().slice(0, 100), jenis: JENIS.filter((j) => (isi.jenis || []).includes(j)) };
  const f = i.data.resolved?.attachments?.[isi.cv?.[0]];
  if (f) {
    const tipe = String(f.content_type || '').split(';')[0];
    if (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(tipe)) return balas('CV-nya harus PDF, JPG, atau PNG ya.', ulang());
    if (f.size > 5 * 1024 * 1024) return balas(`CV-nya ${(f.size / 1048576).toFixed(1)} MB, maksimalnya 5 MB. ${KOMPRES}`, ulang());
    d.cv = { url: f.url, tipe };
  }
  if (String(isi.link || '').trim()) { const c = cekLink(String(isi.link).trim()); if (c.salah) return balas(c.salah, ulang()); d.link = c.url; }
  if (!d.cv && !d.link && !d.posisi && !u.posisi.length) return balas('Isi minimal salah satu: CV, link portofolio, atau posisi yang kamu cari.', ulang());
  if (!d.jenis.length || !d.lokasi) return balas('Lokasi dan jenis kerjanya diisi dulu ya.', ulang());
  await jalan(env, 'INSERT INTO baca (user_id, token, data, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user_id) DO UPDATE SET token = ?2, data = ?3, coba = 0, at = ?4', id, i.token, JSON.stringify(d), Date.now());
  return balas(`Sip, ${d.cv ? 'CV-mu' : 'datamu'} lagi kubaca. Biasanya 1-2 menit${d.link ? ', agak lebih lama karena link portofoliomu juga kubuka' : ''}. Hasilnya muncul di pesan ini, jadi jangan ditutup dulu ya.`);
}

async function mulaiCari(env, i, u) {
  let cari = null;
  try {
    const kini = Date.now(), data = daftarTugas(u);
    cari = await buatCari(env, u.id, kini); if (!cari) throw new Error('Pencarian sudah penuh');
    const c = bacaUser(await satu(env, `${PENCARIAN} WHERE c.id = ?1`, cari)), utas = await siapkanUtas(env, c); // thread-nya khusus pencarian ini
    await env.DB.batch([isiTugas(env, data), isiCariTugas(env, cari, data), q(env, "UPDATE user SET status = 'aktif', aktif_at = ?2, keluar_at = NULL WHERE id = ?1", u.id, kini)]);
    // Pencarian awal dikerjakan berurutan, 4 per menit.
    const antre = (await satu(env, "SELECT COUNT(DISTINCT t.id) n FROM tugas t JOIN cari_tugas ut ON ut.tugas_id = t.id JOIN cari c ON c.id = ut.cari_id JOIN user x ON x.id = c.user_id WHERE t.terakhir = 0 AND x.status = 'aktif' AND c.id < ?1", cari)).n;
    const kapan = antre ? `Masih ada pencarian lain yang lagi dikerjakan, jadi yang ini mulai sekitar ${Math.ceil(antre / 4)} menit lagi. Loker yang sudah pernah kutemukan bisa masuk lebih dulu.` : 'Loker pertama biasanya masuk dalam 3-5 menit, terus nyusul bertahap begitu ketemu.';
    await kirim(env, utas.hijau, { content: `Siap <@${u.id}>, aku mulai nyari **${u.posisi.join(', ')}** di sekitar **${u.label}**.\n${kapan}`, components: [baris(tombol('atur', 'Atur'))] });
    await ubahBalasan(env, i.token, { content: `Siap! Pencarian nomor ${c.no} punya tiga thread sendiri:\n🟢 <#${utas.hijau}> ada buktinya\n🟡 <#${utas.kuning}> perlu dicek\n🔴 <#${utas.merah}> kelihatan scam\n\nCara pakainya ada di pesan pertama tiap thread.`, components: [] });
  } catch (e) {
    await catat(env, 'mulai', e);
    if (cari) { const t = Object.values(await bacaUtas(env, cari)); await hentikanCari(env, u.id, cari).catch(() => {}); await jalan(env, 'DELETE FROM utas_cari WHERE cari_id = ?1', cari); await tutupUtas(env, t); }
    await tungguJawaban(env, u.id); // supaya bisa dicoba lagi
    await ubahBalasan(env, i.token, { content: 'Maaf, gagal menyiapkan thread-nya. Coba pencet lagi sebentar ya.', components: [baris(tombol('pas', 'Coba lagi', 3))] }).catch(() => {});
  }
}

async function bukaDaftar(env, id, jenis, hal, tipe) {
  const klik = jenis === 's' ? 'simpan' : 'tidak', total = (await satu(env, 'SELECT COUNT(*) n FROM kiriman WHERE user_id = ?1 AND klik = ?2', id, klik)).n;
  const h = Math.max(0, Math.min(Number(hal) || 0, Math.ceil(total / PER_PESAN) - 1));
  const isi = await semua(env, `SELECT ${KOLOM} ${DARI} WHERE k.user_id = ?1 AND k.klik = ?2 ORDER BY k.at DESC, k.loker_id DESC LIMIT ?3 OFFSET ?4`, id, klik, PER_PESAN, h * PER_PESAN);
  return { type: tipe, data: daftarLoker(jenis, isi, h, total) };
}

// Semua loker milik user per jenis kerja. Yang kembar tidak ditampilkan.
async function bukaJenis(env, id, jenis, saring, hal, tipe) {
  const jumlah = {};
  for (const r of await semua(env, "SELECT l.jenis, l.remote, COUNT(*) n FROM kiriman k JOIN loker l ON l.id = k.loker_id WHERE k.user_id = ?1 AND k.status != 'kembar' GROUP BY l.jenis, l.remote", id)) {
    const j = new Set(JSON.parse(r.jenis)); if (r.remote) j.add('remote');
    for (const x of j.size ? j : ['lain']) jumlah[x] = (jumlah[x] || 0) + r.n;
  }
  if (!JENIS.includes(jenis) && jenis !== 'lain') return { type: tipe, data: daftarJenis('', 'semua', [], 0, 0, jumlah) };
  const s = SARING[saring] ? saring : 'semua';
  const dari = `${DARI} WHERE k.user_id = ?1 AND k.status != 'kembar'
    AND CASE ?2 WHEN 'lain' THEN l.jenis = '[]' AND l.remote = 0 WHEN 'remote' THEN l.remote = 1 OR EXISTS (SELECT 1 FROM json_each(l.jenis) WHERE value = 'remote') ELSE EXISTS (SELECT 1 FROM json_each(l.jenis) WHERE value = ?2) END
    AND (?3 = 'semua' OR k.nilai = ?3 OR k.klik = ?3 OR COALESCE(k.lampu, c.lampu) = ?3)`;
  const total = (await satu(env, `SELECT COUNT(*) n ${dari}`, id, jenis, s)).n, h = Math.max(0, Math.min(Number(hal) || 0, Math.ceil(total / PER_PESAN) - 1));
  const isi = await semua(env, `SELECT ${KOLOM} ${dari} ORDER BY CASE k.nilai WHEN 'cocok' THEN 0 WHEN 'boleh' THEN 1 ELSE 2 END, l.tanggal DESC, k.loker_id DESC LIMIT ?4 OFFSET ?5`, id, jenis, s, PER_PESAN, h * PER_PESAN);
  return { type: tipe, data: daftarJenis(jenis, s, isi, h, total, jumlah) };
}

// Ringkasan profil dan teks CV, hanya untuk pemiliknya.
async function lihatCv(env, u) {
  const teks = u.cv ? await dekripsi(env, u.cv, u.id).catch(() => '') : '', aman = (s) => String(s).replace(/`/g, "'");
  const cv = teks ? `\n\n**Teks CV yang kubaca:**\n\`\`\`\n${aman(teks).trim().slice(0, 1100)}${teks.length > 1100 ? '\n...' : ''}\n\`\`\`` : '\n\nBelum ada teks CV yang kusimpan. Kalau CV-mu berupa foto, yang kusimpan cuma ringkasannya.';
  return balas(`**Posisi:** ${u.posisi.join(', ') || '-'}\n**Skill:** ${u.skill.join(', ') || '-'}\n**Pengalaman:** ${u.pengalaman || '-'}\n**Lokasi:** ${u.label || '-'}\n**Jenis kerja:** ${u.jenis.map((j) => NAMA[j]).join(', ') || '-'}${cv}`.slice(0, 2000),
    [baris(tombol('ubah', 'Ganti CV / tambah pencarian', 1), tombol('atur', 'Atur'))]);
}

// Memindahkan satu kartu ke thread lain: ke hijau (user yakin aman) atau ke merah (user melapor).
async function pindah(env, ctx, i, u, ke, id) {
  const l = await satu(env, `SELECT ${KOLOM}, k.cari_id ${DARI} WHERE k.user_id = ?1 AND k.loker_id = ?2 AND k.status = 'kirim'`, u.id, id);
  if (!l) return balas('Loker ini bukan dari pencarianmu.');
  if (l.lampu === ke) return balas(`Loker ini sudah ada di ${LAMPU[ke].emoji} loker ${ke}.`);
  const tujuan = (await bacaUtas(env, l.cari_id))[ke]; if (!tujuan) return balas('Thread-nya lagi disiapkan. Coba lagi semenit lagi ya.');
  const r = await jalan(env, 'UPDATE kiriman SET lampu = ?3, klik = ?4, klik_alasan = NULL WHERE user_id = ?1 AND loker_id = ?2 AND lampu IS ?5', u.id, id, ke, ke === 'hijau' ? 'simpan' : null, l.lampu);
  if (!r.meta?.changes) return balas('Loker ini baru aja dipindah.'); // tombolnya dipencet dua kali
  ctx.waitUntil((async () => {
    try {
      await kirim(env, tujuan, pesanBanyak([{ ...l, lampu: ke, untuk: null }], ''));
      // Laporan user ikut melindungi user lain: yang tadinya hijau jadi perlu dicek.
      if (ke === 'merah') await jalan(env, "UPDATE cek SET lampu = 'kuning', alasan = 'Pernah dilaporkan user sebagai scam.' WHERE loker_id = ?1 AND lampu = 'hijau'", id);
    } catch (e) {
      // Gagal terkirim: semuanya dikembalikan, supaya kartunya tidak hilang.
      await catat(env, 'pindah', e);
      await jalan(env, 'UPDATE kiriman SET lampu = ?3, klik = ?4 WHERE user_id = ?1 AND loker_id = ?2', u.id, id, l.lampu, l.klik);
      const v2 = (i.message?.flags || 0) & (1 << 15);
      await ubahBalasan(env, i.token, { components: i.message?.components || [], ...(v2 ? {} : { content: i.message?.content || '', embeds: i.message?.embeds || [] }) }).catch(() => {});
    }
  })());
  return { type: 7, data: tandaiPindah(i.message, id, `${l.judul}${l.perusahaan ? ` · ${l.perusahaan}` : ''}`, tujuan) };
}

export async function tangani(env, ctx, i) {
  if (i.type === 1) return { type: 1 };
  // Hanya #job-search dan thread di bawahnya. Yang lain ditolak.
  if (i.guild_id !== env.GUILD_ID || (i.channel_id !== env.CHANNEL_ID && i.channel?.parent_id !== env.CHANNEL_ID)) return balas('Bot ini cuma bisa dipakai di channel job-search.');
  const id = i.member?.user?.id; if (!/^\d{5,25}$/.test(id || '')) return balas('User tidak dikenali.');
  if (i.type === 5) return i.data.custom_id === 'form' ? kirimForm(env, i, id) : balas('Form tidak dikenali.');
  if (i.type !== 3) return balas('Perintah tidak dikenali.');

  const [aksi, a, b] = i.data.custom_id.split(':'), u = await user(env, id), pilih = i.data.values || [];
  if (aksi === 'mulai') {
    const tolak = await bolehMulai(env, i, !!u); if (tolak) return balas(tolak);
    const jenis = JENIS.includes(a) ? a : '';
    if (u?.setuju_at) { const ada = await daftarCari(env, id); return ada.length >= MAKS_CARI ? balas(pesanPenuh(ada).content, pesanPenuh(ada).components) : form(u, jenis); }
    return balas('Sebelum mulai:\n- CV dan portofoliomu dibaca AI pihak ketiga.\n- Teks CV disimpan terenkripsi selama beta. File aslinya tidak kusimpan.\n- Hapus dulu NIK dan alamat rumah dari CV-mu.\n- Admin server bisa melihat thread, jadi isi CV nggak pernah kutulis di sana.\n\nSemua datamu bisa dihapus kapan aja lewat tombol **Atur**.', [
      baris(tombol(`setuju:0:${jenis}`, 'Setuju', 3), tombol(`setuju:1:${jenis}`, 'Setuju + boleh buat latihan bot'), tombol('batal', 'Batal'))]);
  }
  if (aksi === 'batal') return ganti('Oke, nggak jadi. Nggak ada data yang disimpan.');
  if (aksi === 'setuju') {
    const tolak = await bolehMulai(env, i, !!u); if (tolak) return balas(tolak);
    await jalan(env, 'INSERT INTO user (id, setuju_at, izin_latih, dibuat_at) VALUES (?1, ?2, ?3, ?2) ON CONFLICT (id) DO UPDATE SET setuju_at = ?2, izin_latih = ?3', id, Date.now(), a === '1' ? 1 : 0);
    return form(u, JENIS.includes(b) ? b : '');
  }
  if (aksi === 'lokerku') { const ada = u ? await daftarCari(env, id) : []; return ada.length ? balas(`Lokermu ada di sini:\n${urutan(ada)}`.slice(0, 2000), [baris(tombol('atur', 'Atur'))]) : balas('Kamu belum mulai nyari. Pencet **Masukin data** dulu ya.'); }
  if (!u) return balas('Datamu belum ada. Pencet **Masukin data** di panel #job-search dulu ya.');
  if (aksi === 'ubah') { const ada = await daftarCari(env, id); return ada.length >= MAKS_CARI ? balas(pesanPenuh(ada).content, pesanPenuh(ada).components) : form(u); }
  if (aksi === 'cv') return lihatCv(env, u);
  // ls, lb = buka daftar baru. LS, LB = pindah halaman. pb, ps = pindahkan satu loker lalu daftarnya disegarkan.
  if (['ls', 'lb', 'LS', 'LB'].includes(aksi)) return bukaDaftar(env, id, aksi[1].toLowerCase(), a, aksi[0] === 'l' ? 4 : 7);
  if (aksi === 'jk') return bukaJenis(env, id, '', 'semua', 0, 4);
  if (aksi === 'JJ') return bukaJenis(env, id, pilih[0], a, 0, 7);
  if (aksi === 'JF') return bukaJenis(env, id, a, pilih[0], 0, 7);
  if (aksi === 'JH') return bukaJenis(env, id, ...String(a).split('.').slice(0, 3), 7);
  if (aksi === 'js' || aksi === 'jb') {
    await jalan(env, 'UPDATE kiriman SET klik = ?3, klik_alasan = NULL WHERE user_id = ?1 AND loker_id = ?2', id, Number(a) || 0, aksi === 'js' ? 'simpan' : 'tidak');
    const [j, s, h] = String(b).split('.'); return bukaJenis(env, id, j, s, h, 7);
  }
  if (aksi === 'pb' || aksi === 'ps') {
    await jalan(env, 'UPDATE kiriman SET klik = ?3, klik_alasan = NULL WHERE user_id = ?1 AND loker_id = ?2', id, Number(a) || 0, aksi === 'pb' ? 'tidak' : 'simpan');
    return bukaDaftar(env, id, aksi === 'pb' ? 's' : 'b', b, 7);
  }
  if (aksi === 'umur' || aksi === 'filter') {
    if (aksi === 'umur') { if (['1', '3', '7', '14'].includes(pilih[0])) { u.umur = Number(pilih[0]); await jalan(env, 'UPDATE user SET umur = ?2 WHERE id = ?1', id, u.umur); } }
    else { u.pemula = pilih.includes('pemula') ? 1 : 0; u.min_gaji = Math.max(0, ...pilih.map((p) => Number(p.match(/^gaji(\d)$/)?.[1] || 0))) * 1e6; await jalan(env, 'UPDATE user SET pemula = ?2, min_gaji = ?3 WHERE id = ?1', id, u.pemula, u.min_gaji); }
    const ada = await daftarCari(env, id);
    return { type: 7, data: ada.length ? pesanBanding(u, ada.slice(0, MAKS_CARI - 1), await isiTunggu(env, id) || {}) : { components: pesanCek(u).components } };
  }
  if (aksi === 'tetap') { await ambilJawaban(env, id); return ganti('Oke, yang baru nggak jadi. Pencarian yang sudah ada tetap jalan.', [baris(tombol('atur', 'Atur'))]); }
  if (aksi === 'henti') {
    const c = (await daftarCari(env, id)).find((x) => String(x.id) === pilih[0]); if (c) { await hentikanCari(env, id, c.id); ctx.waitUntil(bacaUtas(env, c.id).then((t) => tutupUtas(env, Object.values(t)))); }
    return ganti(c ? `Pencarian **${c.posisi.join(', ')}** kuhentikan dan thread-nya kututup. Lokernya masih bisa dibuka dari **Jenis kerja**.` : 'Pencarian itu sudah berhenti.', [baris(tombol('ubah', 'Tambah pencarian', 1), tombol('atur', 'Atur'))]);
  }
  if (aksi === 'pas') {
    const ada = await daftarCari(env, id);
    if (ada.length >= MAKS_CARI) return { type: 7, data: { embeds: [], ...pesanPenuh(ada) } };
    if (samaDengan(u, ada)) return ganti('Pencarian yang sama persis sudah jalan, jadi nggak kutambah.', [baris(tombol('ubah', 'Ubah lagi', 1), tombol('atur', 'Atur'))]);
    if (!u.posisi.length || u.lat == null) return balas('Isi datanya dulu ya.', ulang());
    if (!await ambilJawaban(env, id)) return balas('Yang ini sudah kuproses. Mau nambah pencarian? Pencet **Masukin data**.');
    ctx.waitUntil(mulaiCari(env, i, u));
    return ganti('Bentar, aku siapin thread-nya...');
  }
  if (aksi === 'atur') {
    const ada = await daftarCari(env, id);
    return balas(`${ada.length ? `**Pencarianmu** (${ada.length} dari ${MAKS_CARI})${u.status === 'jeda' ? ', lagi dijeda' : ''}\n${urutan(ada)}` : 'Belum ada pencarian yang jalan.'}`.slice(0, 2000), [
      ...(ada.length ? [pilihHenti(ada)] : []),
      baris(tombol('ubah', 'Tambah pencarian', 1), ...(ada.length ? [u.status === 'jeda' ? tombol('lanjut', 'Lanjutkan semua', 3) : tombol('jeda', 'Jeda semua')] : []), tombol('reset', 'Ulang dari awal'), tombol('hapus', 'Hapus dataku', 4))]);
  }
  if (aksi === 'reset') return ganti('Yakin mau ulang dari awal?\n\nSemua pencarian dihentikan. Semua thread beserta lokernya dihapus **permanen**, termasuk isi **Yang disimpan** dan **Yang dibuang**. CV dan profilmu tetap ada.', [baris(tombol('reset!', 'Ya, hapus dan ulang', 4), tombol('atur', 'Nggak jadi'))]);
  if (aksi === 'reset!') { await mulaiUlang(env, u); return { type: 7, data: pesanUlang(u) }; }
  if (aksi === 'uj') {
    const j = JENIS.filter((x) => pilih.includes(x)); if (j.length) { u.jenis = j; await jalan(env, 'UPDATE user SET jenis = ?2 WHERE id = ?1', id, JSON.stringify(j)); }
    return { type: 7, data: pesanUlang(u) };
  }
  if (aksi === 'jeda') { await jalan(env, "UPDATE user SET status = 'jeda' WHERE id = ?1 AND status = 'aktif'", id); return ganti('Dijeda. Loker baru nggak dikirim sampai kamu lanjutkan.', [baris(tombol('lanjut', 'Lanjutkan', 3))]); }
  if (aksi === 'lanjut') { await jalan(env, "UPDATE user SET status = 'aktif', keluar_at = NULL WHERE id = ?1 AND status = 'jeda'", id); return ganti('Lanjut! Loker baru kukirim lagi.'); }
  if (aksi === 'hapus') return ganti('Yakin? CV, profil, dan riwayat lokermu dihapus permanen, dan semua thread-nya ditutup.', [baris(tombol('hapus!', 'Ya, hapus', 4), tombol('atur', 'Nggak jadi'))]);
  if (aksi === 'hapus!') {
    const utas = await semuaUtas(env, id); await hapusUser(env, id);
    ctx.waitUntil(new Promise((ok) => setTimeout(ok, 1500)).then(() => tutupUtas(env, utas, { locked: true })));
    return ganti('Semua datamu sudah dihapus. Makasih sudah nyoba!');
  }
  if (aksi === 'gh' || aksi === 'lp') return pindah(env, ctx, i, u, aksi === 'gh' ? 'hijau' : 'merah', Number(a) || 0);
  // Klik di kartu loker. Selalu dibatasi ke kiriman milik user yang mengeklik.
  const nomor = (aksi === 'S' || aksi === 'T' ? pilih : [a]).map(Number).filter(Number.isInteger).slice(0, 10);
  if (aksi === 's' || aksi === 'S' || aksi === 't' || aksi === 'T') {
    const jadi = aksi.toLowerCase() === 's' ? 'simpan' : 'tidak';
    const r = await jalan(env, 'UPDATE kiriman SET klik = ?2, klik_alasan = NULL WHERE user_id = ?1 AND loker_id IN (SELECT value FROM json_each(?3))', id, jadi, JSON.stringify(nomor));
    if (!r.meta?.changes) return balas('Loker ini bukan dari pencarianmu.');
    if (jadi === 'simpan') return balas(nomor.length > 1 ? `${nomor.length} loker disimpan.` : 'Disimpan.', [baris(tombol('ls:0', 'Lihat yang disimpan'))]);
    return balas('Oke, kubuang. Apanya yang nggak cocok?', [baris(...Object.entries(ALASAN).map(([k, l]) => tombol(`r:${k}:${nomor.join('.')}`.slice(0, 100), l)))]);
  }
  if (aksi === 'r' && ALASAN[a]) {
    await jalan(env, "UPDATE kiriman SET klik_alasan = ?2 WHERE user_id = ?1 AND klik = 'tidak' AND loker_id IN (SELECT value FROM json_each(?3))", id, a, JSON.stringify(String(b || '').split('.').map(Number).filter(Number.isInteger)));
    return ganti('Sip, kucatat biar berikutnya lebih pas.');
  }
  return balas('Tombol ini sudah tidak dipakai.');
}
