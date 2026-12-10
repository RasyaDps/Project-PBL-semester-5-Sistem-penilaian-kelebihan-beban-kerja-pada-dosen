import React from 'react';

// Komponen grafik ringan (tanpa library) untuk dashboard.
export const WARNA = {
  biru: '#1687F5',
  hijau: '#10B981',
  kuning: '#F59E0B',
  merah: '#EF4444',
  ungu: '#7C3AED',
  abu: '#94A3B8',
};

/** Kartu pembungkus grafik. */
export function PanelGrafik({ judul, sub, children, className = '' }) {
  return (
    <div className={`bg-white border border-slate-200 rounded-2xl p-6 shadow-sm ${className}`}>
      <h3 className="text-[16px] font-extrabold text-slate-900">{judul}</h3>
      {sub && <p className="text-[13px] text-slate-500 font-medium mt-0.5">{sub}</p>}
      <div className="mt-5">{children}</div>
    </div>
  );
}

export function Kosong({ teks = 'Belum ada data untuk ditampilkan.' }) {
  return <div className="py-10 text-center text-[14px] text-slate-400 font-medium">{teks}</div>;
}

/**
 * Donat. data: [{ label, nilai, warna }]. tengah: { judul, nilai } teks di tengah.
 */
export function GrafikDonat({ data, tengah, format = (n) => String(n) }) {
  const d = (data || []).filter((x) => Number(x.nilai) > 0);
  const total = d.reduce((a, x) => a + Number(x.nilai), 0);
  if (!total) return <Kosong />;

  const R = 56;
  const K = 2 * Math.PI * R;
  let geser = 0;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg viewBox="0 0 160 160" className="w-[170px] h-[170px] shrink-0" role="img" aria-label={tengah?.judul || 'Grafik donat'}>
        <circle cx="80" cy="80" r={R} fill="none" stroke="#F1F5F9" strokeWidth="22" />
        {d.map((x) => {
          const panjang = (Number(x.nilai) / total) * K;
          const el = (
            <circle
              key={x.label}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={x.warna || WARNA.biru}
              strokeWidth="22"
              strokeDasharray={`${panjang} ${K - panjang}`}
              strokeDashoffset={-geser}
              transform="rotate(-90 80 80)"
            >
              <title>{`${x.label}: ${format(x.nilai)}`}</title>
            </circle>
          );
          geser += panjang;
          return el;
        })}
        {tengah && (
          <>
            <text x="80" y="78" textAnchor="middle" className="fill-slate-900" style={{ fontSize: 22, fontWeight: 800 }}>
              {tengah.nilai}
            </text>
            <text x="80" y="96" textAnchor="middle" className="fill-slate-500" style={{ fontSize: 10, fontWeight: 600 }}>
              {tengah.judul}
            </text>
          </>
        )}
      </svg>
      <ul className="flex-1 w-full flex flex-col gap-2.5">
        {(data || []).map((x) => (
          <li key={x.label} className="flex items-center justify-between gap-4 text-[14px] font-medium text-slate-700">
            <span className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: x.warna || WARNA.biru }}></span>
              {x.label}
            </span>
            <span className="font-extrabold text-slate-900">{format(x.nilai)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Batang mendatar. data: [{ label, nilai, warna }]. */
export function GrafikBatang({ data, format = (n) => String(n) }) {
  const d = data || [];
  const maks = Math.max(0, ...d.map((x) => Number(x.nilai) || 0));
  if (!d.length || !maks) return <Kosong />;
  return (
    <ul className="flex flex-col gap-3.5">
      {d.map((x) => (
        <li key={x.label}>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="text-[13.5px] font-semibold text-slate-700 truncate" title={x.label}>
              {x.label}
            </span>
            <span className="text-[13.5px] font-extrabold text-slate-900 shrink-0">{format(x.nilai)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.max(2, ((Number(x.nilai) || 0) / maks) * 100)}%`, background: x.warna || WARNA.biru }}
            ></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Kolom tegak (mis. honor per minggu). data: [{ label, nilai }]. */
export function GrafikKolom({ data, format = (n) => String(n), warna = WARNA.biru, tinggi = 180 }) {
  const d = data || [];
  const maks = Math.max(0, ...d.map((x) => Number(x.nilai) || 0));
  if (!d.length || !maks) return <Kosong />;
  return (
    <div className="overflow-x-auto">
      <div className="flex items-end gap-2 min-w-max px-1" style={{ height: tinggi + 28 }}>
        {d.map((x) => {
          const h = Math.max(3, ((Number(x.nilai) || 0) / maks) * tinggi);
          return (
            <div key={x.label} className="flex flex-col items-center justify-end gap-1.5 w-[34px]" title={`${x.label}: ${format(x.nilai)}`}>
              <div className="w-full rounded-t-md transition-all" style={{ height: h, background: warna }}></div>
              <span className="text-[11px] font-semibold text-slate-500">{x.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Grafik batang tegak yang melebar penuh (tanpa library), dengan garis bantu sumbu Y.
 * data: [{ label, nilai, warna }]. Nilai ditampilkan di atas batang.
 */
export function GrafikBatangTegak({ data, format = (n) => String(n), warna = WARNA.biru, tinggi = 240 }) {
  const d = data || [];
  const maks = Math.max(0, ...d.map((x) => Number(x.nilai) || 0));
  if (!d.length || !maks) return <Kosong />;

  const garis = [1, 0.75, 0.5, 0.25, 0];
  return (
    <div className="w-full pt-6">
      <div className="flex gap-3">
        {/* sumbu Y: tiap label sejajar dengan garis bantunya */}
        <div className="relative shrink-0 w-20 text-right text-[11px] font-semibold text-slate-400" style={{ height: tinggi }}>
          {garis.map((g) => (
            <span key={g} className="absolute right-0 leading-none whitespace-nowrap" style={{ bottom: `${g * 100}%`, transform: 'translateY(50%)' }}>
              {g === 0 ? '0' : format(maks * g)}
            </span>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          {/* area batang + garis bantu */}
          <div className="relative" style={{ height: tinggi }}>
            {garis.map((g) => (
              <div key={g} className="absolute left-0 right-0 border-t border-slate-100" style={{ bottom: `${g * 100}%` }}></div>
            ))}
            <div className="absolute inset-0 flex items-end justify-around gap-4 px-3">
              {d.map((x) => {
                const persen = Math.max(1.5, ((Number(x.nilai) || 0) / maks) * 100);
                return (
                  <div key={x.label} className="relative flex-1 max-w-[88px] h-full" title={`${x.label}: ${format(x.nilai)}`}>
                    <div className="absolute left-0 right-0 rounded-t-lg transition-all" style={{ bottom: 0, height: `${persen}%`, background: x.warna || warna }}></div>
                    <span
                      className="absolute left-1/2 text-[12px] font-extrabold text-slate-900 whitespace-nowrap"
                      style={{ bottom: `calc(${persen}% + 4px)`, transform: 'translateX(-50%)' }}
                    >
                      {format(x.nilai)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* label sumbu X */}
          <div className="flex justify-around gap-4 px-3 mt-2 border-t border-slate-200 pt-2">
            {d.map((x) => (
              <span key={x.label} className="flex-1 max-w-[88px] text-center text-[12px] font-semibold text-slate-600 leading-tight break-words" title={x.label}>
                {x.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}