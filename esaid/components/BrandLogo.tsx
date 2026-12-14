import Link from "next/link";

const SQUIRCLE =
  "M14 2.4C22.6 2.4 25.6 5.4 25.6 14C25.6 22.6 22.6 25.6 14 25.6C5.4 25.6 2.4 22.6 2.4 14C2.4 5.4 5.4 2.4 14 2.4Z";

/* Monogram "e" kaligrafi editorial: busur mengalir, goresan pena, titik tinta. */
const BAR = "M9 14.1C11.8 13.4 16.2 13.3 19.4 13.9";
const BOWL =
  "M19.4 13.9C19.2 10.4 16.6 8.4 13.5 8.6C10.2 8.8 8.2 11.4 8.4 14.5C8.6 17.7 11.3 19.7 14.5 19.4C16.6 19.2 18.3 18.2 19.1 16.6";
const FLOURISH = "M19.1 16.6C19.6 17.4 20.1 17.9 20.8 18.1";

/**
 * Logo esaid: squircle organik bergradien hijau forest-emerald dengan
 * monogram "e" bergaya kaligrafi editorial.
 */
export function BrandMark({
  size = 28,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  /* Di bawah 24px goresan pena + titik tinta dilepas agar tidak menggumpal. */
  const compact = size < 24;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="esaid-mark" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#065F46" />
          <stop offset="0.55" stopColor="#047857" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <path d={SQUIRCLE} fill="url(#esaid-mark)" />
      <g transform={compact ? "translate(0.85 -0.35)" : "translate(0.9 -0.45)"}>
        <path d={BAR} stroke="#FAF9F6" strokeWidth={compact ? 2.3 : 2} strokeLinecap="round" />
        <path
          d={BOWL}
          stroke="#FAF9F6"
          strokeWidth={compact ? 2.3 : 2.05}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {!compact && (
          <>
            <path
              d={FLOURISH}
              stroke="#FAF9F6"
              strokeOpacity="0.85"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <circle cx="20.7" cy="9.2" r="0.95" fill="#FAF9F6" fillOpacity="0.92" />
          </>
        )}
      </g>
    </svg>
  );
}

export function BrandLogo({
  size = "md",
  href = "/",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  href?: string | null;
  className?: string;
}) {
  const text = size === "lg" ? "text-[24px]" : size === "sm" ? "text-[15px]" : "text-[18px]";
  const mark = size === "lg" ? 32 : size === "sm" ? 22 : 28;

  const body = (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark size={mark} className="shrink-0" />
      <span className={`font-serif ${text} font-semibold lowercase tracking-[-0.02em] text-carbon`}>
        esaid<span className="text-emerald-700">.</span>
      </span>
    </span>
  );

  if (!href) return body;
  return (
    <Link href={href} className="inline-flex items-center transition hover:opacity-80" aria-label="esaid">
      {body}
    </Link>
  );
}

export default BrandLogo;
