// Indikator memuat berupa lingkaran berputar (tanpa library, hanya SVG + Tailwind).

export function Spinner({ ukuran = 32, className = '', label = 'Memuat data' }) {
  return (
    <svg
      role="status"
      aria-label={label}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      className={`animate-spin text-[#1687F5] ${className}`}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// Lapisan tipis di atas tabel saat data diganti (misalnya pindah periode): data lama diredupkan dan spinner muncul.
// Pakai di dalam wadah ber-className "relative".
export function LapisMemuat({ tampil }) {
  if (!tampil) return null;
  return (
    <div className="absolute inset-0 z-10 flex items-start justify-center bg-white/70 backdrop-blur-[1px] pt-24 transition-opacity">
      <Spinner ukuran={40} />
    </div>
  );
}
