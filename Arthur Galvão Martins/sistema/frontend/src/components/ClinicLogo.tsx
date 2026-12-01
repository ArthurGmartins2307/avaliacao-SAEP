interface ClinicLogoProps {
  className?: string;
}

export function ClinicLogo({ className = '' }: ClinicLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="30" height="30" rx="9" fill="#EDF3EE" stroke="#C5D6C8" />
        <path
          d="M16 7.5C12.5 7.5 9.8 10.2 9.8 13.7C9.8 17.8 16 24.2 16 24.2C16 24.2 22.2 17.8 22.2 13.7C22.2 10.2 19.5 7.5 16 7.5Z"
          fill="#496753"
          fillOpacity="0.16"
          stroke="#496753"
          strokeWidth="1.5"
        />
        <path
          d="M16 11.5V17.5M13 14.5H19"
          stroke="#375140"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-editorial text-2xl font-semibold tracking-tight text-[#1F2A22] whitespace-nowrap">
        Verde Vida
      </span>
    </span>
  );
}
