export function SceneFallback({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`scene-fallback ${compact ? 'compact' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 340 380" fill="none">
        <defs>
          <linearGradient
            id={compact ? 'resin-small' : 'resin-large'}
            x1="55"
            y1="30"
            x2="320"
            y2="350"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#FFD7B1" />
            <stop offset=".45" stopColor="#EC5E27" />
            <stop offset="1" stopColor="#7F011F" />
          </linearGradient>
        </defs>
        <path
          d="M134 34H203L324 335H245L217 260H120L92 335H14L134 34ZM143 193H195L169 118L143 193Z"
          fill={compact ? 'url(#resin-small)' : 'url(#resin-large)'}
          fillRule="evenodd"
        />
        <path
          d="M203 34L225 54L340 354L324 335L203 34ZM245 335L261 354H340L324 335H245Z"
          fill="#8C372D"
        />
        <path
          d="M134 34H203L324 335H245L217 260H120L92 335H14L134 34Z"
          stroke="#FFD4AE"
          strokeOpacity=".5"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}
