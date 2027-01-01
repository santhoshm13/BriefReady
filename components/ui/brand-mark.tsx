export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#49291C" />
      <path d="M10 9h14l6 6v16H10z" fill="#FFFCF4" />
      <path d="M23 9v7h7" fill="#E3AA60" />
      <path d="M14 22l4 4 8-9" fill="none" stroke="#15624E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
