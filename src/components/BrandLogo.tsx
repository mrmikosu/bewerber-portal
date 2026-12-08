import Link from "next/link";

/** Simple MW monogram for Mappenwerk. */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M7.5 22.5V9.5L12.2 18.2L16.5 9.5V22.5"
        stroke="var(--on-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 22.5V14.8L20.2 22.5L24.5 14.8V22.5"
        stroke="var(--on-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type BrandLogoProps = {
  href?: string;
  /** compact = mark + name in one line (nav); stacked = mark above name */
  layout?: "compact" | "stacked" | "mark";
  className?: string;
};

export function BrandLogo({
  href = "/",
  layout = "compact",
  className = "",
}: BrandLogoProps) {
  if (layout === "mark") {
    const mark = <BrandMark className="h-8 w-8" />;
    return href ? (
      <Link href={href} className={`inline-flex ${className}`} aria-label="Mappenwerk">
        {mark}
      </Link>
    ) : (
      <span className={`inline-flex ${className}`} aria-label="Mappenwerk">
        {mark}
      </span>
    );
  }

  const body =
    layout === "stacked" ? (
      <span className="flex flex-col items-start gap-3">
        <BrandMark className="h-10 w-10" />
        <span className="font-display text-3xl font-semibold tracking-tight text-text md:text-4xl">
          Mappenwerk
        </span>
      </span>
    ) : (
      <span className="flex items-center gap-2.5">
        <BrandMark className="h-8 w-8 shrink-0" />
        <span className="font-display text-lg font-semibold leading-tight text-text">
          Mappenwerk
        </span>
      </span>
    );

  if (!href) {
    return <span className={className}>{body}</span>;
  }

  return (
    <Link href={href} className={`min-w-0 ${className}`} aria-label="Mappenwerk">
      {body}
    </Link>
  );
}
