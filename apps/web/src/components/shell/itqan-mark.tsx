// The brand mark from the screens (dash.js `capMark`): shown in the side nav when the academy has no logo.
export function ItqanMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 44 44" aria-hidden="true">
      <rect x="2" y="2" width="40" height="40" rx="13" fill="#FFC22E" stroke="#1A1712" strokeWidth="2.5" />
      <path d="M13.5 20.5v6.2c0 3.6 17 3.6 17 0v-6.2L22 24.3z" fill="#1A1712" stroke="#1A1712" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M13.8 24.6c3.2 2.4 13.2 2.4 16.4 0" fill="none" stroke="#FFC22E" strokeWidth="2.2" />
      <path d="M22 9.5 37.5 16 22 22.5 6.5 16z" fill="#1A1712" stroke="#1A1712" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M22 16l11.5 3.4v6.4" fill="none" stroke="#FFC22E" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M32 25.6h3l.9 6h-4.8z" fill="#FFC22E" stroke="#1A1712" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="22" cy="16" r="1.6" fill="#FFC22E" />
    </svg>
  );
}
