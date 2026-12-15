/**
 * The hero's loading state: a self-drawing shirt outline in the acid-lime
 * accent, with a soft sheen inside it. Inline SVG + CSS only, so it paints with
 * the server HTML and never competes with the 3D chunk for bandwidth.
 */
const SHIRT_PATH =
  "M70 30 L40 45 L15 80 L42 95 L55 82 L55 175 L145 175 L145 82 L158 95 L185 80 L160 45 L130 30 Q100 55 70 30 Z";

export function ShirtLoader({ visible }: { visible: boolean }) {
  return (
    <div
      data-testid="shirt-loader"
      className={`shirt-loader absolute inset-0 z-2 grid place-content-center justify-items-center gap-5 transition-opacity duration-500 ease-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      aria-hidden={!visible}
    >
      <svg viewBox="0 0 200 200" className="shirt-svg w-[min(46%,260px)]" aria-hidden>
        <defs>
          <linearGradient id="hero-shirt-sheen" x1="0" x2="1">
            <stop offset="0" stopColor="#c6f135" stopOpacity="0" />
            <stop offset="0.5" stopColor="#c6f135" stopOpacity="0.18" />
            <stop offset="1" stopColor="#c6f135" stopOpacity="0" />
          </linearGradient>
          <clipPath id="hero-shirt-clip">
            <path d={SHIRT_PATH} />
          </clipPath>
        </defs>
        <g clipPath="url(#hero-shirt-clip)">
          <rect className="shirt-sheen" x="-100" y="0" width="100" height="200" fill="url(#hero-shirt-sheen)" />
        </g>
        <path
          className="shirt-outline"
          pathLength={1}
          d={SHIRT_PATH}
          fill="none"
          stroke="var(--lime)"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </svg>
      <span className="lux-mono inline-flex items-center gap-2.5 rounded-full bg-white/[0.04] px-4 py-2.5 text-[11px] tracking-[0.2em] text-[var(--ivory)] uppercase ring-1 ring-[var(--hairline)]">
        <span className="shirt-loader-dot size-2 rounded-full bg-[var(--lime)]" />
        Preparing 3D preview
      </span>
      {visible && <span className="sr-only" role="status">Preparing the interactive 3D preview</span>}
    </div>
  );
}
