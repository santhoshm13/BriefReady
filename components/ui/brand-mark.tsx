export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#7F5539" />
      <path d="M11 11h10v18H11z" fill="#F5EBE0" fillOpacity="0.94" />
      <path
        d="M18.5 21.5l3.2 3.2 7.3-8.4"
        stroke="#E6CCB2"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
