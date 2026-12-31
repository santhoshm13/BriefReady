export function Illustration({ className = "w-full max-w-[280px]" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 200"
      fill="none"
      aria-hidden="true"
      data-slot="empty-illustration"
    >
      <defs>
        <linearGradient id="br-card-bg" x1="40" y1="24" x2="270" y2="176" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#142347" />
          <stop offset="1" stopColor="#101526" />
        </linearGradient>
        <linearGradient id="br-bar-blue" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="br-bar-indigo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4F46E5" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      {/* Subtle architectural blueprint lines */}
      <rect x="28" y="20" width="264" height="160" rx="18" fill="#0B0F1A" stroke="rgba(255,255,255,0.09)" />
      {/* Top source lines card */}
      <rect x="44" y="38" width="112" height="124" rx="12" fill="#101625" stroke="rgba(59,130,246,0.28)" />
      <rect x="56" y="54" width="22" height="10" rx="4" fill="rgba(56,189,248,0.22)" />
      <rect x="84" y="57" width="58" height="4" rx="2" fill="rgba(226,232,240,0.45)" />
      <rect x="56" y="76" width="22" height="10" rx="4" fill="rgba(245,158,11,0.22)" />
      <rect x="84" y="79" width="50" height="4" rx="2" fill="rgba(252,211,77,0.5)" />
      <rect x="56" y="98" width="22" height="10" rx="4" fill="rgba(139,92,246,0.24)" />
      <rect x="84" y="101" width="56" height="4" rx="2" fill="rgba(196,181,253,0.45)" />
      <rect x="56" y="120" width="22" height="10" rx="4" fill="rgba(244,63,94,0.22)" />
      <rect x="84" y="123" width="42" height="4" rx="2" fill="rgba(253,164,175,0.45)" />
      {/* Right verified brief sheet */}
      <rect x="168" y="38" width="108" height="124" rx="12" fill="url(#br-card-bg)" stroke="rgba(99,102,241,0.34)" />
      <rect x="182" y="54" width="56" height="7" rx="3.5" fill="url(#br-bar-blue)" />
      <rect x="182" y="72" width="80" height="4" rx="2" fill="rgba(255,255,255,0.22)" />
      <rect x="182" y="84" width="66" height="4" rx="2" fill="rgba(255,255,255,0.14)" />
      <rect x="182" y="106" width="80" height="16" rx="6" fill="rgba(56,189,248,0.16)" stroke="rgba(56,189,248,0.35)" />
      <circle cx="193" cy="114" r="3" fill="#38BDF8" />
      <rect x="202" y="112" width="48" height="4" rx="2" fill="#BAE6FD" />
      <rect x="182" y="130" width="80" height="16" rx="6" fill="rgba(99,102,241,0.16)" stroke="rgba(99,102,241,0.35)" />
      <rect x="190" y="136" width="52" height="4" rx="2" fill="url(#br-bar-indigo)" />
    </svg>
  );
}
