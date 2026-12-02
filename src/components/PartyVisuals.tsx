import React from 'react';
import { PartySymbolId, Politician } from '../types/game';

export const ALL_PARTY_SYMBOLS: { id: PartySymbolId; label: string }[] = [
  { id: 'lotus', label: 'Lotus' },
  { id: 'hand', label: 'Palm Hand' },
  { id: 'bow_arrow', label: 'Bow & Arrow' },
  { id: 'flaming_torch', label: 'Flaming Torch' },
  { id: 'clock', label: 'Wall Clock' },
  { id: 'man_blowing_turha', label: 'Turha Horn' },
  { id: 'railway_engine', label: 'Rail Engine' },
  { id: 'sun_wheel', label: 'Rising Wheel' },
  { id: 'banyan_tree', label: 'Banyan Tree' },
  { id: 'lion_emblem', label: 'Civic Lion' },
  { id: 'plough', label: 'Farmer Plough' },
  { id: 'shield_star', label: 'Star Crest' },
];

export const PartySymbolIcon: React.FC<{
  symbolId: PartySymbolId;
  color: string;
  size?: number;
}> = ({ symbolId, color, size = 24 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14.5" fill="#0F172A" stroke={color} strokeWidth="1.8" />
      {symbolId === 'lotus' && (
        <path
          d="M16 7C13.5 11 13.5 15 16 19C18.5 15 18.5 11 16 7ZM10 11C10.5 15 12.5 18 15.5 20C12 19 9 16 10 11ZM22 11C23 16 20 19 16.5 20C19.5 18 21.5 15 22 11ZM8 21H24L21 24H11L8 21Z"
          fill={color}
        />
      )}
      {symbolId === 'hand' && (
        <path
          d="M12 24V13.5M14.5 24V10M17.5 24V9.5M20 24V12M12 18L9.5 15.5C8.8 14.8 9.8 13.5 10.8 14.2L12.5 15.8M12 24H20.5C21.5 24 22 23 22 21.5V16"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {symbolId === 'bow_arrow' && (
        <g stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 7C17 10 17 22 11 25" />
          <line x1="11" y1="7" x2="11" y2="25" />
          <line x1="7" y1="16" x2="24" y2="16" />
          <polyline points="20,12 24,16 20,20" />
        </g>
      )}
      {symbolId === 'flaming_torch' && (
        <g>
          <path d="M16 6C13.5 9.5 13 12 16 14.5C19 12 18.5 9.5 16 6Z" fill="#FBBF24" />
          <path d="M13 15H19L17.5 25H14.5L13 15Z" fill={color} />
        </g>
      )}
      {symbolId === 'clock' && (
        <g stroke={color} strokeWidth="2" strokeLinecap="round">
          <circle cx="16" cy="16" r="7.5" />
          <line x1="16" y1="16" x2="16" y2="11.5" />
          <line x1="16" y1="16" x2="19.5" y2="17.5" />
        </g>
      )}
      {symbolId === 'man_blowing_turha' && (
        <g stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="2.2" fill={color} />
          <path d="M11 14V23M8 18L14 15L23 10L24 14L15 16" />
        </g>
      )}
      {symbolId === 'railway_engine' && (
        <g fill={color}>
          <rect x="8" y="13" width="13" height="7" rx="1.5" />
          <rect x="17" y="9" width="5" height="4" />
          <rect x="10" y="9" width="3" height="4" />
          <circle cx="11" cy="22" r="2" />
          <circle cx="16" cy="22" r="2" />
          <circle cx="21" cy="22" r="2" />
        </g>
      )}
      {symbolId === 'sun_wheel' && (
        <g stroke={color} strokeWidth="1.9">
          <circle cx="16" cy="16" r="6" />
          <line x1="16" y1="7" x2="16" y2="25" />
          <line x1="7" y1="16" x2="25" y2="16" />
          <line x1="9.6" y1="9.6" x2="22.4" y2="22.4" />
          <line x1="22.4" y1="9.6" x2="9.6" y2="22.4" />
        </g>
      )}
      {symbolId === 'banyan_tree' && (
        <g fill={color}>
          <circle cx="16" cy="12" r="5" />
          <circle cx="11" cy="14" r="3.5" />
          <circle cx="21" cy="14" r="3.5" />
          <rect x="14.5" y="16" width="3" height="8" />
        </g>
      )}
      {symbolId === 'lion_emblem' && (
        <path
          d="M16 7L22 11L20 22H12L10 11L16 7ZM14 14H18M16 14V19"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {symbolId === 'plough' && (
        <path
          d="M8 21H22L18 14L12 14L10 10"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {symbolId === 'shield_star' && (
        <path
          d="M16 7L18.4 12.6L24.5 13.1L19.8 17.1L21.3 23L16 19.8L10.7 23L12.2 17.1L7.5 13.1L13.6 12.6L16 7Z"
          fill={color}
        />
      )}
    </svg>
  );
};

export const PoliticianPortrait: React.FC<{
  politician: Politician;
  partyColor?: string;
  size?: number;
}> = ({ politician, partyColor = '#F59E0B', size = 48 }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (politician.photoDataUrl && !imgFailed) {
    return (
      <img
        src={politician.photoDataUrl}
        alt={politician.fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className="rounded-lg object-cover border border-slate-700 shrink-0 bg-slate-800"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="rounded-lg border border-slate-700 shrink-0 bg-slate-900"
      aria-label={politician.fullName}
    >
      <rect width="64" height="64" fill="#1E293B" />
      <circle cx="32" cy="32" r="28" fill={partyColor} fillOpacity="0.12" />
      {/* Shoulders & Attire */}
      <path
        d="M12 64C12 50 20 44 32 44C44 44 52 50 52 64Z"
        fill={politician.avatarAttire === 'saree' ? partyColor : '#334155'}
      />
      <path d="M26 44L32 58L38 44Z" fill="#F8FAFC" />
      {politician.avatarAttire === 'kurta_scarf' && (
        <path d="M37 45L44 64H38L33 47Z" fill={partyColor} />
      )}
      {/* Neck & Head */}
      <rect x="28" y="36" width="8" height="10" rx="3" fill={politician.avatarSkin} />
      <circle cx="32" cy="26" r="12" fill={politician.avatarSkin} />
      {/* Hair */}
      <path d="M20 24C20 15 44 15 44 24C41 18 23 18 20 24Z" fill="#18181B" />
      {politician.hasCap && <rect x="22" y="10" width="20" height="7" rx="2" fill="#F8FAFC" />}
      {/* Eyes */}
      <circle cx="27.5" cy="26" r="1.5" fill="#18181B" />
      <circle cx="36.5" cy="26" r="1.5" fill="#18181B" />
      {politician.hasGlasses && (
        <g stroke="#0F172A" strokeWidth="1.4" fill="none">
          <rect x="23.5" y="23.5" width="7" height="5" rx="1.2" />
          <rect x="33.5" y="23.5" width="7" height="5" rx="1.2" />
          <line x1="30.5" y1="26" x2="33.5" y2="26" />
        </g>
      )}
      {/* Subtle smile */}
      <path d="M28 31.5Q32 34 36 31.5" stroke="#5C3A21" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
};
