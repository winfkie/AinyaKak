type IconProps = {
  className?: string;
  strokeWidth?: number;
};

function Svg({
  className,
  strokeWidth = 1.8,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export function IkonKulkas(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="2.5" width="14" height="19" rx="3.5" />
      <path d="M5 10.5h14" />
      <path d="M8.5 6v2.2" />
      <path d="M8.5 13.5v2.5" />
    </Svg>
  );
}

export function IkonPanah(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </Svg>
  );
}

export function IkonPlus(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Svg>
  );
}

export function IkonSilang(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </Svg>
  );
}

export function IkonCentang(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Svg>
  );
}

export function IkonJam(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5l3 2" />
    </Svg>
  );
}

export function IkonPorsi(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 19.5v-1a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v1" />
      <path d="M16.5 5.2a3 3 0 0 1 0 5.6" />
      <path d="M18 14.6a4 4 0 0 1 3.5 4V19.5" />
    </Svg>
  );
}

export function IkonApi(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 21.5c3.6 0 6-2.3 6-5.6 0-4-4-6.7-4-9.4 0 0-2.4 1.4-2.4 4.6 0-1.8-1.8-3.2-1.8-3.2S6 10 6 15.9c0 3.3 2.4 5.6 6 5.6Z" />
    </Svg>
  );
}

export function IkonPanahBawah(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  );
}

export function IkonKilau(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.2l1.9 5.3 5.3 1.9-5.3 1.9L12 17.6l-1.9-5.3-5.3-1.9 5.3-1.9L12 3.2Z" />
      <path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" />
    </Svg>
  );
}

export function IkonKamera(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.4" />
    </Svg>
  );
}

export function IkonBelanja(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5.2 8h13.6l-1 12.2H6.2L5.2 8Z" />
      <path d="M9 8V6.2a3 3 0 0 1 6 0V8" />
    </Svg>
  );
}

export function IkonDaun(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 19.5C4.5 10 11 4 20 4c0 9-6 15.5-15.5 15.5Z" />
      <path d="M4.5 19.5c2.2-5.4 5.6-8.8 10.5-11" />
    </Svg>
  );
}

export function IkonDumbbell(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6.5 7v10" />
      <path d="M3.5 9.5v5" />
      <path d="M17.5 7v10" />
      <path d="M20.5 9.5v5" />
      <path d="M6.5 12h11" />
    </Svg>
  );
}

export function IkonMangkuk(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 11.5h18a9 9 0 0 1-18 0Z" />
      <path d="M7.5 8c0-1.4.9-1.9.9-3.2" />
      <path d="M12 8c0-1.4.9-1.9.9-3.2" />
      <path d="M16.5 8c0-1.4.9-1.9.9-3.2" />
    </Svg>
  );
}

export function IkonInfo(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <path d="M12 7.8v.2" />
    </Svg>
  );
}

export function IkonPiring(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
    </Svg>
  );
}

export function IkonUlang(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 11a8 8 0 0 0-13.7-4.6L4 8.5" />
      <path d="M4 4v4.5h4.5" />
      <path d="M4 13a8 8 0 0 0 13.7 4.6L20 15.5" />
      <path d="M20 20v-4.5h-4.5" />
    </Svg>
  );
}
