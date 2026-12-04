// The chalkboard drawing from screens/dashboard/error.html, one scene per state. Decorative only.
export type ErrorKind = 404 | 403 | 500;

const k = "stroke-ink [stroke-linecap:round] [stroke-linejoin:round]"; // .board .k
const kLine = `${k} fill-none`; // .board path.k
const ln = "fill-none stroke-[#D9D0BD] [stroke-linecap:round]"; // .board .ln
const chalk = "[stroke-dasharray:100] animate-chalk";
const bob = "[transform-box:fill-box] origin-center animate-bob";

export function BoardArt({ kind, className }: { kind: ErrorKind; className?: string }) {
  return (
    <svg viewBox="0 0 520 400" aria-hidden="true" strokeWidth={3.2} className={className}>
      <rect x="40" y="40" width="440" height="270" rx="14" fill="#FFFDF8" className={k} />
      <path d="M30 310h460" className={kLine} strokeWidth={10} />
      <path d="M110 316l-26 74M410 316l26 74" className={kLine} />
      <rect x="380" y="298" width="46" height="10" rx="3" fill="#E9502E" />
      {kind === 404 && (
        <g>
          <circle cx="260" cy="175" r="42" fill="#FFC22E" className={k} />
          <path d="M228 150l-60-42M292 150l60-42M228 200l-60 42" className={`${kLine} ${chalk}`} pathLength={100} />
          <rect x="88" y="84" width="110" height="44" rx="22" fill="#FFFDF8" className={k} />
          <rect x="322" y="84" width="110" height="44" rx="22" fill="#FFFDF8" className={k} />
          <rect x="88" y="222" width="110" height="44" rx="22" fill="#FFFDF8" className={k} />
          <rect x="322" y="222" width="110" height="44" rx="22" fill="none" className={k} strokeDasharray="8 9" />
          <path d="M292 200l30 22" className={kLine} strokeDasharray="6 8" />
          <text x="377" y="255" textAnchor="middle" fontWeight={800} fontSize={30} fill="#E9502E" className={`font-display ${bob}`}>
            ?
          </text>
          <path d="M112 106h62M346 106h62M112 244h62" className={ln} strokeWidth={5} />
        </g>
      )}
      {kind === 403 && (
        <g>
          <path d="M214 160v-28a46 46 0 0 1 92 0v28" className={kLine} strokeWidth={8} />
          <rect x="190" y="158" width="140" height="110" rx="18" fill="#FFC22E" className={k} />
          <circle cx="260" cy="203" r="12" fill="#1A1712" />
          <path d="M260 210v28" className={kLine} strokeWidth={8} />
          <path d="M100 90h60M100 112h40M360 230h60M380 252h40" className={`${ln} ${chalk}`} pathLength={100} strokeWidth={5} />
        </g>
      )}
      {kind === 500 && (
        <g>
          <path d="M110 200c30-60 60 40 90-10s60 30 90-20 60 40 110-10" className={`fill-none stroke-blue [stroke-linecap:round] ${chalk}`} pathLength={100} />
          <g className={bob}>
            <rect x="190" y="236" width="52" height="18" rx="5" fill="#FFFDF8" className={k} transform="rotate(-14 216 245)" />
          </g>
          <rect x="262" y="236" width="40" height="18" rx="5" fill="#FFFDF8" className={k} transform="rotate(12 282 245)" />
          <path d="M248 226l6-14M256 236l14-6M240 222l-4-14" className={kLine} strokeWidth={2.6} />
          <path d="M100 90h80M100 112h50" className={ln} strokeWidth={5} />
        </g>
      )}
    </svg>
  );
}
