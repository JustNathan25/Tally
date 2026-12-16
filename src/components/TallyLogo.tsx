interface TallyLogoProps {
  className?: string;
}

export function TallyLogo({ className = 'w-8 h-8' }: TallyLogoProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} shrink-0`}
      role="img"
      aria-label="Tally bird logo"
    >
      <defs>
        <clipPath id="tally-bird-body-clip">
          <path d="M26 55 C26 31, 44 20, 61 23 C74 26, 79 38, 76 52 C72 67, 56 72, 41 70 C31 68, 26 62, 26 55 Z" />
        </clipPath>
      </defs>
      {/* Rounded Forest Sage Badge */}
      <rect x="2" y="2" width="96" height="96" rx="23" className="fill-primary" />
      <rect
        x="3"
        y="3"
        width="94"
        height="94"
        rx="22"
        fill="none"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="2"
      />

      {/* Perch Branch & Leaf */}
      <line
        x1="16"
        y1="78"
        x2="84"
        y2="75"
        stroke="#95D3BA"
        strokeOpacity="0.75"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M74 75 C78 66, 87 65, 88 72 C84 77, 77 77, 74 75 Z" fill="#95D3BA" />

      {/* Legs */}
      <line x1="46" y1="68" x2="45" y2="76" stroke="#F8FAF6" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="55" y1="68" x2="56" y2="76" stroke="#F8FAF6" strokeWidth="2.4" strokeLinecap="round" />

      {/* Tail */}
      <polygon points="30,54 12,43 17,55 11,61 30,62" fill="#95D3BA" />

      {/* Body & Crest */}
      <path
        d="M50 23 C47 14, 55 13, 59 22 Z"
        fill="#F8FAF6"
      />
      <path
        d="M26 55 C26 31, 44 20, 61 23 C74 26, 79 38, 76 52 C72 67, 56 72, 41 70 C31 68, 26 62, 26 55 Z"
        fill="#F8FAF6"
      />

      {/* Terracotta Breast */}
      <ellipse
        cx="64"
        cy="57"
        rx="17"
        ry="15"
        fill="#E07A3A"
        clipPath="url(#tally-bird-body-clip)"
      />

      {/* Folded Sage Wing + Mint Accent */}
      <path
        d="M32 48 C34 37, 48 36, 56 43 C57 53, 47 61, 35 59 C31 56, 31 52, 32 48 Z"
        fill="#38846A"
      />
      <path
        d="M37 47 C42 43, 48 43, 52 46"
        fill="none"
        stroke="#B2ECD4"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Beak */}
      <polygon points="74,35 88,39.5 74,44.5" fill="#F2A93B" />

      {/* Eye + Catchlight */}
      <circle cx="64.1" cy="35.1" r="3.6" fill="#191C1A" />
      <circle cx="65.3" cy="33.9" r="1.15" fill="#FFFFFF" />
    </svg>
  );
}
