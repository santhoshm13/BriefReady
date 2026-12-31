import Image from "next/image";

export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span className={`relative inline-block overflow-hidden ${className}`} aria-hidden="true">
      <Image
        src="/briefready.png"
        alt=""
        width={256}
        height={256}
        className="absolute top-[-31%] left-[-44%] w-[188%] max-w-none"
        style={{ filter: "grayscale(1) sepia(1) saturate(4) hue-rotate(348deg) brightness(1.5)" }}
      />
    </span>
  );
}
