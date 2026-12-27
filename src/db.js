// Database D1. Tabel dibuat sendiri saat pertama jalan.
const SKEMA = [
  `CREATE TABLE IF NOT EXISTS user (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'baru', thread_id TEXT, setuju_at INTEGER, izin_latih INTEGER NOT NULL DEFAULT 0,
    posisi TEXT NOT NULL DEFAULT '[]', skill TEXT NOT NULL DEFAULT '[]', pengalaman TEXT NOT NULL DEFAULT '', minta TEXT NOT NULL DEFAULT '', lokasi TEXT NOT NULL DEFAULT '', label TEXT NOT NULL DEFAULT '',
    kode TEXT NOT NULL DEFAULT '', lat REAL, lon REAL, jenis TEXT NOT NULL DEFAULT '[]', umur INTEGER NOT NULL DEFAULT 7, min_gaji INTEGER NOT NULL DEFAULT 0, pemula INTEGER NOT NULL DEFAULT 0,
    cv TEXT, aktif_at INTEGER, batch_selesai INTEGER NOT NULL DEFAULT 0, nilai_sampai INTEGER NOT NULL DEFAULT 0, scan_at INTEGER NOT NULL DEFAULT 0, keluar_at INTEGER, dibuat_at INTEGER NOT NULL)`,
  'CREATE TABLE IF NOT EXISTS baca (user_id TEXT PRIMARY KEY, token TEXT NOT NULL, data TEXT NOT NULL, coba INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS tugas (id INTEGER PRIMARY KEY, kunci TEXT NOT NULL UNIQUE, posisi TEXT NOT NULL, kota TEXT NOT NULL, grup TEXT NOT NULL, urut INTEGER NOT NULL DEFAULT 0, terakhir INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS tugas_terakhir ON tugas (terakhir, urut)',
  // Pencarian yang jalan, maksimal 5 per user.
  `CREATE TABLE IF NOT EXISTS cari (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, posisi TEXT NOT NULL, skill TEXT NOT NULL, pengalaman TEXT NOT NULL DEFAULT '', label TEXT NOT NULL, kode TEXT NOT NULL, lat REAL, lon REAL, jenis TEXT NOT NULL,
    umur INTEGER NOT NULL, min_gaji INTEGER NOT NULL DEFAULT 0, pemula INTEGER NOT NULL DEFAULT 0, aktif_at INTEGER NOT NULL, batch_selesai INTEGER NOT NULL DEFAULT 0, nilai_sampai INTEGER NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS cari_user ON cari (user_id)',
  'CREATE TABLE IF NOT EXISTS cari_tugas (cari_id INTEGER NOT NULL, tugas_id INTEGER NOT NULL, PRIMARY KEY (cari_id, tugas_id)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS cari_tugas_t ON cari_tugas (tugas_id)',
  'CREATE TABLE IF NOT EXISTS halaman (url TEXT PRIMARY KEY, daftar INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS halaman_at ON halaman (at)',
  `CREATE TABLE IF NOT EXISTS loker (id INTEGER PRIMARY KEY AUTOINCREMENT, sidik TEXT NOT NULL UNIQUE, judul TEXT NOT NULL, perusahaan TEXT, gaji TEXT, gaji_max INTEGER, jenis TEXT NOT NULL, kota TEXT, kode_kab TEXT, lat REAL, lon REAL,
    alamat TEXT, remote INTEGER NOT NULL DEFAULT 0, tanggal INTEGER, link TEXT NOT NULL, sumber TEXT, syarat TEXT, tahun INTEGER, at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS loker_at ON loker (at)',
  "CREATE TABLE IF NOT EXISTS kiriman (user_id TEXT NOT NULL, loker_id INTEGER NOT NULL, nilai TEXT NOT NULL, alasan TEXT, jarak INTEGER, status TEXT NOT NULL DEFAULT 'antre', klik TEXT, klik_alasan TEXT, at INTEGER NOT NULL, PRIMARY KEY (user_id, loker_id)) WITHOUT ROWID",
  'CREATE INDEX IF NOT EXISTS kiriman_antre ON kiriman (status, user_id)',
  // cek = hasil pemeriksaan scam per loker. perusahaan = hasil pencarian perusahaan, dipakai ulang 60 hari. utas_cari = tiga thread untuk tiap pencarian.
  "CREATE TABLE IF NOT EXISTS cek (loker_id INTEGER PRIMARY KEY, lampu TEXT, alasan TEXT NOT NULL DEFAULT '', tanda TEXT NOT NULL DEFAULT '[]', kontak TEXT NOT NULL DEFAULT '[]', teks TEXT NOT NULL DEFAULT '', pertama INTEGER, ulang INTEGER, coba INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)",
  'CREATE TABLE IF NOT EXISTS perusahaan (nama TEXT PRIMARY KEY, hasil TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS utas_cari (cari_id INTEGER NOT NULL, lampu TEXT NOT NULL, user_id TEXT NOT NULL, thread_id TEXT NOT NULL, panduan INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (cari_id, lampu)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, jenis TEXT NOT NULL, pesan TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID',
];
const siap = new WeakSet();
export async function siapkan(env) {
  if (siap.has(env.DB)) return;
  const ada = await env.DB.prepare("SELECT v FROM meta WHERE k = 'skema'").first().catch(() => null);
  if (ada?.v !== '4') {
    await env.DB.batch(SKEMA.map((s) => env.DB.prepare(s)));
    // lampu di kiriman = thread tempat kartunya berada sekarang untuk user itu.
    for (const kolom of ['kiriman ADD COLUMN lampu TEXT', 'kiriman ADD COLUMN cari_id INTEGER', 'cari ADD COLUMN no INTEGER']) await env.DB.prepare(`ALTER TABLE ${kolom}`).run().catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; });
    // Dari versi satu pencarian per user: yang sedang jalan dipindah ke tabel cari. Daftar tugasnya diisi lagi oleh segarkanTugas.
    await env.DB.batch([`INSERT INTO cari (user_id, posisi, skill, pengalaman, label, kode, lat, lon, jenis, umur, min_gaji, pemula, aktif_at, batch_selesai, nilai_sampai)
      SELECT id, posisi, skill, pengalaman, label, kode, lat, lon, jenis, umur, min_gaji, pemula, COALESCE(aktif_at, 0), batch_selesai, nilai_sampai FROM user u WHERE status IN ('aktif', 'jeda') AND lat IS NOT NULL AND posisi != '[]' AND NOT EXISTS (SELECT 1 FROM cari c WHERE c.user_id = u.id)`,
      'UPDATE kiriman SET cari_id = (SELECT MIN(id) FROM cari c WHERE c.user_id = kiriman.user_id) WHERE cari_id IS NULL', "DELETE FROM meta WHERE k = 'grup' OR k LIKE 'rekap:%'", 'UPDATE cari SET no = (SELECT COUNT(*) FROM cari x WHERE x.user_id = cari.user_id AND x.id <= cari.id) WHERE no IS NULL'].map((s) => env.DB.prepare(s)));
    // Dari versi tiga thread per user: thread lama jadi milik pencarian pertama. Pencarian lain dibuatkan thread sendiri, isinya dipisah oleh langkahPisah.
    if (await satu(env, "SELECT 1 x FROM sqlite_master WHERE type = 'table' AND name = 'utas'")) {
      const pertama = '(SELECT MIN(id) FROM cari c WHERE c.user_id = u.user_id)';
      await env.DB.batch([`INSERT OR IGNORE INTO utas_cari (cari_id, lampu, user_id, thread_id, panduan) SELECT ${pertama}, lampu, user_id, thread_id, panduan FROM utas u WHERE ${pertama} IS NOT NULL`,
        "INSERT OR IGNORE INTO meta (k, v) SELECT 'pisah:' || user_id, '{}' FROM utas_cari WHERE lampu = 'hijau'",
        "UPDATE kiriman SET status = 'antre' WHERE status = 'kirim' AND cari_id IN (SELECT id FROM cari WHERE no > 1)", 'DROP TABLE utas'].map((s) => env.DB.prepare(s)));
    }
    await simpan(env, 'skema', '4');
  }
  // Tanpa index ini, mencari kiriman lewat loker_id membaca ribuan baris per loker dan jatah baca harian D1 habis.
  if (await ambil(env, 'index_loker') !== '1') { await jalan(env, 'CREATE INDEX IF NOT EXISTS kiriman_loker ON kiriman (loker_id, status)'); await simpan(env, 'index_loker', '1'); }
  siap.add(env.DB);
}
export const q = (env, sql, ...isi) => env.DB.prepare(sql).bind(...isi);
export const satu = (env, sql, ...isi) => q(env, sql, ...isi).first();
export const semua = async (env, sql, ...isi) => (await q(env, sql, ...isi).all()).results || [];
export const jalan = (env, sql, ...isi) => q(env, sql, ...isi).run();
export const ambil = async (env, k) => (await satu(env, 'SELECT v FROM meta WHERE k = ?1', k))?.v ?? null;
export const simpan = (env, k, v) => jalan(env, 'INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2', k, String(v));
export const tambah = (env, k, n) => jalan(env, 'INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = CAST(CAST(v AS INTEGER) + ?2 AS TEXT)', k, n);
// Log tidak pernah memuat isi CV, link portofolio, atau token.
export const catat = (env, jenis, e) => { const pesan = String(e?.message || e).slice(0, 200); console.error(jenis, pesan); return jalan(env, 'INSERT INTO log (at, jenis, pesan) VALUES (?1, ?2, ?3)', Date.now(), jenis, pesan).catch(() => {}); };

// Kolom kartu loker, dipakai semua daftar. asal = penilaian bot, lampu = thread tempatnya sekarang.
// untuk = pencarian asalnya, hanya diisi kalau user punya lebih dari satu.
export const KOLOM = 'k.loker_id, k.nilai, k.alasan, k.jarak, k.klik, COALESCE(k.lampu, c.lampu) lampu, c.lampu asal, c.alasan cek, (SELECT p.posisi FROM cari p WHERE p.id = k.cari_id AND (SELECT COUNT(*) FROM cari s WHERE s.user_id = k.user_id) > 1) untuk, l.*';
// Pencarian digabung dengan pemiliknya: id = user, cari_id = pencariannya.
export const PENCARIAN = 'SELECT c.id cari_id, c.user_id id, c.posisi, c.skill, c.pengalaman, c.label, c.kode, c.lat, c.lon, c.jenis, c.umur, c.min_gaji, c.pemula, c.aktif_at, c.batch_selesai, c.nilai_sampai, c.no, u.status FROM cari c JOIN user u ON u.id = c.user_id';
export const DARI = 'FROM kiriman k JOIN loker l ON l.id = k.loker_id LEFT JOIN cek c ON c.loker_id = k.loker_id';

export function bacaUser(b) { return b && { ...b, posisi: JSON.parse(b.posisi), skill: JSON.parse(b.skill), jenis: JSON.parse(b.jenis) }; }
export const user = async (env, id) => bacaUser(await satu(env, 'SELECT * FROM user WHERE id = ?1', id));

export async function hapusUser(env, id) {
  await env.DB.batch([
    q(env, 'DELETE FROM kiriman WHERE user_id = ?1', id), q(env, 'DELETE FROM baca WHERE user_id = ?1', id),
    q(env, 'DELETE FROM cari_tugas WHERE cari_id IN (SELECT id FROM cari WHERE user_id = ?1)', id), q(env, "DELETE FROM meta WHERE k IN (SELECT 'rekap:' || id FROM cari WHERE user_id = ?1)", id), q(env, 'DELETE FROM cari WHERE user_id = ?1', id), q(env, 'DELETE FROM utas_cari WHERE user_id = ?1', id), q(env, 'DELETE FROM user WHERE id = ?1', id), q(env, 'DELETE FROM meta WHERE k IN (?1, ?2, ?3, ?4)', `pisah:${id}`, `ulang:${id}`, `draf:${id}`, `balas:${id}`),
    q(env, 'DELETE FROM tugas WHERE id NOT IN (SELECT tugas_id FROM cari_tugas)'),
  ]);
}

// Teks CV dienkripsi AES-GCM. Kuncinya di secret CV_KEY, terpisah dari database.
async function kunci(env) {
  const raw = Buffer.from(String(env.CV_KEY || ''), 'base64');
  return raw.length === 32 ? crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) : null;
}
export async function enkripsi(env, isi, id) {
  const k = await kunci(env); if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(id) }, k, new TextEncoder().encode(isi));
  return Buffer.concat([iv, Buffer.from(c)]).toString('base64');
}
export async function dekripsi(env, data, id) {
  const b = Buffer.from(data, 'base64');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: new TextEncoder().encode(id) }, await kunci(env), b.subarray(12)));
}
