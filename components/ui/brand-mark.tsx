export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      data-slot="brand-mark"
    >
      <defs>
        <linearGradient id="br-logo-grad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#br-logo-grad)" />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.24"
        strokeWidth="1.5"
      />
      <path d="M11 11h11.5a5.5 5.5 0 0 1 0 11H11V11Z" fill="white" fillOpacity="0.94" />
      <path d="M11 22h13.5a4.5 4.5 0 0 1 0 9H11v-9Z" fill="white" fillOpacity="0.58" />
      <circle cx="28.5" cy="14.5" r="2.5" fill="#7DD3FC" />
    </svg>
  );
}
