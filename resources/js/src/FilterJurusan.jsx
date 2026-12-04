// Filter "Jurusan": dropdown hanya menampilkan jurusan, tetapi pencocokan memakai seluruh prodi di bawah jurusan itu
// (nama prodi/homebase dari Academia). Dipakai di daftar honor, verifikasi, dan pengguna.

// Satu prodi: 'Nama (D3)'. Nama lain (mis. "d.h." atau singkatan) dipisah ' / ' dan semuanya dipakai untuk mencocokkan.
export const JURUSAN_PRODI = [
  { nama: 'Teknik Sipil', prodi: [
    'Konstruksi Sipil (D3)', 'Konstruksi Gedung (D3)',
    'Teknik Perancangan Jalan dan Jembatan (D4)', 'Teknik Konstruksi Gedung (D4)',
  ] },
  { nama: 'Teknik Mesin', prodi: [
    'Teknik Mesin (D3)', 'Teknik Mesin - Kampus Kab. Demak (D3)', 'Teknik Konversi Energi (D3)', 'Alat Berat (D3)',
    'Manufaktur (D4)', 'Teknologi Rekayasa Manufaktur / d.h. Manufaktur (D4)',
    'Manufaktur - Kampus Kota Pekalongan (D4)', 'Teknologi Rekayasa Manufaktur - Kampus Kota Pekalongan / d.h. Manufaktur (D4)',
    'Pembangkit Tenaga Listrik (D4)', 'Teknologi Rekayasa Pembangkit Energi / d.h. Pembangkit Tenaga Listrik (D4)',
    'Teknologi Rekayasa Konversi Energi (D4)', 'Teknologi Rekayasa Pemeliharaan Alat Berat (D4)',
  ] },
  { nama: 'Teknik Elektro', prodi: [
    'Elektronika Industri (D3)', 'Teknik Listrik (D3)', 'Telekomunikasi (D3)',
    'Instrumentasi Kontrol Industri (D4)', 'Teknik Otomasi Listrik Industri (D4)', 'Broadband Multimedia (D4)',
  ] },
  { nama: 'Teknik Grafika dan Penerbitan', prodi: [
    'Penerbitan (D3)', 'Teknik Grafika (D3)', 'Desain Grafis (D4)',
    'Teknologi Industri Cetak Kemasan (D4)', 'Teknologi Rekayasa Cetak dan Grafis 3 Dimensi (D4)',
  ] },
  { nama: 'Teknik Informatika dan Komputer', prodi: [
    'Teknik Komputer dan Jaringan (D1)', 'Teknik Informatika (D4)', 'Teknik Multimedia Digital (D4)',
    'Teknik Multimedia dan Jaringan (D4)', 'Rekayasa Keamanan Siber (D4)',
  ] },
  { nama: 'Akuntansi', prodi: [
    'Akuntansi (D3)', 'Keuangan dan Perbankan (D3)', 'Manajemen Pemasaran / WNBK (D3)',
    'Akuntansi Keuangan (D4)', 'Keuangan dan Perbankan (D4)', 'Keuangan dan Perbankan Syariah (D4)', 'Manajemen Keuangan (D4)',
  ] },
  { nama: 'Administrasi Niaga', prodi: [
    'Administrasi Bisnis (D3)', 'Administrasi Bisnis Terapan (D4)',
    'Usaha Jasa Konvensi, Perjalanan Insentif dan Pameran / MICE (D4)',
    'Usaha Jasa Konvensi, Perjalanan Insentif dan Pameran / MICE - Kampus Kab. Demak (D4)',
    'Bahasa Inggris untuk Komunikasi Bisnis dan Profesional (D4)',
  ] },
  { nama: 'Pascasarjana', prodi: ['Magister Rekayasa Teknologi Manufaktur (S2)', 'Magister Teknik Elektro (S2)'] },
];

const STOP = new Set(['dan', 'untuk', 'of', 'the']);
const rapikan = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !STOP.has(t))
    .join(' ');

// "Teknik Mesin - Kampus Kab. Demak (D3)" -> { nama: ['teknik mesin'], kampus: 'demak', jenjang: 'D3' }
function uraiOpsi(teks) {
  const j = teks.match(/\((D[134]|S2)\)\s*$/);
  const tanpaJenjang = teks.replace(/\s*\((D[134]|S2)\)\s*$/, '');
  const k = tanpaJenjang.match(/\s-\s*Kampus\s+(?:Kab\.?|Kota)?\s*([A-Za-z]+)/i);
  const inti = tanpaJenjang.replace(/\s-\s*Kampus.*$/i, '').replace(/^magister(?:\s+terapan)?\s+/i, '');
  const nama = inti.split(/\s\/\s(?:d\.h\.\s*)?/i).map(rapikan).filter(Boolean);

  return { nama, kampus: k ? k[1].toLowerCase() : '', jenjang: j ? j[1] : null };
}

// Nama homebase dari Academia, mis. "Sarjana Terapan - Instrumentasi dan Kontrol Industri" atau "Diploma Tiga Akuntansi"
function uraiHomebase(teks) {
  let s = String(teks || '').trim();
  let jenjang = null;
  const k = s.match(/kampus\s+(?:kab\.?|kota)?\s*([A-Za-z]+)/i);
  s = s.replace(/[-–(]?\s*kampus.*$/i, '').trim();
  const awalan = [
    [/^sarjana\s+terapan\b/i, 'D4'], [/^diploma\s+(?:iv|empat|4)\b/i, 'D4'], [/^diploma\s+(?:iii|tiga|3)\b/i, 'D3'],
    [/^diploma\s+(?:i|satu|1)\b/i, 'D1'], [/^magister(?:\s+terapan)?\b/i, 'S2'],
  ];
  for (const [re, jj] of awalan) {
    if (re.test(s)) {
      jenjang = jj;
      s = s.replace(re, '');
      break;
    }
  }
  s = s.replace(/^[\s\-–:]+/, '');

  return { inti: rapikan(s), kampus: k ? k[1].toLowerCase() : '', jenjang };
}

// kata umum yang sering berbeda antara nama resmi dan nama di Academia
const UMUM = new Set(['teknologi', 'rekayasa', 'teknik', 'terapan', 'program', 'studi', 'prodi']);
const inti = (t) => t.split(' ').filter((w) => !UMUM.has(w)).join(' ');
function namaCocok(daftarNama, h) {
  if (!h) return false;
  const hi = inti(h);
  return daftarNama.some((n) => {
    if (n === h) return true;
    const ni = inti(n);
    // cocok bila inti nama sama, atau salah satunya memuat yang lain (min. 2 kata agar tidak terlalu longgar)
    return !!hi && !!ni && (ni === hi || ((` ${ni} `).includes(` ${hi} `) || (` ${hi} `).includes(` ${ni} `)) && Math.min(hi.split(' ').length, ni.split(' ').length) >= 2);
  });
}

const PRODI_URAI = JURUSAN_PRODI.map((g) => g.prodi.map(uraiOpsi));

// nilai: '' (semua) | 'j<idx jurusan>' | 'p<idx jurusan>-<idx prodi>'
export function cocokJurusan(homebase, nilai) {
  if (!nilai) return true;
  if (!homebase) return false;
  const h = uraiHomebase(homebase);
  const cocokNama = (o) => namaCocok(o.nama, h.inti) && o.kampus === h.kampus;
  const cocok = (o) => cocokNama(o) && (!h.jenjang || !o.jenjang || h.jenjang === o.jenjang);
  const g = nilai.match(/^j(\d+)$/);
  if (g) {
    const idx = Number(g[1]);
    // homebase kadang hanya berisi nama jurusan (mis. "Teknik Informatika dan Komputer")
    if (rapikan(JURUSAN_PRODI[idx]?.nama) === h.inti) return true;
    return (PRODI_URAI[idx] || []).some(cocokNama); // tingkat jurusan: jenjang diabaikan
  }
  const p = nilai.match(/^p(\d+)-(\d+)$/);
  if (p) {
    const o = (PRODI_URAI[Number(p[1])] || [])[Number(p[2])];
    return !!o && cocok(o);
  }
  return false;
}

export default function FilterJurusan({ value, onChange, className = '' }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ||
        'bg-white border border-slate-300 rounded-full px-4 py-2 text-[14px] font-medium text-slate-700 focus:outline-none focus:border-[#1687F5] cursor-pointer max-w-[320px]'
      }
    >
      <option value="">Semua Jurusan</option>
      {JURUSAN_PRODI.map((g, gi) => (
        <option key={g.nama} value={`j${gi}`}>
          Jurusan {g.nama}
        </option>
      ))}
    </select>
  );
}