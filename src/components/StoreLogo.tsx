import { resolveStoreBrand, type StoreBrandKey } from '../utils/storeBranding';

interface StoreLogoProps {
  storeName: string;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
  testId?: string;
}

function StoreGlyph({ brandKey, shortCode }: { brandKey: StoreBrandKey; shortCode: string }) {
  switch (brandKey) {
    case 'micro-center':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 15.5V8.5L12 12.5L16 8.5V15.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'best-buy':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path
            d="M4.5 7.5C4.5 6.4 5.4 5.5 6.5 5.5H15.2L20 12L15.2 18.5H6.5C5.4 18.5 4.5 17.6 4.5 16.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="15.2" cy="12" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'amazon':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M7 10.5C7 8.5 9.2 7.5 11.8 7.5C14.2 7.5 15.5 8.5 15.5 10.5V14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M5 16.5C8.5 19 14.5 19 18.5 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M16.5 15.2L19 15.8L18 18.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'newegg':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="12.5" rx="5.5" ry="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M4.5 13.5C7.2 16 16.8 11 19.5 8.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'bh-photo':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 4.5V9M19.5 12H15M12 19.5V15M4.5 12H9" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'wootware':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M4.5 6.5L7.6 17.5L12 10.5L16.4 17.5L19.5 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'evetech':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M13.5 3.5L6.5 13H12L10.5 20.5L17.5 11H12L13.5 3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'takealot':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M10.5 5.5V15.5C10.5 17.2 11.7 18.2 13.5 18.2H15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M7.5 9.5H14.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="17.5" cy="17.5" r="1.6" fill="currentColor" />
        </svg>
      );
    case 'dreamware':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M12 4L19.5 12L12 20L4.5 12L12 4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'progenix':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M12 3.8L19 7.8V16.2L12 20.2L5 16.2V7.8L12 3.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 12H14.5M12 9.5V14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'incredible':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <circle cx="8" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="16" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M11 12H13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'scan-uk':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M4.5 8V5.5H7M17 5.5H19.5V8M19.5 16V18.5H17M7 18.5H4.5V16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M7.5 12H16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'overclockers-uk':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M5.5 16.5A7.5 7.5 0 1 1 18.5 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 13.5L15.8 9.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="13.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'currys':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M16.5 8A6 6 0 1 0 16.5 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'mindfactory':
    case 'alternate':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <path d="M5 17L12 6L19 17H5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 14H14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'pccasegear':
    case 'scorptec':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="6.5" y="4" width="11" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9.5 8H14.5M9.5 11.5H14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12" cy="16" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'steam-direct':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <circle cx="15" cy="9" r="3" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="8.5" cy="15.5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M10.5 13.7L12.8 11.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <span className="font-mono text-[9px] font-bold leading-none tracking-tight">
          {shortCode}
        </span>
      );
  }
}

export function StoreLogo({
  storeName,
  size = 'sm',
  showLabel = false,
  className = '',
  testId,
}: StoreLogoProps) {
  const brand = resolveStoreBrand(storeName);

  const boxSize =
    size === 'xs'
      ? 'h-5 w-5 rounded-md'
      : size === 'md'
      ? 'h-8 w-8 rounded-xl'
      : 'h-6 w-6 rounded-lg';

  return (
    <span
      data-testid={testId}
      data-store-brand={brand.key}
      className={`inline-flex items-center gap-1.5 ${className}`}
    >
      <span
        aria-label={`${brand.displayName} store emblem`}
        title={brand.displayName}
        className={`inline-flex shrink-0 items-center justify-center border ${boxSize} ${brand.bgClass} ${brand.fgClass} ${brand.borderClass}`}
      >
        <StoreGlyph brandKey={brand.key} shortCode={brand.shortCode} />
      </span>
      {showLabel && (
        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
          {storeName || brand.displayName}
        </span>
      )}
    </span>
  );
}
