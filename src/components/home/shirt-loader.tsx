// The contour mesh paints with the server HTML, before the WebGL chunk arrives.
const outline =
  "M94 21 Q120 31 146 21 L183 34 Q204 47 226 94 Q210 108 188 113 L181 99 Q176 141 183 206 Q123 217 57 206 Q64 141 59 99 L52 113 Q30 108 14 94 Q36 47 57 34 Z";

export function ShirtLoader({ visible }: { visible: boolean }) {
  return (
    <div
      data-testid="shirt-loader"
      aria-hidden={!visible}
      className={`shirt-loader pointer-events-none absolute inset-0 z-2 flex flex-col items-center justify-center gap-[5%] bg-[var(--ink)] motion-safe:transition-opacity motion-safe:duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <svg viewBox="0 0 240 224" className="h-[65%] max-w-full text-[var(--lime)]" aria-hidden>
        <defs>
          <clipPath id="tee-cut">
            <path d={outline} />
          </clipPath>
          <linearGradient id="tee-light" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity="0" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".24" />
          </linearGradient>
          <g id="tee-half" fill="none">
            <path d="M57 34 Q73 54 59 99 M94 21 C94 53 120 53 120 53 M89 22 C89 58 120 58 120 58 M18 86 Q36 102 55 106" />
            <g strokeOpacity=".46" strokeWidth=".75">
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d={`M52 ${42 + i * 14} q26 12 68 12`} />
              ))}
              {Array.from({ length: 5 }, (_, i) => (
                <path key={i} d={`M${66 + i * 11} 20 q${14 - i * 3} 60 7 108 t0 92`} />
              ))}
              <path d="M44 38 Q69 53 42 113 M35 54 Q51 69 28 110 M30 54 Q40 66 64 72 M21 70 Q37 86 61 90" />
            </g>
          </g>
        </defs>
        <g clipPath="url(#tee-cut)" stroke="currentColor">
          <g opacity=".78">
            <use href="#tee-half" />
            <use href="#tee-half" transform="translate(240 0) scale(-1 1)" />
            <path fill="none" d="M120 26 V212 M52 199 Q120 210 188 199" />
          </g>
          <g className="shirt-sheen">
            <rect y="-74" width="240" height="74" fill="url(#tee-light)" stroke="none" />
            <path d="M0 0 H240" strokeWidth="2" />
          </g>
        </g>
        <path d={outline} fill="none" stroke="currentColor" strokeOpacity=".32" />
        <path className="shirt-outline" pathLength="1" d={outline} fill="none" stroke="currentColor" strokeLinejoin="round" />
      </svg>
      <span aria-hidden className="lux-mono text-center text-[11px] tracking-[0.12em] text-[var(--muted)] uppercase">
        Preparing 3D preview
      </span>
      {visible && <span className="sr-only" role="status">Preparing the interactive 3D preview</span>}
    </div>
  );
}
