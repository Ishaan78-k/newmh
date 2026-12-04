import React from 'react';
import { CrowdPersonality, WorldMapSnapshot } from '../types/game';

interface TacticalMinimapProps {
  snapshot: WorldMapSnapshot;
  locationLabel?: string;
  compact?: boolean;
}

const WORLD_MIN_X = -50;
const WORLD_MAX_X = 72;
const WORLD_MIN_Z = -62;
const WORLD_MAX_Z = 62;

function toMapX(wx: number, size: number): number {
  const t = (wx - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X);
  return Math.max(4, Math.min(size - 4, t * size));
}

function toMapY(wz: number, size: number): number {
  const t = (wz - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z);
  return Math.max(4, Math.min(size - 4, t * size));
}

function protesterColor(p?: CrowdPersonality): string {
  switch (p) {
    case 'violent':
      return '#F43F5E';
    case 'aggressive':
      return '#FB923C';
    case 'organised':
      return '#E879F9';
    case 'peaceful':
      return '#38BDF8';
    case 'angry':
    default:
      return '#FBBF24';
  }
}

const LANDMARKS: Array<{ id: string; code: string; x: number; z: number; color: string }> = [
  { id: 'bungalow', code: 'B', x: -20.5, z: 35.8, color: '#34D399' },
  { id: 'hq', code: 'HQ', x: 18, z: -5, color: '#F97316' },
  { id: 'vidhan', code: 'VB', x: -17, z: -4.8, color: '#FBBF24' },
  { id: 'mantralaya', code: 'M', x: -17, z: 17.8, color: '#60A5FA' },
  { id: 'bmc', code: 'BMC', x: 18, z: 17.5, color: '#F472B6' },
  { id: 'maidan', code: 'AM', x: 20, z: 44.5, color: '#A3E635' },
  { id: 'mla', code: 'MLA', x: 44.5, z: 41.0, color: '#38BDF8' },
];

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  snapshot,
  locationLabel,
  compact = false,
}) => {
  const size = compact ? 124 : 148;
  const vipSvgX = toMapX(snapshot.vipX, size);
  const vipSvgY = toMapY(snapshot.vipZ, size);
  const playerSvgX = toMapX(snapshot.playerX, size);
  const playerSvgY = toMapY(snapshot.playerZ, size);
  const centerSvgX = snapshot.protestActive
    ? toMapX(snapshot.protestCenterX, size)
    : vipSvgX;
  const centerSvgY = snapshot.protestActive
    ? toMapY(snapshot.protestCenterZ, size)
    : vipSvgY;

  // Map 100m -> 10m protective square cleanly to SVG box radius
  const worldHalf = Math.max(3.6, Math.min(24, snapshot.perimeterRadiusM * 0.24));
  const sqHalfPx = Math.max(6, (worldHalf / (WORLD_MAX_X - WORLD_MIN_X)) * size);

  return (
    <div className="pointer-events-auto bg-slate-950/95 border border-slate-800 rounded-xl p-2 shadow-xl flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300 tabular-nums px-0.5">
        <span className="font-semibold text-white truncate">
          {locationLabel || 'Mumbai Radar'}
        </span>
        <span className="text-emerald-400 font-mono">{snapshot.perimeterRadiusM}m Sq</span>
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="rounded-lg bg-slate-900 border border-slate-800 block"
      >
        {/* Marine Drive Coastline Strip */}
        <rect
          x={0}
          y={0}
          width={toMapX(-42, size)}
          height={size}
          fill="#0C4A6E"
          opacity={0.55}
        />

        {/* Civic Road Grid */}
        <line x1={toMapX(-40, size)} y1={0} x2={toMapX(-40, size)} y2={size} stroke="#334155" strokeWidth={2.5} />
        <line x1={toMapX(0, size)} y1={0} x2={toMapX(0, size)} y2={size} stroke="#334155" strokeWidth={3} />
        <line x1={toMapX(36, size)} y1={0} x2={toMapX(36, size)} y2={size} stroke="#334155" strokeWidth={2.5} />
        <line x1={0} y1={toMapY(6, size)} x2={size} y2={toMapY(6, size)} stroke="#334155" strokeWidth={2.5} />
        <line x1={0} y1={toMapY(30, size)} x2={size} y2={toMapY(30, size)} stroke="#334155" strokeWidth={2.5} />
        <line x1={0} y1={toMapY(-26, size)} x2={size} y2={toMapY(-26, size)} stroke="#334155" strokeWidth={2.2} />

        {/* Civic Landmark Markers */}
        {LANDMARKS.map((lm) => {
          const lx = toMapX(lm.x, size);
          const ly = toMapY(lm.z, size);
          return (
            <g key={lm.id}>
              <rect
                x={lx - 4}
                y={ly - 4}
                width={8}
                height={8}
                rx={1.5}
                fill="#0F172A"
                stroke={lm.color}
                strokeWidth={1.1}
              />
              <text
                x={lx}
                y={ly - 6}
                textAnchor="middle"
                fontSize="6.5"
                fill="#94A3B8"
                fontWeight="600"
              >
                {lm.code}
              </text>
            </g>
          );
        })}

        {/* Protective Square Perimeter */}
        <rect
          x={centerSvgX - sqHalfPx}
          y={centerSvgY - sqHalfPx}
          width={sqHalfPx * 2}
          height={sqHalfPx * 2}
          fill={snapshot.militaryPositions.length > 0 ? '#10B98114' : '#38BDF810'}
          stroke={snapshot.militaryPositions.length > 0 ? '#F59E0B' : '#10B981'}
          strokeWidth={1.2}
          strokeDasharray="3 2"
        />

        {/* Protester Crowd Dots */}
        {snapshot.protesterPositions.map((p, idx) => (
          <circle
            key={`pr_${idx}`}
            cx={toMapX(p.x, size)}
            cy={toMapY(p.z, size)}
            r={1.7}
            fill={protesterColor(p.personality)}
          />
        ))}

        {/* Police Units */}
        {snapshot.policePositions.map((p, idx) => (
          <circle
            key={`pl_${idx}`}
            cx={toMapX(p.x, size)}
            cy={toMapY(p.z, size)}
            r={2.1}
            fill="#38BDF8"
            stroke="#0F172A"
            strokeWidth={0.6}
          />
        ))}

        {/* Military Units */}
        {snapshot.militaryPositions.map((m, idx) => (
          <rect
            key={`ml_${idx}`}
            x={toMapX(m.x, size) - 2.1}
            y={toMapY(m.z, size) - 2.1}
            width={4.2}
            height={4.2}
            fill="#10B981"
            stroke="#052E16"
            strokeWidth={0.6}
          />
        ))}

        {/* VIP Vehicle Marker */}
        <rect
          x={vipSvgX - 3.5}
          y={vipSvgY - 3.5}
          width={7}
          height={7}
          rx={1.5}
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth={1}
        />

        {/* On-Foot Player Marker when outside SUV */}
        {!snapshot.inVehicle && (
          <circle
            cx={playerSvgX}
            cy={playerSvgY}
            r={3.2}
            fill="#FFFFFF"
            stroke="#F97316"
            strokeWidth={1.4}
          />
        )}
      </svg>

      {/* Zero-pill inline legend */}
      <div className="flex items-center justify-between text-[9px] text-slate-400 tabular-nums px-0.5">
        <span className="text-amber-300">VIP</span>
        <span aria-hidden="true">·</span>
        <span className="text-sky-400">Pol {snapshot.policePositions.length}</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-400">Mil {snapshot.militaryPositions.length}</span>
        <span aria-hidden="true">·</span>
        <span className="text-rose-400">Crd {snapshot.protesterPositions.length * 2}</span>
      </div>
    </div>
  );
};
