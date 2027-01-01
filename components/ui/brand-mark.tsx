export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/briefready-mark.png?v=copper"
      alt=""
      aria-hidden="true"
      width={32}
      height={32}
      data-slot="brand-mark"
      className={`${className} br-brand-mark shrink-0 object-contain`}
    />
  );
}
