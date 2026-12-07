import React from 'react';
import { CrowdPersonality, WorldMapSnapshot } from '../types/game';

interface TacticalMinimapProps {
  snapshot: WorldMapSnapshot;
  locationLabel?: string;
  compact?: boolean;
}

const WORLD_MIN_X = -56;
const WORLD_MAX_X = 112;
const WORLD_MIN_Z = -112;
const WORLD_MAX_Z = 112;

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
  { id: 'raj_bhavan', code: 'RB', x: -17, z: -85.5, color: '#FDE047' },
  { id: 'high_court', code: 'HC', x: 19, z: -85.5, color: '#FB923C' },
  { id: 'vidhan', code: 'VB', x: -17, z: -4.8, color: '#FBBF24' },
  { id: 'hq', code: 'HQ', x: 18, z: -5, color: '#F97316' },
  { id: 'bkc', code: 'BKC', x: 83.5, z: -8, color: '#38BDF8' },
  { id: 'mantralaya', code: 'M', x: -17, z: 17.8, color: '#60A5FA' },
  { id: 'bmc', code: 'BMC', x: 18, z: 17.5, color: '#F472B6' },
  { id: 'bungalow', code: 'B', x: -20.5, z: 35.8, color: '#34D399' },
  { id: 'maidan', code: 'AM', x: 20, z: 44.5, color: '#A3E635' },
  { id: 'mla', code: 'MLA', x: 44.5, z: 41.0, color: '#38BDF8' },
  { id: 'gateway', code: 'GW', x: -18, z: 87.2, color: '#F59E0B' },
  { id: 'helipad', code: 'H', x: 56, z: 85.5, color: '#22D3EE' },
];

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  snapshot,
  locationLabel,
  compact = false,
}) => {
  const size = compact ? 132 : 156;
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

  const worldHalf = Math.max(3.6, Math.min(24, snapshot.perimeterRadiusM * 0.24));
  const sqHalfPx = Math.max(6, (worldHalf / (WORLD_MAX_X - WORLD_MIN_X)) * size);
  const traffic = snapshot.trafficPositions || [];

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
          width={toMapX(-43, size)}
          height={size}
          fill="#0C4A6E"
          opacity={0.58}
        />

        {/* Extended Civic Road Grid (4 N-S avenues + 4 E-W avenues) */}
        <line x1={toMapX(-34, size)} y1={0} x2={toMapX(-34, size)} y2={size} stroke="#334155" strokeWidth={2.3} />
        <line x1={toMapX(0, size)} y1={0} x2={toMapX(0, size)} y2={size} stroke="#334155" strokeWidth={2.5} />
        <line x1={toMapX(38, size)} y1={0} x2={toMapX(38, size)} y2={size} stroke="#334155" strokeWidth={2.3} />
        <line x1={toMapX(74, size)} y1={0} x2={toMapX(74, size)} y2={size} stroke="#334155" strokeWidth={2.1} />
        <line x1={toMapX(-40, size)} y1={toMapY(-76, size)} x2={toMapX(92, size)} y2={toMapY(-76, size)} stroke="#334155" strokeWidth={2.1} />
        <line x1={toMapX(-40, size)} y1={toMapY(-34, size)} x2={toMapX(92, size)} y2={toMapY(-34, size)} stroke="#334155" strokeWidth={2.1} />
        <line x1={toMapX(-40, size)} y1={toMapY(26, size)} x2={toMapX(92, size)} y2={toMapY(26, size)} stroke="#334155" strokeWidth={2.1} />
        <line x1={toMapX(-40, size)} y1={toMapY(76, size)} x2={toMapX(92, size)} y2={toMapY(76, size)} stroke="#334155" strokeWidth={2.1} />

        {/* Civic Landmark Markers */}
        {LANDMARKS.map((lm) => {
          const lx = toMapX(lm.x, size);
          const ly = toMapY(lm.z, size);
          return (
            <g key={lm.id}>
              <rect
                x={lx - 3}
                y={ly - 3}
                width={6}
                height={6}
                rx={1.2}
                fill="#0F172A"
                stroke={lm.color}
                strokeWidth={1}
              />
              <text
                x={lx}
                y={ly - 4.5}
                textAnchor="middle"
                fontSize="5.6"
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
          strokeWidth={1.1}
          strokeDasharray="3 2"
        />

        {/* Live Street Traffic Vehicles */}
        {traffic.map((t, idx) => (
          <circle
            key={`tr_${idx}`}
            cx={toMapX(t.x, size)}
            cy={toMapY(t.z, size)}
            r={1.35}
            fill={
              t.kind === 'best_bus'
                ? '#EF4444'
                : t.kind === 'press_van'
                ? '#F8FAFC'
                : t.kind === 'kaali_peeli' || t.kind === 'auto_rickshaw'
                ? '#FDE047'
                : '#94A3B8'
            }
          />
        ))}

        {/* Protester Crowd Dots */}
        {snapshot.protesterPositions.map((p, idx) => (
          <circle
            key={`pr_${idx}`}
            cx={toMapX(p.x, size)}
            cy={toMapY(p.z, size)}
            r={1.6}
            fill={protesterColor(p.personality)}
          />
        ))}

        {/* Police Units */}
        {snapshot.policePositions.map((p, idx) => (
          <circle
            key={`pl_${idx}`}
            cx={toMapX(p.x, size)}
            cy={toMapY(p.z, size)}
            r={2}
            fill="#38BDF8"
            stroke="#0F172A"
            strokeWidth={0.6}
          />
        ))}

        {/* Military Units */}
        {snapshot.militaryPositions.map((m, idx) => (
          <rect
            key={`ml_${idx}`}
            x={toMapX(m.x, size) - 2}
            y={toMapY(m.z, size) - 2}
            width={4}
            height={4}
            fill="#10B981"
            stroke="#052E16"
            strokeWidth={0.6}
          />
        ))}

        {/* State VIP Helicopter Marker */}
        {snapshot.heliX !== undefined && snapshot.heliZ !== undefined && (
          <g transform={`translate(${toMapX(snapshot.heliX, size)}, ${toMapY(snapshot.heliZ, size)})`}>
            <line x1={-3.5} y1={-3.5} x2={3.5} y2={3.5} stroke="#22D3EE" strokeWidth={1.2} />
            <line x1={-3.5} y1={3.5} x2={3.5} y2={-3.5} stroke="#22D3EE" strokeWidth={1.2} />
            <circle cx={0} cy={0} r={1.8} fill="#0EA5E9" />
          </g>
        )}

        {/* VIP Vehicle Marker */}
        <rect
          x={vipSvgX - 3.3}
          y={vipSvgY - 3.3}
          width={6.6}
          height={6.6}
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
            r={3}
            fill="#FFFFFF"
            stroke="#F97316"
            strokeWidth={1.3}
          />
        )}
      </svg>

      {/* Zero-pill inline legend */}
      <div className="flex items-center justify-between text-[9px] text-slate-400 tabular-nums px-0.5">
        <span className="text-amber-300">VIP</span>
        <span aria-hidden="true">·</span>
        <span className="text-sky-400">Pol {snapshot.policePositions.length}</span>
        <span aria-hidden="true">·</span>
        {snapshot.protestActive ? (
          <span className="text-rose-400">Crd {snapshot.protesterPositions.length * 2}</span>
        ) : (
          <span className="text-yellow-300">Traf {traffic.length}</span>
        )}
        <span aria-hidden="true">·</span>
        <span className="text-cyan-300">Heli</span>
      </div>
    </div>
  );
};
