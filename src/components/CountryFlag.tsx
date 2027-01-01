import type { RegionId } from '../types/audio';

interface CountryFlagProps {
  region: RegionId;
  country: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Crisp inline SVG vector flags for all 30 Voxterra nations.
 * Renders sharply at any DPI with zero external CDN dependencies.
 */
export function CountryFlag({ region, country, size = 'sm', className = '' }: CountryFlagProps) {
  const dims = size === 'md' ? 'w-6 h-4' : 'w-[18px] h-[12px]';

  const renderFlagContent = () => {
    switch (region) {
      case 'morocco':
        return (
          <>
            <rect width="30" height="20" fill="#c1272d" />
            <polygon
              points="15,5.5 16.5,10 21,10 17.4,12.7 18.8,17 15,14.3 11.2,17 12.6,12.7 9,10 13.5,10"
              fill="none"
              stroke="#006233"
              strokeWidth="1.2"
            />
          </>
        );
      case 'mideast': // Syria & Lebanon inspired cedar/stripe emblem
        return (
          <>
            <rect width="30" height="6" fill="#ce1126" />
            <rect y="6" width="30" height="8" fill="#ffffff" />
            <rect y="14" width="30" height="6" fill="#ce1126" />
            <polygon points="15,6.8 18.2,12 16.3,12 17.5,13.6 12.5,13.6 13.7,12 11.8,12" fill="#00a651" />
          </>
        );
      case 'egypt':
        return (
          <>
            <rect width="30" height="6.7" fill="#ce1126" />
            <rect y="6.7" width="30" height="6.6" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#111111" />
            <circle cx="15" cy="10" r="1.9" fill="#c09300" />
          </>
        );
      case 'anatolia': // Turkey
        return (
          <>
            <rect width="30" height="20" fill="#e30a17" />
            <circle cx="11.5" cy="10" r="5" fill="#ffffff" />
            <circle cx="13" cy="10" r="4" fill="#e30a17" />
            <polygon points="19,10 21.8,10.9 20,8.6 20,11.4 21.8,9.1" fill="#ffffff" />
          </>
        );
      case 'persia': // Iran
        return (
          <>
            <rect width="30" height="6.7" fill="#239f40" />
            <rect y="6.7" width="30" height="6.6" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#da0000" />
            <circle cx="15" cy="10" r="2" fill="none" stroke="#da0000" strokeWidth="1" />
          </>
        );
      case 'armenia':
        return (
          <>
            <rect width="30" height="6.7" fill="#d90012" />
            <rect y="6.7" width="30" height="6.6" fill="#0033a0" />
            <rect y="13.3" width="30" height="6.7" fill="#f2a800" />
          </>
        );
      case 'sephardic': // Mediterranean deep sea & sun band
        return (
          <>
            <rect width="30" height="20" fill="#1d4f8a" />
            <rect y="4" width="30" height="2.4" fill="#f4f1ea" />
            <rect y="13.6" width="30" height="2.4" fill="#f4f1ea" />
            <circle cx="15" cy="10" r="2.6" fill="#d9a13b" />
          </>
        );
      case 'africa': // Mali
        return (
          <>
            <rect width="10" height="20" fill="#14b53a" />
            <rect x="10" width="10" height="20" fill="#fcd116" />
            <rect x="20" width="10" height="20" fill="#ce1126" />
          </>
        );
      case 'senegal':
        return (
          <>
            <rect width="10" height="20" fill="#00853f" />
            <rect x="10" width="10" height="20" fill="#fdef42" />
            <rect x="20" width="10" height="20" fill="#e31b23" />
            <polygon points="15,7.2 15.8,9.6 18.2,9.6 16.2,11 17,13.4 15,11.9 13,13.4 13.8,11 11.8,9.6 14.2,9.6" fill="#00853f" />
          </>
        );
      case 'ethiopia':
        return (
          <>
            <rect width="30" height="6.7" fill="#078930" />
            <rect y="6.7" width="30" height="6.6" fill="#fcdd09" />
            <rect y="13.3" width="30" height="6.7" fill="#da121a" />
            <circle cx="15" cy="10" r="3.4" fill="#0f47af" />
            <circle cx="15" cy="10" r="1.7" fill="none" stroke="#fcdd09" strokeWidth="0.9" />
          </>
        );
      case 'nigeria':
        return (
          <>
            <rect width="10" height="20" fill="#008751" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#008751" />
          </>
        );
      case 'balkan': // Bulgaria
        return (
          <>
            <rect width="30" height="6.7" fill="#ffffff" />
            <rect y="6.7" width="30" height="6.6" fill="#00966e" />
            <rect y="13.3" width="30" height="6.7" fill="#d62612" />
          </>
        );
      case 'georgia':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <rect x="12.5" width="5" height="20" fill="#ff0000" />
            <rect y="7.5" width="30" height="5" fill="#ff0000" />
            <rect x="5" y="2.8" width="2.2" height="2.2" fill="#ff0000" />
            <rect x="22.8" y="2.8" width="2.2" height="2.2" fill="#ff0000" />
            <rect x="5" y="15" width="2.2" height="2.2" fill="#ff0000" />
            <rect x="22.8" y="15" width="2.2" height="2.2" fill="#ff0000" />
          </>
        );
      case 'greece':
        return (
          <>
            <rect width="30" height="20" fill="#0d5eaf" />
            <rect y="2.2" width="30" height="2.2" fill="#ffffff" />
            <rect y="6.6" width="30" height="2.2" fill="#ffffff" />
            <rect y="11" width="30" height="2.2" fill="#ffffff" />
            <rect y="15.4" width="30" height="2.2" fill="#ffffff" />
            <rect width="11" height="11" fill="#0d5eaf" />
            <rect x="4.4" width="2.2" height="11" fill="#ffffff" />
            <rect y="4.4" width="11" height="2.2" fill="#ffffff" />
          </>
        );
      case 'slavic': // Ukraine
        return (
          <>
            <rect width="30" height="10" fill="#005bbb" />
            <rect y="10" width="30" height="10" fill="#ffd500" />
          </>
        );
      case 'celtic': // Ireland
        return (
          <>
            <rect width="10" height="20" fill="#169b62" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ff883e" />
          </>
        );
      case 'nordic': // Norway
        return (
          <>
            <rect width="30" height="20" fill="#ba0c2f" />
            <rect x="8" width="6" height="20" fill="#ffffff" />
            <rect y="7" width="30" height="6" fill="#ffffff" />
            <rect x="9.4" width="3.2" height="20" fill="#00205b" />
            <rect y="8.4" width="30" height="3.2" fill="#00205b" />
          </>
        );
      case 'andalusia': // Spain
        return (
          <>
            <rect width="30" height="5" fill="#aa151b" />
            <rect y="5" width="30" height="10" fill="#f1bf00" />
            <rect y="15" width="30" height="5" fill="#aa151b" />
            <rect x="6.5" y="7.8" width="2.4" height="4.4" rx="0.6" fill="#aa151b" />
          </>
        );
      case 'india':
        return (
          <>
            <rect width="30" height="6.7" fill="#ff9933" />
            <rect y="6.7" width="30" height="6.6" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#138808" />
            <circle cx="15" cy="10" r="2.2" fill="none" stroke="#000080" strokeWidth="0.9" />
          </>
        );
      case 'mongolia':
        return (
          <>
            <rect width="10" height="20" fill="#c4272f" />
            <rect x="10" width="10" height="20" fill="#015197" />
            <rect x="20" width="10" height="20" fill="#c4272f" />
            <circle cx="5" cy="10" r="2.2" fill="#f9cf02" />
          </>
        );
      case 'tuva':
        return (
          <>
            <rect width="30" height="20" fill="#68b2e3" />
            <polygon points="0,0 13,10 0,20" fill="#f4d03f" />
            <polyline points="0,0 13,10 30,10" fill="none" stroke="#ffffff" strokeWidth="2.8" />
            <polyline points="0,20 13,10" fill="none" stroke="#ffffff" strokeWidth="2.8" />
            <polyline points="0,0 13,10 30,10" fill="none" stroke="#68b2e3" strokeWidth="1.2" />
          </>
        );
      case 'tibet':
        return (
          <>
            <rect width="30" height="20" fill="#0038a8" />
            <polygon points="15,10 0,0 6,0" fill="#c8102e" />
            <polygon points="15,10 12,0 18,0" fill="#c8102e" />
            <polygon points="15,10 24,0 30,0" fill="#c8102e" />
            <polygon points="15,10 30,8 30,14" fill="#c8102e" />
            <polygon points="15,10 0,8 0,14" fill="#c8102e" />
            <polygon points="15,10 15,20 5,20 25,20" fill="#ffffff" />
            <circle cx="15" cy="9.5" r="2.7" fill="#fcd116" />
          </>
        );
      case 'japan':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <circle cx="15" cy="10" r="5" fill="#bc002d" />
          </>
        );
      case 'cambodia':
        return (
          <>
            <rect width="30" height="5" fill="#032ea1" />
            <rect y="5" width="30" height="10" fill="#e00025" />
            <rect y="15" width="30" height="5" fill="#032ea1" />
            <rect x="11" y="9" width="8" height="4" fill="#ffffff" />
            <rect x="13.8" y="6.8" width="2.4" height="3" fill="#ffffff" />
          </>
        );
      case 'indonesia':
        return (
          <>
            <rect width="30" height="10" fill="#ce1126" />
            <rect y="10" width="30" height="10" fill="#ffffff" />
          </>
        );
      case 'andes': // Peru
        return (
          <>
            <rect width="10" height="20" fill="#d91023" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#d91023" />
          </>
        );
      case 'amazon': // Brazil
        return (
          <>
            <rect width="30" height="20" fill="#009c3b" />
            <polygon points="15,2.5 26,10 15,17.5 4,10" fill="#ffdf00" />
            <circle cx="15" cy="10" r="3.8" fill="#002776" />
          </>
        );
      case 'mexico':
        return (
          <>
            <rect width="10" height="20" fill="#006847" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ce1126" />
            <circle cx="15" cy="10" r="2" fill="#8b5a2b" />
          </>
        );
      case 'polynesia': // Samoa
        return (
          <>
            <rect width="30" height="20" fill="#ce1126" />
            <rect width="14" height="10" fill="#002b7f" />
            <circle cx="7" cy="2.8" r="0.9" fill="#ffffff" />
            <circle cx="4.5" cy="5.5" r="0.9" fill="#ffffff" />
            <circle cx="9.6" cy="5.5" r="0.9" fill="#ffffff" />
            <circle cx="7" cy="8" r="1.0" fill="#ffffff" />
          </>
        );
      case 'maori': // New Zealand
        return (
          <>
            <rect width="30" height="20" fill="#00247d" />
            <rect x="5" width="2.2" height="10" fill="#ffffff" />
            <rect y="3.9" width="12" height="2.2" fill="#ffffff" />
            <rect x="5.5" width="1.2" height="10" fill="#cc142b" />
            <rect y="4.4" width="12" height="1.2" fill="#cc142b" />
            <circle cx="22.5" cy="5" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.4" />
            <circle cx="25.5" cy="9" r="1.0" fill="#cc142b" stroke="#ffffff" strokeWidth="0.4" />
            <circle cx="22.5" cy="15" r="1.2" fill="#cc142b" stroke="#ffffff" strokeWidth="0.4" />
          </>
        );
      default:
        return <rect width="30" height="20" fill="#6f695e" />;
    }
  };

  return (
    <svg
      viewBox="0 0 30 20"
      role="img"
      aria-label={`${country} flag`}
      className={`${dims} rounded-[2px] border border-black/15 dark:border-white/25 shrink-0 ${className}`}
    >
      {renderFlagContent()}
    </svg>
  );
}
