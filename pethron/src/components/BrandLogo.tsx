import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({
  href = "/",
  size = "md",
}: BrandLogoProps) {
  const iconSize = size === "sm" ? 24 : size === "lg" ? 36 : 30;
  const wordmarkSize = size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group select-none">
      <svg 
        width={iconSize} 
        height={iconSize} 
        viewBox="0 0 40 40" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="transition-transform duration-300 group-hover:rotate-12"
      >
        {/* Three geometric waves/paths */}
        <path 
          d="M8 28C12 24 16 32 20 28" 
          stroke="#0284C7" 
          strokeWidth="4" 
          strokeLinecap="round" 
        />
        <path 
          d="M8 20C14 14 20 26 26 20" 
          stroke="#84CC16" 
          strokeWidth="4" 
          strokeLinecap="round" 
        />
        <path 
          d="M8 12C16 4 24 20 32 12" 
          stroke="#0284C7" 
          strokeWidth="4" 
          strokeLinecap="round" 
        />
      </svg>
      <span className={`${wordmarkSize} font-bold tracking-tight text-ink`}>
        pethron
      </span>
    </Link>
  );
}

