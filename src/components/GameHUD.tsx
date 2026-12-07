import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building,
  Building2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Gauge,
  Gavel,
  Handshake,
  Home,
  Landmark,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Moon,
  Newspaper,
  Pause,
  PhoneCall,
  Radar,
  Radio,
  Save,
  Scale,
  Shield,
  ShieldAlert,
  Siren,
  Sun,
  Sunset,
  TrendingUp,
  UserPlus,
  Users,
  Vote,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getDissatisfiedRepresentatives } from '../engine/politicalCrisis';
import { ConvoyTacticalOptionId, createDefaultSecurityTelemetry } from '../engine/securitySimulation';
import { getUnhappySeniorLeaders } from '../engine/simulation';
import {
  GameState,
  InteractiveTargetInfo,
  PoliceResponseLevel,
  ProtestLocationId,
  TimeOfDayMode,
  VipVehicleType,
  WorldMapSnapshot,
} from '../types/game';
import { PartySymbolIcon } from './PartyVisuals';
import { TacticalMinimap } from './TacticalMinimap';

export type ActivePanelId =
  | null
  | 'party'
  | 'alliance'
  | 'campaign'
  | 'counting'
  | 'government'
  | 'manifesto'
  | 'comms'
  | 'leader_call'
  | 'security_dashboard'
  | 'emergency_meeting'
  | 'corruption_console'
  | 'opposition_hq'
  | 'pause';

interface GameHUDProps {
  state: GameState;
  mapSnapshot: WorldMapSnapshot;
  nearestTarget: InteractiveTargetInfo | null;
  activePanel: ActivePanelId;
  muted: boolean;
  inVehicle: boolean;
  vehicleTransitioning?: 'entering' | 'exiting' | null;
  convoyActive: boolean;
  vipVehicleType: VipVehicleType;
  timeOfDay: TimeOfDayMode;
  sirenActive: boolean;
  roadshowActive: boolean;
  aerialCamActive: boolean;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onTouchMove: (x: number, y: number, sprint?: boolean) => void;
  onEnterBungalow: () => void;
  onOpenPanel: (panel: ActivePanelId, commsTab?: 'messages' | 'social') => void;
  onOpenGovMode: (mode: 'state' | 'bmc' | 'voting' | 'infra' | 'poach' | 'winners' | 'loans') => void;
  onToggleMute: () => void;
  onQuickSave: () => void;
  onToggleWorldZone: () => void;
  onToggleVehicle: () => void;
  onToggleConvoy: () => void;
  onSelectVipVehicle: (variant: VipVehicleType) => void;
  onCycleTimeOfDay: () => void;
  onTriggerHorn: () => void;
  onToggleSiren: () => void;
  onToggleRoadshow: () => void;
  onToggleAerialCam: () => void;
  onTeleportLandmark: (zoneId: string) => void;
  onInteractTarget: (target: InteractiveTargetInfo) => void;
  onCallPolice: () => void;
  onCallMilitary: () => void;
  onPoliceOrder: (order: 'cordon' | 'dialogue' | 'lathi_charge') => void;
  onPoliceResponseLevel: (level: PoliceResponseLevel) => void;
  onConvoyOption: (option: ConvoyTacticalOptionId) => void;
  onRecoverSecurityCollapse: () => void;
  onFocusProtest: (location: ProtestLocationId, surroundCar?: boolean) => void;
  onTriggerControversialOrder: () => void;
  onTriggerFight: () => void;
  playerArmed: boolean;
  onToggleWeapon: () => void;
  onFireWeapon: () => void;
  onSubmitResignation: () => void;
  arrestSequenceInfo?: {
    active: boolean;
    politicianName: string;
    houseRole: string;
    amountCr: number;
    stageLabel: string;
  } | null;
  onSkipArrestSequence?: () => void;
  toastMessage: string | null;
}

const VIP_VEHICLE_META: Array<{ id: VipVehicleType; label: string; short: string; tag: string }> = [
  { id: 'vip_suv', label: 'VIP Flagship Thar SUV', short: 'VIP SUV', tag: '4 Guards + Flag' },
  { id: 'cm_limo', label: 'CM Armored Luxury Sedan', short: 'CM Limo', tag: 'Fastest VIP Cruiser' },
  { id: 'campaign_rath', label: 'Maharally Campaign Rath Bus', short: 'Rally Rath', tag: 'Open-Top Rally Deck' },
  { id: 'armored_apc', label: 'Z+ Bulletproof Command APC', short: 'Z+ APC', tag: '6x6 Heavy Armor' },
];

const PROTEST_LOC_NAMES: Record<ProtestLocationId, string> = {
  vidhan_bhavan: 'Vidhan Bhavan',
  mantralaya: 'Mantralaya',
  bmc: 'BMC HQ',
  party_hq: 'Party HQ',
  residence: 'CM Residence',
  mla_office: 'MLA / MP Office',
  rally_ground: 'Azad Maidan',
  opposition_hq: 'Opposition HQ',
};

interface SwipeDismissBannerProps {
  onDismiss: () => void;
  className?: string;
  children: React.ReactNode;
}

const SwipeDismissBanner: React.FC<SwipeDismissBannerProps> = ({ onDismiss, className = '', children }) => {
  const [dragX, setDragX] = useState(0);
  const [dismissingDir, setDismissingDir] = useState<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    engaged: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      engaged: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId || dismissingDir !== null) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.engaged) {
      if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        g.engaged = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unsupported
        }
      } else if (Math.abs(dy) > 12) {
        gestureRef.current = null;
        return;
      } else {
        return;
      }
    }
    e.stopPropagation();
    setDragX(dx);
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    if (!g.engaged) return;
    e.stopPropagation();
    if (Math.abs(dragX) >= 54) {
      const dir = dragX >= 0 ? 1 : -1;
      setDismissingDir(dir);
      window.setTimeout(onDismiss, 160);
    } else {
      setDragX(0);
    }
  };

  const translate = dismissingDir !== null ? dismissingDir * 340 : dragX;
  const opacity = dismissingDir !== null ? 0 : Math.max(0.2, 1 - Math.abs(dragX) / 150);

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={finishGesture}
      style={{
        transform: `translateX(${translate}px)`,
        opacity,
        transition: gestureRef.current?.engaged ? 'none' : 'transform 160ms ease-out, opacity 160ms ease-out',
      }}
      className={`pointer-events-auto touch-pan-y select-none relative ${className}`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDismissingDir(1);
          window.setTimeout(onDismiss, 140);
        }}
        aria-label="Dismiss notification"
        className="absolute top-1.5 right-1.5 z-10 p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/90 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      {children}
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  mapSnapshot,
  nearestTarget,
  activePanel,
  muted,
  inVehicle,
  vehicleTransitioning,
  convoyActive,
  vipVehicleType,
  timeOfDay,
  sirenActive,
  roadshowActive,
  aerialCamActive,
  touchControlsEnabled,
  onToggleTouchControls,
  onTouchMove,
  onEnterBungalow,
  onOpenPanel,
  onOpenGovMode,
  onToggleMute,
  onQuickSave,
  onToggleWorldZone,
  onToggleVehicle,
  onToggleConvoy,
  onSelectVipVehicle,
  onCycleTimeOfDay,
  onTriggerHorn,
  onToggleSiren,
  onToggleRoadshow,
  onToggleAerialCam,
  onTeleportLandmark,
  onInteractTarget,
  onCallPolice,
  onCallMilitary,
  onPoliceOrder,
  onPoliceResponseLevel,
  onConvoyOption,
  onRecoverSecurityCollapse,
  onFocusProtest,
  onTriggerControversialOrder,
  onTriggerFight,
  playerArmed,
  onToggleWeapon,
  onFireWeapon,
  onSubmitResignation,
  arrestSequenceInfo,
  onSkipArrestSequence,
  toastMessage,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [teleportOpen, setTeleportOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [joyOffset, setJoyOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const [dismissedProtestKey, setDismissedProtestKey] = useState<string | null>(null);
  const [dismissedMsgId, setDismissedMsgId] = useState<string | null>(null);
  const [dismissedVisitorKey, setDismissedVisitorKey] = useState<string | null>(null);
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(null);
  const [dismissedSplitId, setDismissedSplitId] = useState<string | null>(null);

  const playerParty = state.parties[state.playerPartyId];
  const cmName = state.stateGovernment.formed
    ? state.politicians[state.stateGovernment.chiefMinisterId || '']?.fullName
    : null;
  const sec = state.security || createDefaultSecurityTelemetry();
  const dissatisfiedCount = getDissatisfiedRepresentatives(state).length;
  const activeCorruptionCount = (state.corruptionCases || []).filter(
    (c) => c.status !== 'arrested' && c.status !== 'dismissed'
  ).length;

  const electionLabel =
    state.activeElectionType === 'vidhan_sabha'
      ? 'Vidhan Sabha (288)'
      : state.activeElectionType === 'lok_sabha'
      ? 'Lok Sabha (48)'
      : state.activeElectionType === 'municipal_corp'
      ? `Municipal Corp (${state.constituencies.municipal_corp.length})`
      : state.activeElectionType === 'municipal_council'
      ? `Municipal Council (${state.constituencies.municipal_council.length})`
      : `BMC (${state.constituencies.bmc.length} Wards)`;

  const pendingEventsCount =
    state.partyEvents.filter((e) => !e.resolved).length +
    state.stateGovernment.activeAssemblyEvents.filter((e) => !e.resolved).length;

  const activeProtest = state.protest?.active ? state.protest : null;
  const protestKey = activeProtest
    ? `${activeProtest.location}:${activeProtest.title}:${activeProtest.currentOrder}:${activeProtest.policeCalled ? 1 : 0}:${activeProtest.surroundCar ? 1 : 0}:${activeProtest.againstPlayer ? 1 : 0}`
    : null;
  const showProtestCard = Boolean(activeProtest && protestKey !== dismissedProtestKey);

  const nextPollMod = state.nextElectionSwingPenalty ?? 0;
  const unreadMessages = (state.candidateMessages || []).filter((m) => m.status === 'unread');
  const latestUnreadMsg = unreadMessages[0] || null;
  const showUnreadMsgCard = Boolean(latestUnreadMsg && latestUnreadMsg.id !== dismissedMsgId);

  const unhappyLeaders = getUnhappySeniorLeaders(state);
  const warningKey = unhappyLeaders.length >= 2 ? `${state.day}:${unhappyLeaders.length}` : null;
  const showWarningCard = Boolean(warningKey && warningKey !== dismissedWarningKey);

  const visitingPol = state.visitingLeader ? state.politicians[state.visitingLeader.politicianId] : null;
  const visitorKey =
    visitingPol && state.visitingLeader
      ? `${state.visitingLeader.politicianId}:${state.visitingLeader.status}`
      : null;
  const showVisitorCard = Boolean(visitorKey && visitorKey !== dismissedVisitorKey);

  const latestSplit = state.partySplits?.[0] || null;
  const showSplitCard = Boolean(
    latestSplit &&
      latestSplit.day === state.day &&
      unhappyLeaders.length < 2 &&
      latestSplit.id !== dismissedSplitId
  );

  // Prioritize at most one secondary banner visible at a time so mobile screens remain clear; sliding reveals the next
  const activeSecondaryCard: 'msg' | 'visitor' | 'warning' | 'split' | null = showUnreadMsgCard
    ? 'msg'
    : showVisitorCard
    ? 'visitor'
    : showWarningCard
    ? 'warning'
    : showSplitCard
    ? 'split'
    : null;

  const zoneDisplayName =
    state.worldZone === 'living_bungalow_interior'
      ? 'Official Living Bungalow'
      : state.worldZone === 'party_hq_interior'
      ? 'Inside Party HQ'
      : 'Mumbai Civic District';

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOriginRef.current = { x: cx, y: cy, pointerId: e.pointerId };
    updateJoystick(e.clientX, e.clientY, cx, cy);
  };

  const updateJoystick = (clientX: number, clientY: number, cx: number, cy: number) => {
    const maxRadius = 38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setJoyOffset({ x: dx, y: dy });
    const mag = Math.min(1, dist / maxRadius);
    onTouchMove(dx / maxRadius, -dy / maxRadius, mag > 0.88);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current || joyOriginRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY, joyOriginRef.current.x, joyOriginRef.current.y);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current || joyOriginRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    joyOriginRef.current = null;
    setJoyOffset({ x: 0, y: 0 });
    onTouchMove(0, 0, false);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-4">
      {/* TOP PERIMETER CLUSTER */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex flex-col gap-2 items-start min-w-0">
          {/* Top-Left Party Status Strip (solid/rgba surface, zero backdrop-blur) */}
          <div className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-xl px-2.5 sm:px-4 py-2 sm:py-2.5 flex flex-col md:flex-row md:items-center gap-1.5 md:gap-4 shadow-lg max-w-[66vw] sm:max-w-none">
            <div className="flex items-center gap-2 min-w-0">
              <PartySymbolIcon symbolId={playerParty.symbolId} color={playerParty.primaryColor} size={28} />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
                  {playerParty.shortName} · President
                </div>
                <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                  {zoneDisplayName} · {electionLabel}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 md:pl-3 md:border-l md:border-slate-800 text-[10px] sm:text-xs tabular-nums">
              <div>
                <span className="text-slate-400">Funds </span>
                <span className="font-semibold text-emerald-400">₹{playerParty.treasuryCr} Cr</span>
              </div>
              <div>
                <span className="text-slate-400">Trust </span>
                <span className="font-semibold text-amber-400">{playerParty.publicTrust}%</span>
              </div>
              {nextPollMod !== 0 && (
                <div className="hidden sm:block">
                  <span className="text-slate-400">Next Poll </span>
                  <span className={`font-bold ${nextPollMod < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {nextPollMod > 0 ? `+${nextPollMod}` : nextPollMod} pts
                  </span>
                </div>
              )}
              <div>
                <span className="text-slate-400">Crowd Pressure </span>
                <span
                  className={`font-bold ${
                    sec.crowdPressure >= 65
                      ? 'text-emerald-400'
                      : sec.crowdPressure >= 30
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {Math.round(sec.crowdPressure)}/100
                </span>
              </div>
              <div className="hidden sm:block">
                <span className="text-slate-400">Dissidents </span>
                <span className={`font-bold ${dissatisfiedCount >= 20 ? 'text-rose-400' : 'text-slate-200'}`}>
                  {dissatisfiedCount}/20
                </span>
              </div>
              <div>
                <span className="text-slate-400">Day </span>
                <span className="font-semibold text-white">
                  {state.day} ({state.cycleYear})
                </span>
              </div>
              {cmName && (
                <div className="hidden md:block">
                  <span className="text-slate-400">CM </span>
                  <span className="font-semibold text-sky-300">{cmName}</span>
                </div>
              )}
              {state.phase === 'opposition' && (
                <span className="font-bold text-rose-400">OPPOSITION MODE</span>
              )}
              {state.stateGovernment.noConfidenceActive && (
                <span className="font-bold text-rose-400">NO-CONFIDENCE MOTION</span>
              )}
            </div>
          </div>

          {/* LIVE 3D ACB ARREST BROADCAST STRIP (Non-blocking during cinematic 3D arrest) */}
          {!activePanel && arrestSequenceInfo?.active && (
            <div className="pointer-events-auto w-[min(24rem,calc(100vw-1rem))] sm:w-[29rem] bg-slate-950/94 border border-rose-500/80 rounded-xl px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Gavel className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  LIVE ACB ARREST · {arrestSequenceInfo.houseRole} {arrestSequenceInfo.politicianName} (₹
                  {arrestSequenceInfo.amountCr} Cr)
                </div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">
                  {arrestSequenceInfo.stageLabel}
                </div>
              </div>
              {onSkipArrestSequence && (
                <button
                  onClick={onSkipArrestSequence}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-amber-300 shrink-0 cursor-pointer"
                >
                  Free Cam
                </button>
              )}
            </div>
          )}

          {/* LIVE PROTEST & POLICE / MILITARY COMMAND BAR (Swipe left/right to dismiss; compact reopen chip stays available) */}
          {activeProtest && !activePanel && !showProtestCard && (
            <button
              onClick={() => setDismissedProtestKey(null)}
              className="pointer-events-auto px-2.5 py-1.5 rounded-lg bg-rose-950/95 border border-rose-500/70 text-[11px] font-bold text-rose-200 flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>
                {activeProtest.surroundCar
                  ? `${activeProtest.crowdCount} Around Car`
                  : `Protest: ${PROTEST_LOC_NAMES[activeProtest.location]}`}
              </span>
              <span className="text-amber-300 underline ml-0.5">Commands</span>
            </button>
          )}

          {activeProtest && !activePanel && showProtestCard && (
            <SwipeDismissBanner
              onDismiss={() => setDismissedProtestKey(protestKey)}
              className="w-[min(21.5rem,calc(100vw-1rem))] sm:w-[24.5rem] bg-slate-950/94 border border-rose-500/70 rounded-xl p-2.5 sm:p-3.5 pr-7 shadow-2xl space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-rose-300 leading-tight">
                      {activeProtest.surroundCar
                        ? `${activeProtest.crowdCount} Protesters Block Car`
                        : `Protest: ${PROTEST_LOC_NAMES[activeProtest.location]}`}
                    </div>
                    <div className="text-xs font-bold text-white leading-snug truncate">{activeProtest.title}</div>
                    <p className="text-[10px] sm:text-[11px] text-slate-300 leading-snug mt-0.5 line-clamp-1 sm:line-clamp-2">
                      {activeProtest.reason}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onFocusProtest(activeProtest.location, activeProtest.surroundCar)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] sm:text-[11px] font-semibold text-amber-300 flex items-center gap-1 shrink-0 cursor-pointer"
                  title={
                    activeProtest.surroundCar
                      ? 'Center camera on your VIP car surrounded by 100 protesters'
                      : 'Move outside to witness and command police on site'
                  }
                >
                  <Eye className="w-3 h-3" />
                  {activeProtest.surroundCar ? 'Focus' : 'Outside'}
                </button>
              </div>

              {activeProtest.surroundCar && !activeProtest.againstPlayer && (
                <div className="hidden sm:block px-2.5 py-1.5 rounded-lg bg-slate-900 border border-sky-500/40 text-[11px] text-sky-200 leading-snug">
                  Seated safely in SUV (cannot hit protesters). Car police stepped out with shields &amp; lathis.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-300 tabular-nums border-y border-slate-800/80 py-1">
                <span>
                  Pressure:{' '}
                  <strong className={sec.crowdPressure >= 65 ? 'text-emerald-400' : sec.crowdPressure >= 30 ? 'text-amber-400' : 'text-rose-400'}>
                    {Math.round(sec.crowdPressure)}/100
                  </strong>
                </span>
                <span className="capitalize">Mood: {activeProtest.personality}</span>
                <span>Police: {Math.round(sec.policeStrength)}/100</span>
              </div>

              {activeProtest.againstPlayer ? (
                <div className="space-y-1.5">
                  <div className="p-2 rounded-lg bg-rose-950/90 border border-rose-500/60 text-[10px] sm:text-[11px] text-rose-100 space-y-1">
                    <div className="font-bold text-rose-300 uppercase tracking-wide">
                      Criminal Offense — Citizens Demand Resignation!
                    </div>
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${state.criminalCase?.pressureLevel ?? 75}%` }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={onSubmitResignation}
                    className="w-full py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    Submit Resignation Now
                  </button>
                </div>
              ) : !activeProtest.policeCalled ? (
                <button
                  onClick={onCallPolice}
                  className="w-full py-1.5 sm:py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Call Mumbai Police Squad
                </button>
              ) : (
                <div className="space-y-1.5">
                  {/* Live Switchable Police Response Level (Low / Medium / High) */}
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as PoliceResponseLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => onPoliceResponseLevel(lvl)}
                        className={`py-1 px-1.5 rounded text-[10px] font-bold uppercase cursor-pointer border ${
                          activeProtest.responseLevel === lvl
                            ? lvl === 'high'
                              ? 'bg-rose-600 border-rose-400 text-white'
                              : lvl === 'medium'
                              ? 'bg-amber-500 border-amber-300 text-slate-950'
                              : 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {lvl} Resp
                      </button>
                    ))}
                  </div>

                  {/* Convoy Surround Options A-F */}
                  {activeProtest.surroundCar && (
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      <button
                        onClick={() => onConvoyOption('additional_police')}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 font-semibold text-left cursor-pointer"
                      >
                        A. +Police Squad
                      </button>
                      <button
                        onClick={() => onConvoyOption('convoy_protection')}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-semibold text-left cursor-pointer"
                      >
                        B. Convoy Guard
                      </button>
                      <button
                        onClick={() => onConvoyOption('military_assistance')}
                        className="px-2 py-1 rounded bg-lime-950/80 hover:bg-lime-900 border border-lime-500/50 text-lime-200 font-semibold text-left cursor-pointer"
                      >
                        C. Military ({sec.securityPerimeterM}m)
                      </button>
                      <button
                        onClick={() => onConvoyOption('negotiate')}
                        className="px-2 py-1 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-semibold text-left cursor-pointer"
                      >
                        D. Negotiate
                      </button>
                      <button
                        onClick={() => onConvoyOption('alternative_exit')}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-left cursor-pointer"
                      >
                        E. Alt Exit Route
                      </button>
                      <button
                        onClick={() => onConvoyOption('wait_controlled')}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-left cursor-pointer"
                      >
                        F. Wait Secured
                      </button>
                    </div>
                  )}

                  {activeProtest.currentOrder === 'military_protection' ? (
                    <div className="p-2 rounded-lg bg-emerald-950/85 border border-emerald-500/60 text-[10px] sm:text-[11px] text-emerald-100 font-medium flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Military Square ({sec.securityPerimeterM}m) active — holding {activeProtest.crowdCount} protesters outside perimeter!
                      </span>
                    </div>
                  ) : activeProtest.currentOrder === 'lathi_charge' ? (
                    <div className="p-2 rounded-lg bg-rose-950/80 border border-rose-500/50 text-[10px] sm:text-[11px] text-rose-100 font-medium flex items-center gap-2">
                      <Gavel className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>High Response Lathi Charge active (-11% Trust, HR &amp; Court review).</span>
                    </div>
                  ) : activeProtest.currentOrder === 'dialogue' ? (
                    <div className="p-2 rounded-lg bg-emerald-950/80 border border-emerald-500/50 text-[10px] sm:text-[11px] text-emerald-100 font-medium flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Peaceful talks accepted — crowd dispersing calmly (+2.5 Next Poll).</span>
                    </div>
                  ) : !activeProtest.surroundCar ? (
                    <div className="grid grid-cols-1 gap-1">
                      <button
                        onClick={onCallMilitary}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-lime-950/80 hover:bg-lime-900/80 border border-lime-500/60 text-[11px] sm:text-xs text-lime-100 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-bold flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 text-lime-400" />
                          Call Military Protection
                        </span>
                        <span className="text-[10px] text-lime-300 font-semibold">Emergency Auth</span>
                      </button>
                      <button
                        onClick={() => onPoliceOrder('cordon')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] sm:text-xs text-slate-100 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-semibold flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-sky-400" />
                          Hold Barricade (No Hit)
                        </span>
                        <span className="text-[10px] text-slate-400">-0.8% Trust</span>
                      </button>
                      <button
                        onClick={() => onPoliceOrder('dialogue')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/50 text-[11px] sm:text-xs text-emerald-100 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-semibold flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                          Peaceful Talks (₹4 Cr)
                        </span>
                        <span className="text-[10px] text-emerald-300 font-semibold">+2.5 Poll</span>
                      </button>
                      <button
                        onClick={() => onPoliceOrder('lathi_charge')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 border border-rose-400/60 text-[11px] sm:text-xs text-white flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-bold flex items-center gap-1.5">
                          <Gavel className="w-3.5 h-3.5 text-amber-200" />
                          Lathi Charge (High Resp)
                        </span>
                        <span className="text-[10px] text-amber-200 font-bold">-7.5 Poll</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
              <div className="text-[9px] text-slate-500 sm:hidden">Slide card left/right to hide</div>
            </SwipeDismissBanner>
          )}

          {/* SINGLE COMPACT SWIPE-TO-DISMISS SECONDARY NOTIFICATION (Never floods phone viewport) */}
          {!activePanel && activeSecondaryCard === 'msg' && latestUnreadMsg && (
            <SwipeDismissBanner
              onDismiss={() => setDismissedMsgId(latestUnreadMsg.id)}
              className="w-[min(21.5rem,calc(100vw-1rem))] sm:w-[24.5rem] bg-slate-950/94 border border-amber-500/70 rounded-xl p-2.5 pr-8 shadow-2xl flex items-center justify-between gap-2.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-[11px] font-bold text-amber-300">
                    New Message ({unreadMessages.length})
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {latestUnreadMsg.senderName}: {latestUnreadMsg.subject}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onOpenPanel('comms', 'messages')}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
              >
                Reply
              </button>
            </SwipeDismissBanner>
          )}

          {!activePanel && activeSecondaryCard === 'visitor' && visitingPol && state.visitingLeader && (
            <SwipeDismissBanner
              onDismiss={() => setDismissedVisitorKey(visitorKey)}
              className="w-[min(21.5rem,calc(100vw-1rem))] sm:w-[24.5rem] bg-slate-950/94 border border-sky-500/70 rounded-xl p-2.5 pr-8 shadow-2xl flex items-center justify-between gap-2.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Car className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-sky-300 truncate">
                    {state.visitingLeader.status === 'arrived'
                      ? `${visitingPol.fullName} Arrived`
                      : `${visitingPol.fullName} Driving Over`}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">Tap to negotiate 1-on-1</div>
                </div>
              </div>
              <button
                onClick={() => onOpenPanel('leader_call')}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
              >
                {state.visitingLeader.status === 'arrived' ? 'Talk' : 'View'}
              </button>
            </SwipeDismissBanner>
          )}

          {!activePanel && activeSecondaryCard === 'warning' && unhappyLeaders.length >= 2 && (
            <SwipeDismissBanner
              onDismiss={() => setDismissedWarningKey(warningKey)}
              className="w-[min(21.5rem,calc(100vw-1rem))] sm:w-[24.5rem] bg-slate-950/94 border border-rose-500/70 rounded-xl p-2.5 pr-8 shadow-2xl flex items-center justify-between gap-2.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-rose-300 truncate">
                    Split Warning ({unhappyLeaders.length}/3 Unhappy Leaders)
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">Call leaders by car to calm rebellion</div>
                </div>
              </div>
              <button
                onClick={() => onOpenPanel('leader_call')}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shrink-0 cursor-pointer"
              >
                Call
              </button>
            </SwipeDismissBanner>
          )}

          {!activePanel && activeSecondaryCard === 'split' && latestSplit && (
            <SwipeDismissBanner
              onDismiss={() => setDismissedSplitId(latestSplit.id)}
              className="w-[min(21.5rem,calc(100vw-1rem))] sm:w-[24.5rem] bg-slate-950/94 border border-rose-500/70 rounded-xl p-2.5 pr-8 shadow-2xl"
            >
              <div className="text-[11px] font-bold text-rose-300 uppercase truncate">
                Faction Split: {latestSplit.newPartyName}
              </div>
              <div className="text-[10px] text-slate-200 mt-0.5 line-clamp-2 leading-snug">{latestSplit.summary}</div>
            </SwipeDismissBanner>
          )}
        </div>

        {/* Top-Right Utility Controls + Live Tactical Minimap */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 relative">
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <div className="relative">
              <button
                onClick={() => setTeleportOpen((v) => !v)}
                className="px-2.5 sm:px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Locations</span>
              </button>
              {teleportOpen && (
                <div className="absolute right-0 mt-2 w-68 max-h-[70vh] overflow-y-auto bg-slate-950 border border-slate-800 rounded-xl p-2 shadow-2xl space-y-1 z-30">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">Mumbai Extended Landmarks</div>
                  {[
                    { id: 'zone_raj_bhavan', label: 'Raj Bhavan (Governor House)' },
                    { id: 'zone_high_court', label: 'Bombay High Court' },
                    { id: 'zone_bkc_summit', label: 'BKC Mega Convention Hall' },
                    { id: 'zone_gateway_india', label: 'Gateway of India Waterfront' },
                    { id: 'zone_vip_helipad', label: 'Coastal VIP Helipad & Press Tower' },
                    { id: 'zone_party_hq', label: `${playerParty.shortName} Party HQ` },
                    { id: 'zone_living_bungalow', label: 'Official Sea-View Living Bungalow' },
                    { id: 'zone_vidhan', label: 'Vidhan Bhavan (Assembly)' },
                    { id: 'zone_mantralaya', label: 'Mantralaya Secretariat' },
                    { id: 'zone_bmc', label: 'BMC Headquarters' },
                    { id: 'zone_maidan', label: 'Azad Maidan Rally Ground' },
                    { id: 'zone_mla_office', label: 'MLA / MP Constituency Office' },
                    { id: 'zone_opposition_hq', label: 'Opposition Party HQ' },
                  ].map((loc) => (
                    <button
                      key={loc.id}
                      onClick={() => {
                        onTeleportLandmark(loc.id);
                        setTeleportOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-md text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      {loc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {state.worldZone === 'mumbai_city' && (
              <>
                <div className="relative">
                  <button
                    onClick={() => setGarageOpen((v) => !v)}
                    className="p-2 sm:px-2.5 sm:py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-sky-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="VIP Garage — Switch Flagship Vehicle (Shortcut: G)"
                  >
                    <Car className="w-4 h-4" />
                    <span className="hidden md:inline">
                      {VIP_VEHICLE_META.find((v) => v.id === vipVehicleType)?.short || 'Garage'}
                    </span>
                  </button>
                  {garageOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-slate-950 border border-slate-800 rounded-xl p-2 shadow-2xl space-y-1 z-30">
                      <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                        VIP Motorcade Garage (Key: G)
                      </div>
                      {VIP_VEHICLE_META.map((veh) => (
                        <button
                          key={veh.id}
                          onClick={() => {
                            onSelectVipVehicle(veh.id);
                            setGarageOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-center justify-between gap-2 cursor-pointer ${
                            vipVehicleType === veh.id
                              ? 'bg-sky-600/25 border border-sky-500/60 text-white font-semibold'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <span>{veh.label}</span>
                          <span className="text-[10px] text-amber-300 shrink-0">{veh.tag}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={onCycleTimeOfDay}
                  className="p-2 sm:px-2.5 sm:py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-amber-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="Switch Mumbai Time of Day (Day / Sunset / Night)"
                >
                  {timeOfDay === 'night' ? (
                    <Moon className="w-4 h-4 text-sky-300" />
                  ) : timeOfDay === 'sunset' ? (
                    <Sunset className="w-4 h-4 text-orange-400" />
                  ) : (
                    <Sun className="w-4 h-4 text-amber-300" />
                  )}
                  <span className="hidden lg:inline capitalize">{timeOfDay}</span>
                </button>

                <button
                  onClick={onToggleAerialCam}
                  className={`p-2 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    aerialCamActive
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                      : 'bg-slate-950/90 hover:bg-slate-800 border-slate-800 text-cyan-300'
                  }`}
                  title="VIP Helicopter Aerial Camera (Shortcut: C)"
                >
                  <Camera className="w-4 h-4" />
                  <span className="hidden lg:inline">Heli Cam</span>
                </button>
              </>
            )}

            <button
              onClick={() => setShowMinimap((v) => !v)}
              className={`p-2 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showMinimap
                  ? 'bg-slate-900 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950/90 hover:bg-slate-800 border-slate-800 text-slate-300'
              }`}
              title="Toggle 2D Tactical Radar"
            >
              <Radar className="w-4 h-4" />
              <span className="hidden md:inline">Radar</span>
            </button>

            <button
              onClick={onToggleTouchControls}
              className={`p-2 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                touchControlsEnabled
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                  : 'bg-slate-950/90 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
              title="Toggle Mobile Touch Joystick Controls"
            >
              <Gamepad2 className="w-4 h-4" />
              <span className="hidden md:inline">Touch Pad</span>
            </button>

            <button
              onClick={onQuickSave}
              className="p-2 sm:px-3 sm:py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Quick Save"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Save</span>
            </button>

            <button
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer"
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
            </button>

            <button
              onClick={() => onOpenPanel('pause')}
              className="p-2 sm:px-3 sm:py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>

          {showMinimap && !activePanel && state.worldZone === 'mumbai_city' && (
            <div className="hidden sm:block">
              <TacticalMinimap snapshot={mapSnapshot} compact />
            </div>
          )}
        </div>
      </div>

      {/* Toast Notification (if active) */}
      {toastMessage && (
        <div className="mx-auto max-w-[min(24rem,90vw)] bg-slate-950/95 border border-amber-500/50 text-amber-100 px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium text-center shadow-lg line-clamp-2">
          {toastMessage}
        </div>
      )}

      {/* BOTTOM TOUCH CONTROLS, COLLAPSIBLE CONTROL DOCK & PROXIMITY PROMPT */}
      <div className="flex flex-col items-center gap-2">
        {nearestTarget && !activePanel && (
          <button
            onClick={() => onInteractTarget(nearestTarget)}
            className="pointer-events-auto bg-slate-950/95 hover:bg-slate-900 border border-amber-500/70 rounded-xl px-4 sm:px-5 py-2 sm:py-2.5 flex items-center gap-3 shadow-xl cursor-pointer transition-transform active:scale-95"
          >
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-xs">E</span>
            <div className="text-left">
              <div className="text-xs sm:text-sm font-bold text-white leading-tight">{nearestTarget.label}</div>
              <div className="text-[11px] text-slate-300">{nearestTarget.subtitle}</div>
            </div>
          </button>
        )}

        {inVehicle && !activePanel && (
          <div className="pointer-events-auto bg-slate-950/92 border border-sky-500/50 rounded-xl px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs text-sky-100 shadow-lg flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {activeProtest?.surroundCar ? (
              <>
                <span className="font-semibold text-rose-300">
                  VIP Car Surrounded by {activeProtest.crowdCount} Protesters — Speed Locked (Cannot Hit Crowd)
                </span>
                <span className="hidden sm:inline text-slate-300">
                  Car police guarding outside · Stay seated &amp; Call Military or Order Police
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-amber-300 flex items-center gap-1 tabular-nums">
                  <Gauge className="w-3.5 h-3.5 text-sky-400" />
                  {mapSnapshot.speedKmh ?? 0} km/h
                </span>
                <span className="font-semibold text-sky-200">
                  {VIP_VEHICLE_META.find((v) => v.id === vipVehicleType)?.short || 'VIP SUV'}
                </span>
                <button
                  onClick={onTriggerHorn}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                  title="VIP Horn (Key: H)"
                >
                  Horn (H)
                </button>
                <button
                  onClick={onToggleSiren}
                  className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    sirenActive
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-sky-300'
                  }`}
                  title="Escort Police Siren & Flashers (Key: L)"
                >
                  <Siren className="w-3 h-3" />
                  {sirenActive ? 'Siren ON' : 'Siren'}
                </button>
                <button
                  onClick={onToggleRoadshow}
                  className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    roadshowActive
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-emerald-300'
                  }`}
                  title="Drive past Mumbai landmarks for live Public Trust boosts (Key: R)"
                >
                  <Megaphone className="w-3 h-3" />
                  {roadshowActive ? 'Roadshow ON' : 'Roadshow'}
                </button>
                <span className="hidden lg:inline text-slate-400">W/S Drive · A/D Steer · G Switch · F Exit</span>
              </>
            )}
          </div>
        )}

        {/* MOBILE VIRTUAL ANALOG JOYSTICK & LARGE THUMB BUTTONS */}
        {touchControlsEnabled && !activePanel && !state.criminalCase?.forcedResigned && (
          <div className="w-full flex items-end justify-between px-1 sm:px-3 pb-1 pointer-events-none">
            {/* Left Virtual Analog Joystick */}
            <div
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="pointer-events-auto touch-none select-none w-28 h-28 rounded-full bg-slate-950/75 border-2 border-slate-700/90 shadow-2xl relative flex items-center justify-center"
            >
              <div className="absolute top-1.5 text-[9px] font-bold text-slate-400">▲</div>
              <div className="absolute bottom-1.5 text-[9px] font-bold text-slate-400">▼</div>
              <div className="absolute left-2 text-[9px] font-bold text-slate-400">◀</div>
              <div className="absolute right-2 text-[9px] font-bold text-slate-400">▶</div>
              <div
                className="w-12 h-12 rounded-full bg-amber-500 border-2 border-amber-200 shadow-lg pointer-events-none"
                style={{
                  transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
                }}
              />
            </div>

            {/* Right Thumb Action Cluster (>= 48px targets) */}
            <div className="pointer-events-auto grid grid-cols-2 gap-2">
              <button
                onClick={() => (nearestTarget ? onInteractTarget(nearestTarget) : onOpenPanel('leader_call'))}
                className={`min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer ${
                  nearestTarget
                    ? 'bg-amber-500 border-amber-200 text-slate-950'
                    : 'bg-slate-950/85 border-slate-700 text-slate-100'
                }`}
              >
                <span className="text-xs leading-none">{nearestTarget ? 'USE' : 'TALK'}</span>
                <span className="text-[9px] opacity-80">{nearestTarget ? 'Action' : 'Leader'}</span>
              </button>

              <button
                onClick={onToggleVehicle}
                disabled={Boolean(vehicleTransitioning)}
                className={`min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer ${
                  inVehicle
                    ? 'bg-sky-500 border-sky-200 text-slate-950'
                    : 'bg-slate-950/85 border-slate-700 text-sky-300'
                }`}
              >
                <Car className="w-4 h-4" />
                <span className="text-[9px]">{inVehicle ? 'Exit Car' : 'VIP Car'}</span>
              </button>

              <button
                onClick={() => onOpenPanel('leader_call')}
                className="min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-700 text-amber-300 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                <span className="text-[9px]">Call Car</span>
              </button>

              {!inVehicle && state.worldZone === 'mumbai_city' ? (
                <>
                  <button
                    onClick={onTriggerFight}
                    className="min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl bg-slate-950/85 border border-rose-700/70 text-rose-300 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer"
                  >
                    <Gavel className="w-4 h-4" />
                    <span className="text-[9px]">Punch</span>
                  </button>
                  <button
                    onClick={onToggleWeapon}
                    className={`min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer ${
                      playerArmed
                        ? 'bg-amber-500 border-amber-200 text-slate-950'
                        : 'bg-slate-950/85 border-slate-700 text-amber-300'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    <span className="text-[9px]">{playerArmed ? 'Holster' : 'Gun'}</span>
                  </button>
                  <button
                    onClick={onFireWeapon}
                    className="min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-300 text-white text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer"
                  >
                    <Flame className="w-4 h-4" />
                    <span className="text-[9px]">Fire</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={onEnterBungalow}
                  className="min-w-[54px] min-h-[50px] px-3 py-2 rounded-xl bg-slate-950/85 border border-emerald-700/70 text-emerald-300 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 shadow-xl active:scale-95 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span className="text-[9px]">
                    {state.worldZone === 'living_bungalow_interior' ? 'Outside' : 'Bungalow'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Collapse/Expand Handle */}
        <button
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto px-3 py-1 rounded-t-lg bg-slate-950/90 border border-b-0 border-slate-800 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Command Dock' : 'Hide Dock'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-xl p-1.5 flex flex-nowrap sm:flex-wrap overflow-x-auto items-center justify-start sm:justify-center gap-1 shadow-2xl max-w-[96vw]">
            <button
              onClick={onToggleWorldZone}
              className="px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              {state.worldZone === 'party_hq_interior' ? 'Exit Party HQ' : 'Enter Party HQ'}
            </button>

            <button
              onClick={onEnterBungalow}
              className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                state.worldZone === 'living_bungalow_interior'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
              title="Enter your AAA Sea-View Official Living Bungalow Interior"
            >
              <Home className={`w-3.5 h-3.5 ${state.worldZone === 'living_bungalow_interior' ? 'text-slate-950' : 'text-amber-400'}`} />
              {state.worldZone === 'living_bungalow_interior' ? 'Exit Bungalow' : 'Living Bungalow'}
            </button>

            <button
              onClick={() => onOpenPanel('leader_call')}
              className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'leader_call'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : unhappyLeaders.length >= 2
                  ? 'bg-rose-950/75 text-rose-200 border border-rose-500/50 hover:bg-rose-900/80'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
              title="Call any party leader — they drive up in a car for a 1-on-1 talk"
            >
              <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
              Call Leader{state.visitingLeader?.status === 'arrived' ? ' (Here!)' : ''}
            </button>

            <button
              onClick={onToggleVehicle}
              disabled={Boolean(vehicleTransitioning)}
              className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                vehicleTransitioning
                  ? 'bg-slate-800 text-amber-300'
                  : inVehicle
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
              title="Board & Drive VIP Flagship SUV (4 Police Guards inside) or Exit (Shortcut: F)"
            >
              <Car className={`w-3.5 h-3.5 ${inVehicle ? 'text-slate-950' : 'text-sky-400'}`} />
              {vehicleTransitioning === 'exiting'
                ? 'Exiting SUV...'
                : vehicleTransitioning === 'entering'
                ? 'Boarding SUV...'
                : inVehicle
                ? 'Exit VIP Car (F)'
                : 'VIP SUV (F)'}
            </button>

            <button
              onClick={onToggleConvoy}
              className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                convoyActive ? 'bg-slate-800 text-amber-300 border border-amber-500/40' : 'text-slate-400 hover:bg-slate-800'
              }`}
              title="Toggle 12-Vehicle Mumbai Police Escort Convoy (6 Ahead + 6 Behind)"
            >
              <Shield className={`w-3.5 h-3.5 ${convoyActive ? 'text-amber-400' : 'text-slate-500'}`} />
              {state.stateGovernment.formed
                ? convoyActive
                  ? 'CM Convoy: 12'
                  : 'CM Convoy: Off'
                : convoyActive
                ? 'Convoy: 12'
                : 'Convoy: Off'}
            </button>

            <button
              onClick={onTriggerControversialOrder}
              className="px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/60 border border-rose-800/40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Increase tax or price surcharge (+₹18 Cr funds, triggers 100 protesters surrounding your VIP car!)"
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              Tax &amp; Price Hike
            </button>

            {!inVehicle && state.worldZone === 'mumbai_city' && (
              <>
                <button
                  onClick={onTriggerFight}
                  className="px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium text-amber-300 hover:bg-amber-950/60 border border-amber-700/40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  title="Throw street punch on foot (Q). Hitting a citizen sparks a Criminal Case, Protest & Forced Resignation!"
                >
                  <Gavel className="w-3.5 h-3.5 text-amber-400" />
                  Fight (Q)
                </button>
                <button
                  onClick={onToggleWeapon}
                  className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    playerArmed
                      ? 'bg-amber-500 text-slate-950 font-bold border border-amber-300'
                      : 'text-slate-200 hover:bg-slate-800 border border-slate-700/70'
                  }`}
                  title="Draw or holster licensed VIP sidearm (Shortcut: X). Police escort also draws pistols!"
                >
                  <Crosshair className={`w-3.5 h-3.5 ${playerArmed ? 'text-slate-950' : 'text-amber-400'}`} />
                  {playerArmed ? 'Holster (X)' : 'Gun (X)'}
                </button>
                <button
                  onClick={onFireWeapon}
                  className="px-3 py-2.5 sm:py-2 rounded-lg text-xs font-bold text-white bg-rose-700 hover:bg-rose-600 border border-rose-400/60 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  title="Fire VIP sidearm (Shortcut: V). Deter violent protesters or trigger excessive force charges if hitting citizens."
                >
                  <Flame className="w-3.5 h-3.5 text-amber-200" />
                  Fire (V)
                </button>
              </>
            )}

            <button
              onClick={() => onOpenPanel('party')}
              className={`px-3 py-2.5 sm:py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'party' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Party & Leaders
            </button>

            <button
              onClick={() => onOpenPanel('alliance')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'alliance' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Handshake className="w-3.5 h-3.5" />
              Alliances ({state.alliances.filter((a) => a.active).length})
            </button>

            <button
              onClick={() => onOpenPanel('campaign')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'campaign' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Tickets & Campaign
            </button>

            <button
              onClick={() => onOpenPanel('counting')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'counting' ? 'bg-rose-600 text-white font-semibold' : 'text-rose-300 hover:bg-slate-800'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Election & Counting
            </button>

            <button
              onClick={() => onOpenPanel('government')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'government' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              {state.activeElectionType === 'bmc' ? <Landmark className="w-3.5 h-3.5" /> : <Crown className="w-3.5 h-3.5" />}
              CM, Cabinet & BMC
            </button>

            <button
              onClick={() => onOpenGovMode('voting')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-violet-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Nominate 3 Candidates & Hold Secret Ballot Vote for CM, Mayor, DyCM & State President"
            >
              <Vote className="w-3.5 h-3.5 text-violet-400" />
              Internal Vote
            </button>

            <button
              onClick={() => onOpenGovMode('loans')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Borrow Party Credit / Bank Loans & Manage Repayments"
            >
              <Banknote className="w-3.5 h-3.5 text-emerald-400" />
              Loans
              {(state.loans || []).filter((l) => l.status === 'active').length > 0
                ? ` (${(state.loans || []).filter((l) => l.status === 'active').length})`
                : ''}
            </button>

            <button
              onClick={() => onOpenGovMode('infra')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Build Real 3D Mumbai Infrastructure (Metro, Coastal Road, Sea Link, Hospital, Solar Grid, IT Hub)"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              Infra ({(state.infrastructureProjects || []).filter((p) => p.status === 'completed').length}/
              {(state.infrastructureProjects || []).length || 6})
            </button>

            <button
              onClick={() => onOpenGovMode('winners')}
              className="px-3 py-2 rounded-lg text-xs font-medium text-indigo-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="View all sitting MLAs, MPs & Corporators until the next election (including split/switched parties)"
            >
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              MLA/MP Winners
            </button>

            {(state.liveElection?.completed ||
              Object.values(state.houseWinners || {}).some((arr) => (arr?.length || 0) > 0)) && (
              <button
                onClick={() => onOpenGovMode('poach')}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-sky-300 bg-sky-950/60 border border-sky-500/40 hover:bg-sky-900/70 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Negotiate with winning candidates to join your party and increase seat count"
              >
                <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                Buy Winners (+Seats)
              </button>
            )}

            <button
              onClick={() => onOpenPanel('manifesto')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'manifesto' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              Manifesto &amp; News{pendingEventsCount > 0 ? ` (${pendingEventsCount})` : ''}
            </button>

            <button
              onClick={() => onOpenPanel('comms', 'messages')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'comms'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : unreadMessages.length > 0
                  ? 'bg-amber-950/70 text-amber-300 border border-amber-500/40 hover:bg-amber-900/70'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Messages{unreadMessages.length > 0 ? ` (${unreadMessages.length})` : ''}
            </button>

            <button
              onClick={() => onOpenPanel('security_dashboard')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'security_dashboard'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-emerald-300 hover:bg-slate-800'
              }`}
              title="Security & Political Command Dashboard (Crowd Pressure, Military Perimeter, HQ Security & 3D Graphics)"
            >
              <Shield className="w-3.5 h-3.5" />
              Security ({Math.round(sec.crowdPressure)}%)
            </button>

            <button
              onClick={() => onOpenPanel('emergency_meeting')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'emergency_meeting'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : dissatisfiedCount >= 20
                  ? 'bg-rose-950/80 text-rose-200 border border-rose-500/60 hover:bg-rose-900'
                  : 'text-amber-300 hover:bg-slate-800'
              }`}
              title="Dissatisfied MLA/MP Crisis Summit & Rebellion Resolution (5/10/15/20+ Tiers)"
            >
              <Users className="w-3.5 h-3.5" />
              Crisis Meet ({dissatisfiedCount}/20)
            </button>

            <button
              onClick={() => onOpenPanel('corruption_console')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'corruption_console'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-sky-300 hover:bg-slate-800'
              }`}
              title="MLA/MP Corruption Dossiers, 3D Office Visit & Police Commissioner Desk"
            >
              <Scale className="w-3.5 h-3.5" />
              Corruption ({activeCorruptionCount})
            </button>

            <button
              onClick={() => onOpenPanel('opposition_hq')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'opposition_hq' || state.phase === 'opposition'
                  ? 'bg-rose-600 text-white font-semibold'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
              title="Opposition Party HQ, Shadow Cabinet, Protests & Comeback Elections"
            >
              <Landmark className="w-3.5 h-3.5" />
              Opposition HQ
            </button>

            <button
              onClick={() => onOpenPanel('comms', 'social')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activePanel === 'comms' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-sky-300 hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Social Media
            </button>
          </div>
        )}
      </div>

      {/* Security Containment Collapse Recovery Modal */}
      {sec.securityCollapseGameOver && (
        <div className="fixed inset-0 z-50 pointer-events-auto bg-slate-950/92 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-slate-950 border border-rose-500/70 p-6 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-rose-950 border border-rose-500/60 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            </div>
            <h3 className="text-lg font-extrabold text-white">Security Containment Collapsed (0/100)</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {sec.securityCollapseReason ||
                'Crowd containment fell to 0/100 during intense street agitation. VIP armored convoy and security detail require emergency medical evacuation.'}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Vehicle Integrity</div>
                <div className="font-bold text-rose-400">{sec.vehicleHealth}%</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">VIP Health</div>
                <div className="font-bold text-rose-400">{sec.playerHealth}%</div>
              </div>
            </div>
            <button
              onClick={onRecoverSecurityCollapse}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Emergency Medical Evacuation &amp; Rebuild Security
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
