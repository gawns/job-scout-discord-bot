// Rekap yang men-tag user: tiap satu putaran pencarian selesai dan ada loker baru, dan tiap jam 7 pagi WIB.
import { semua, satu, ambil, simpan, catat, bacaUser, KOLOM, DARI, PENCARIAN } from './db.js';
import { bacaUtas } from './utas.js';
import { kirim, baris, tombol, jenisTeks, bersih } from './discord.js';

const WIB = 7 * 3600_000, SEHARI = 86400_000;
const urut = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ');

export async function isiRekap(env, u, sejak, pagi) {
  const [loker, hitung] = await Promise.all([
    semua(env, `SELECT ${KOLOM} ${DARI} WHERE k.cari_id = ?1 AND k.user_id = ?3 AND k.status = 'kirim' AND k.at >= ?2 ORDER BY k.nilai = 'cocok' DESC, l.perusahaan = '', l.tanggal IS NULL, COALESCE(k.jarak, 999), k.loker_id DESC LIMIT 500`, u.cari_id, sejak, u.id),
    satu(env, "SELECT COALESCE(SUM(status = 'bukan' AND at >= ?2), 0) bukan, COALESCE(SUM(status = 'kembar' AND at >= ?2), 0) kembar, COALESCE(SUM(klik = 'simpan'), 0) simpan, COALESCE(SUM(klik = 'tidak'), 0) buang FROM kiriman WHERE cari_id = ?1 AND user_id = ?3", u.cari_id, sejak, u.id),
  ]);
  const jenis = new Map(), sumber = new Map(), tambah = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const l of loker) {
    const j = new Set(JSON.parse(l.jenis)); if (l.remote) j.add('remote');
    for (const x of j.size ? j : ['']) tambah(jenis, jenisTeks[x] || 'Tidak disebut');
    tambah(sumber, l.sumber);
  }
  const cocok = loker.filter((l) => l.nilai === 'cocok').length, lampu = (x) => loker.filter((l) => (l.lampu || 'kuning') === x).length;
  const teks = [
    `<@${u.id}> ${pagi ? `pagi! Ini rekapan loker **${bersih(u.posisi.join(', '))}** sejak kemarin jam 7.` : `pencarian **${bersih(u.posisi.join(', '))}** kali ini selesai. Ini rekapannya.`}`, '',
    loker.length ? `**${loker.length} loker baru:** 🟢 ${lampu('hijau')} hijau, 🟡 ${lampu('kuning')} perlu dicek, 🔴 ${lampu('merah')} kelihatan scam` : 'Belum ada loker baru yang pas. Aku tetap nyari.',
    ...(loker.length ? [`**Kecocokan:** ${cocok} cocok, ${loker.length - cocok} masih nyambung`, `**Jenis:** ${urut(jenis, 7)}`, `**Sumber:** ${urut(sumber, 5)}`] : []),
    `**Nggak kukirim:** ${hitung.bukan} nggak cocok, ${hitung.kembar} kembar`, `**Punyamu:** 📌 ${hitung.simpan} disimpan, 🗑️ ${hitung.buang} dibuang`,
  ];
  const atas = loker.filter((l) => l.nilai === 'cocok' && l.lampu === 'hijau' && l.link.length <= 300).slice(0, 3).map((l, i) => `${i + 1}. [${bersih(`${l.judul}${l.perusahaan ? ` · ${l.perusahaan}` : ''}`.slice(0, 90))}](<${l.link.replace(/[<>\s]/g, encodeURIComponent)}>)`);
  if (atas.length) teks.push('', '**Coba lihat ini dulu:**', ...atas);
  return { jumlah: loker.length, pesan: { content: teks.join('\n').slice(0, 2000), allowed_mentions: { parse: [], users: [u.id] }, components: [baris(tombol('jk', 'Jenis kerja', 1), tombol('ls:0', 'Yang disimpan'), tombol('atur', 'Atur'))] } };
}

export async function langkahRekap(env, kini = Date.now()) {
  const wib = new Date(kini + WIB), hari = wib.toISOString().slice(0, 10), jam = wib.getUTCHours();
  for (const u of (await semua(env, `${PENCARIAN} WHERE u.status = 'aktif' AND c.batch_selesai = 1`)).map(bacaUser)) {
    try {
      const hijau = (await bacaUtas(env, u.cari_id)).hijau; if (!hijau) continue;
      const kunci = `rekap:${u.cari_id}`, awal = await ambil(env, kunci);
      let s = JSON.parse(awal || 'null'); // mulai = awal putaran, sejak = batas loker yang belum direkap
      if (!s) s = { hari, aktif: u.aktif_at, mulai: u.aktif_at, sejak: u.aktif_at };
      let isi = null;
      if (jam >= 7 && jam < 12 && s.hari !== hari) {
        isi = await isiRekap(env, u, Date.parse(`${hari}T00:00:00Z`) - SEHARI, true); // 00.00 UTC = 07.00 WIB
        s = { ...s, hari, sejak: kini };
      } else {
        const c = await satu(env, "SELECT (SELECT COUNT(*) FROM cari_tugas ut JOIN tugas t ON t.id = ut.tugas_id WHERE ut.cari_id = ?1 AND t.terakhir < ?2) sisa, (SELECT COUNT(*) FROM kiriman WHERE cari_id = ?1 AND status = 'antre') antre, (SELECT COALESCE(MAX(id), 0) FROM loker) akhir", u.cari_id, s.mulai);
        if (!c.sisa && !c.antre && u.nilai_sampai >= c.akhir) {
          s.mulai = kini;
          if (jam >= 7 && jam < 22) { const r = await isiRekap(env, u, s.sejak, false); if (r.jumlah) { isi = r; s.sejak = kini; } } // malam: digabung ke rekap jam 7
        }
      }
      const baru = JSON.stringify(s); if (baru !== awal) await simpan(env, kunci, baru); // dicatat dulu, supaya tidak men-tag dua kali kalau ada gangguan
      if (isi) await kirim(env, hijau, isi.pesan);
    } catch (e) { await catat(env, 'rekap', e); }
  }
}
