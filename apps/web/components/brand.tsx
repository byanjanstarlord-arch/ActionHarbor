import Link from 'next/link';
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className={`brand ${dark ? 'brand-light' : ''}`} aria-label="ActionHarbor home">
      <span className="brand-mark">
        <svg viewBox="0 0 30 32" width="23" height="24" fill="currentColor" aria-hidden="true">
          <path
            d="M11.5 2H18.5L29 30H21.5L19 23H11L8.5 30H1L11.5 2ZM13 17H17L15 10L13 17Z"
            fillRule="evenodd"
          />
        </svg>
      </span>
      <span>
        ActionHarbor<span className="brand-period">.</span>
      </span>
    </Link>
  );
}
