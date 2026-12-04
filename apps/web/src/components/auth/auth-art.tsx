import { ShieldCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { localeOf } from "@/i18n/locales";

// The yellow art panel of login.html and forgot-password.html: a line, the staff scene, a note.
// The scene is copied from the screens; their `.k`, `.kt`, `.kf` rules are CSS, so they win over
// the shapes' own stroke attributes, and these classes do the same.
const ink = "stroke-ink [stroke-linecap:round] [stroke-linejoin:round]";
const k = `${ink} [stroke-width:3.2]`;
const kf = `${ink} [stroke-width:2.4]`;
const kt = `${kf} fill-none`;
const chalk = "[stroke-dasharray:100] animate-[chalk_7s_var(--ease-out)_infinite]";
const point = "[transform-box:fill-box] origin-bottom-left animate-point";
const tab = "[transform-box:fill-box] origin-center animate-float";
const tick = "[stroke-dasharray:30] [stroke-dashoffset:30] animate-tick";
const tickD2 = "[animation-delay:.5s]";
const tickD3 = "[animation-delay:1s]";
const blink = "[transform-box:fill-box] origin-center animate-blink";
const twinkle = "[transform-box:fill-box] origin-center animate-twinkle";
const twinkleD2 = "[animation-delay:-.8s]";
const twinkleD3 = "[animation-delay:-1.6s]";

export async function AuthArt({ say, noteTitle, noteBody }: { say: string; noteTitle: string; noteBody: string }) {
  const t = await getTranslations("auth.art");
  // "Homework" is longer than واجب; keep it clear of its icon.
  const homeworkSize = localeOf(await getLocale()) === "en" ? "text-[13.5px]" : "";
  return (
    <aside
      aria-label={t("label")}
      className="auth-ripples flex animate-enter flex-col justify-between gap-[18px] overflow-hidden rounded-panel bg-sun p-[clamp(24px,3vw,40px)] [animation-delay:.16s] max-[920px]:-order-1"
    >
      <p className="max-w-[19ch] font-display text-[clamp(26px,2.5vw,40px)] leading-[1.25] font-extrabold">{say}</p>
      <svg viewBox="0 0 600 430" role="img" aria-label={t("scene")} className="mx-auto w-full max-w-[620px]">
        <path d="M20 404 H580" strokeWidth={3} className={kt} />
        <path d="M60 414 H160 M420 414 H540" strokeDasharray="6 9" className={kt} />
        <path d="M296 330 L280 404 M524 330 L540 404" fill="none" className={k} />
        <rect x={250} y={40} width={320} height={250} rx={12} fill="#FFFDF8" className={k} />
        <rect x={250} y={290} width={320} height={16} rx={5} fill="#1A1712" />
        <rect x={470} y={282} width={40} height={10} rx={3} fill="#E9502E" strokeWidth={2} className={kf} />
        <g>
          <path pathLength={100} d="M384 146 L344 116" fill="none" stroke="#1A1712" strokeWidth={2.6} strokeLinecap="round" className={chalk} />
          <path pathLength={100} d="M436 146 L476 116" fill="none" stroke="#1A1712" strokeWidth={2.6} strokeLinecap="round" className={chalk} />
          <path pathLength={100} d="M384 190 L344 212" fill="none" stroke="#1A1712" strokeWidth={2.6} strokeLinecap="round" className={chalk} />
          <path pathLength={100} d="M436 190 L476 212" fill="none" stroke="#1A1712" strokeWidth={2.6} strokeLinecap="round" className={chalk} />
          <circle cx={410} cy={168} r={40} fill="#FFC22E" className={k} />
          <text x={410} y={176} textAnchor="middle" fontWeight={800} fontSize={21} fill="#1A1712" className="font-display">{t("lesson")}</text>
          <rect x={264} y={74} width={120} height={42} rx={21} fill="#FFFDF8" strokeWidth={2.6} className={k} />
          <circle cx={363} cy={95} r={14} fill="#E2EAFC" strokeWidth={2} className={kf} />
          <path d="M358 88 l12 7 -12 7 z" fill="#1F47B0" />
          <text x={309} y={101} textAnchor="middle" fontWeight={600} fontSize={16} fill="#1A1712" className="font-body">{t("video")}</text>
          <rect x={436} y={74} width={120} height={42} rx={21} fill="#FFFDF8" strokeWidth={2.6} className={k} />
          <circle cx={535} cy={95} r={14} fill="#DDF1E8" strokeWidth={2} className={kf} />
          <path d="M529 86 h8 l4 4 v13 h-12 z M532 94 h6 M532 98 h6" stroke="#22694F" strokeWidth={1.8} className={kt} />
          <text x={481} y={101} textAnchor="middle" fontWeight={600} fontSize={16} fill="#1A1712" className="font-body">{t("file")}</text>
          <rect x={264} y={212} width={120} height={42} rx={21} fill="#FFFDF8" strokeWidth={2.6} className={k} />
          <circle cx={363} cy={233} r={14} fill="#FDE3DC" strokeWidth={2} className={kf} />
          <path d="M356 233 l5 5 9 -10" stroke="#A5341B" strokeWidth={2.6} className={kt} />
          <text x={309} y={239} textAnchor="middle" fontWeight={600} fontSize={16} fill="#1A1712" className="font-body">{t("quiz")}</text>
          <rect x={436} y={212} width={120} height={42} rx={21} fill="#FFFDF8" strokeWidth={2.6} className={k} />
          <circle cx={535} cy={233} r={14} fill="#FFE9B0" strokeWidth={2} className={kf} />
          <path d="M528 241 l3 -8 9 -9 5 5 -9 9 z" fill="#FFC22E" strokeWidth={1.6} className={kf} />
          <text x={481} y={239} textAnchor="middle" fontWeight={600} fontSize={16} fill="#1A1712" className={`font-body ${homeworkSize}`}>{t("homework")}</text>
        </g>
        <g>
          <path d="M206 404 l6 -96 h22 l4 96 z M178 404 l2 -96 h24 l-2 96 z" fill="#1A1712" className={k} />
          <path d="M168 404 h38 M206 404 h40" strokeWidth={5} className={k} />
          <path d="M158 312 C 156 252, 172 216, 208 212 C 244 216, 256 252, 254 312 Z" fill="#1A1712" className={k} />
          <path d="M194 214 L208 238 L222 214 Z" fill="#FFFDF8" className={kf} />
          <path d="M208 226 l-5 8 5 26 5 -26 z" fill="#FFC22E" strokeWidth={1.8} className={kf} />
          <path d="M168 236 C 158 266, 156 290, 162 306" fill="none" strokeWidth={18} className={k} />
          <path d="M168 236 C 158 266, 156 290, 162 306" fill="none" stroke="#1A1712" strokeWidth={12} strokeLinecap="round" />
          <circle cx={163} cy={310} r={9} fill="#FFFDF8" className={kf} />
          <g className={point}>
            <path d="M240 232 C 262 214, 276 196, 288 178" fill="none" stroke="#1A1712" strokeWidth={18} strokeLinecap="round" />
            <circle cx={292} cy={172} r={9} fill="#FFFDF8" className={kf} />
            <path d="M296 166 l14 -16" stroke="#1A1712" strokeWidth={7} strokeLinecap="round" />
            <path d="M306 154 l6 -7" stroke="#E9502E" strokeWidth={7} strokeLinecap="round" />
          </g>
          <path d="M198 196 v18 h20 v-18" fill="#FFFDF8" className={kf} />
          <circle cx={181} cy={166} r={7} fill="#FFFDF8" className={kf} />
          <ellipse cx={208} cy={162} rx={28} ry={32} fill="#FFFDF8" className={k} />
          <path d="M180 156 C 178 134, 194 124, 210 125 C 226 126, 238 136, 236 152 C 230 144, 220 141, 212 142 C 202 143, 192 142, 186 146 C 183 149, 181 152, 180 156 Z" fill="#1A1712" className={kf} />
          <circle cx={203} cy={163} r={8} fill="#FFFDF8" className={kf} />
          <circle cx={225} cy={163} r={8} fill="#FFFDF8" className={kf} />
          <path d="M211 163 h6" className={kt} />
          <circle cx={204} cy={164} r={2.4} fill="#1A1712" className={blink} />
          <circle cx={226} cy={164} r={2.4} fill="#1A1712" className={blink} />
          <path d="M208 180 q8 6 16 0" className={kt} />
        </g>
        <g>
          <path d="M84 404 l4 -84 h20 l2 84 z M58 404 l2 -84 h22 l-2 84 z" fill="#1A1712" className={k} />
          <path d="M50 404 h34 M84 404 h32" strokeWidth={5} className={k} />
          <path d="M44 326 C 42 274, 56 244, 86 240 C 116 244, 128 274, 126 326 Z" fill="#3F9D7B" className={k} />
          <path d="M74 242 Q86 252 98 242" className={kt} />
          <rect x={102} y={270} width={14} height={10} rx={2} fill="#FFFDF8" strokeWidth={1.8} className={kf} />
          <path d="M60 268 C 70 292, 92 300, 112 298" fill="none" stroke="#1A1712" strokeWidth={16} strokeLinecap="round" />
          <path d="M60 268 C 70 292, 92 300, 112 298" fill="none" stroke="#3F9D7B" strokeWidth={10} strokeLinecap="round" />
          <g className={tab}>
            <rect x={108} y={250} width={64} height={48} rx={8} fill="#FFFDF8" className={k} />
            <path d="M118 264 l4 4 8 -8" fill="none" stroke="#3F9D7B" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={tick} />
            <path d="M118 278 l4 4 8 -8" fill="none" stroke="#3F9D7B" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={`${tick} ${tickD2}`} />
            <path d="M118 292 l4 4 8 -8" fill="none" stroke="#3F9D7B" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={`${tick} ${tickD3}`} />
            <path d="M136 264 h26 M136 278 h20 M136 292 h24" strokeWidth={2.2} opacity={.5} className={kt} />
          </g>
          <circle cx={114} cy={296} r={8} fill="#FFFDF8" className={kf} />
          <path d="M78 226 v16 h18 v-16" fill="#FFFDF8" className={kf} />
          <circle cx={62} cy={200} r={6} fill="#FFFDF8" className={kf} />
          <circle cx={112} cy={200} r={6} fill="#FFFDF8" className={kf} />
          <ellipse cx={87} cy={198} rx={25} ry={29} fill="#FFFDF8" className={k} />
          <path d="M62 194 C 60 174, 74 164, 88 165 C 102 165, 114 174, 112 192 C 108 184, 104 180, 98 179 C 92 184, 78 184, 68 183 C 65 186, 63 190, 62 194 Z" fill="#1A1712" className={kf} />
          <path d="M60 198 C 58 168, 116 168, 114 198" strokeWidth={3} className={kt} />
          <rect x={55} y={192} width={9} height={14} rx={3} fill="#FFC22E" strokeWidth={2} className={kf} />
          <path d="M60 206 C 62 216, 70 220, 78 219" strokeWidth={2.2} className={kt} />
          <circle cx={79} cy={219} r={2.4} fill="#1A1712" />
          <path d="M80 196 q3 -2 6 0 M92 196 q3 -2 6 0" strokeWidth={2.2} className={kt} />
          <circle cx={83} cy={200} r={2.4} fill="#1A1712" className={blink} />
          <circle cx={95} cy={200} r={2.4} fill="#1A1712" className={blink} />
          <path d="M84 210 q5 4 10 0" strokeWidth={2.2} className={kt} />
        </g>
        <circle cx={34} cy={120} r={5} fill="#E9502E" className={twinkle} />
        <circle cx={228} cy={60} r={4} fill="#2B5FE3" className={`${twinkle} ${twinkleD2}`} />
        <circle cx={584} cy={350} r={5} fill="#FFFDF8" className={`${twinkle} ${twinkleD3}`} />
        <path d="M150 118 q18 -26 46 -18" strokeDasharray="5 7" className={kt} />
        <path d="M40 150 l8 -10 M52 158 l12 -4 M30 166 l-2 -12" strokeWidth={2.6} className={kt} />
      </svg>
      <div className="flex max-w-[420px] items-center gap-3 rounded-card bg-paper px-4 py-3 text-[14.5px] shadow-card max-[520px]:hidden">
        <ShieldCheck aria-hidden className="size-[34px] shrink-0" />
        <span>
          <b className="block font-display text-base leading-[1.3]">{noteTitle}</b>
          <span>{noteBody}</span>
        </span>
      </div>
    </aside>
  );
}
