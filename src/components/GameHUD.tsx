import React, { useState } from 'react';
import {
  AlertTriangle,
  Building,
  Car,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Flame,
  Gavel,
  Handshake,
  Landmark,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Newspaper,
  Pause,
  Radio,
  Save,
  Shield,
  ShieldAlert,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameState, InteractiveTargetInfo, ProtestLocationId } from '../types/game';
import { PartySymbolIcon } from './PartyVisuals';

export type ActivePanelId =
  | null
  | 'party'
  | 'alliance'
  | 'campaign'
  | 'counting'
  | 'government'
  | 'manifesto'
  | 'comms'
  | 'pause';

interface GameHUDProps {
  state: GameState;
  nearestTarget: InteractiveTargetInfo | null;
  activePanel: ActivePanelId;
  muted: boolean;
  inVehicle: boolean;
  vehicleTransitioning?: 'entering' | 'exiting' | null;
  convoyActive: boolean;
  onOpenPanel: (panel: ActivePanelId, commsTab?: 'messages' | 'social') => void;
  onToggleMute: () => void;
  onQuickSave: () => void;
  onToggleWorldZone: () => void;
  onToggleVehicle: () => void;
  onToggleConvoy: () => void;
  onTeleportLandmark: (zoneId: string) => void;
  onInteractTarget: (target: InteractiveTargetInfo) => void;
  onCallPolice: () => void;
  onPoliceOrder: (order: 'cordon' | 'dialogue' | 'lathi_charge') => void;
  onFocusProtest: (location: ProtestLocationId) => void;
  onTriggerControversialOrder: () => void;
  onTriggerFight: () => void;
  onSubmitResignation: () => void;
  toastMessage: string | null;
}

const PROTEST_LOC_NAMES: Record<ProtestLocationId, string> = {
  vidhan_bhavan: 'Vidhan Bhavan',
  mantralaya: 'Mantralaya',
  bmc: 'BMC HQ',
  party_hq: 'Party HQ',
};

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  nearestTarget,
  activePanel,
  muted,
  inVehicle,
  vehicleTransitioning,
  convoyActive,
  onOpenPanel,
  onToggleMute,
  onQuickSave,
  onToggleWorldZone,
  onToggleVehicle,
  onToggleConvoy,
  onTeleportLandmark,
  onInteractTarget,
  onCallPolice,
  onPoliceOrder,
  onFocusProtest,
  onTriggerControversialOrder,
  onTriggerFight,
  onSubmitResignation,
  toastMessage,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [teleportOpen, setTeleportOpen] = useState(false);

  const playerParty = state.parties[state.playerPartyId];
  const cmName = state.stateGovernment.formed
    ? state.politicians[state.stateGovernment.chiefMinisterId || '']?.fullName
    : null;

  const electionLabel =
    state.activeElectionType === 'vidhan_sabha'
      ? 'Vidhan Sabha (288)'
      : state.activeElectionType === 'lok_sabha'
      ? 'Lok Sabha (48)'
      : `BMC (${state.constituencies.bmc.length} Wards)`;

  const pendingEventsCount =
    state.partyEvents.filter((e) => !e.resolved).length +
    state.stateGovernment.activeAssemblyEvents.filter((e) => !e.resolved).length;

  const activeProtest = state.protest?.active ? state.protest : null;
  const nextPollMod = state.nextElectionSwingPenalty ?? 0;
  const unreadMessages = (state.candidateMessages || []).filter((m) => m.status === 'unread');
  const latestUnreadMsg = unreadMessages[0] || null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
      {/* TOP PERIMETER CLUSTER */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2.5 items-start">
          {/* Top-Left Party Status Strip (solid/rgba surface, zero backdrop-blur) */}
          <div className="pointer-events-auto bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-4 shadow-lg">
            <div className="flex items-center gap-2.5">
              <PartySymbolIcon symbolId={playerParty.symbolId} color={playerParty.primaryColor} size={32} />
              <div>
                <div className="text-sm font-bold text-white leading-tight whitespace-nowrap">
                  {playerParty.shortName} · Party President
                </div>
                <div className="text-[11px] text-slate-400 whitespace-nowrap">
                  {state.worldZone === 'party_hq_interior' ? 'Inside Party HQ' : 'Mumbai Civic District'} · {electionLabel}
                </div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-4 pl-3 border-l border-slate-800 text-xs tabular-nums">
              <div>
                <span className="text-slate-400">Funds </span>
                <span className="font-semibold text-emerald-400">₹{playerParty.treasuryCr} Cr</span>
              </div>
              <div>
                <span className="text-slate-400">Trust </span>
                <span className="font-semibold text-amber-400">{playerParty.publicTrust}%</span>
              </div>
              {nextPollMod !== 0 && (
                <div>
                  <span className="text-slate-400">Next Poll </span>
                  <span className={`font-bold ${nextPollMod < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {nextPollMod > 0 ? `+${nextPollMod}` : nextPollMod} pts
                  </span>
                </div>
              )}
              <div>
                <span className="text-slate-400">Day </span>
                <span className="font-semibold text-white">
                  {state.day} ({state.cycleYear})
                </span>
              </div>
              {cmName && (
                <div>
                  <span className="text-slate-400">CM </span>
                  <span className="font-semibold text-sky-300">{cmName}</span>
                </div>
              )}
            </div>
          </div>

          {/* LIVE PROTEST & POLICE COMMAND BAR (Compact top-left card leaving 3D fight unobstructed) */}
          {activeProtest && !activePanel && (
            <div className="pointer-events-auto w-[min(25rem,92vw)] bg-slate-950/94 border border-rose-500/70 rounded-xl p-3.5 shadow-2xl space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-rose-300">
                      Protest Outside {PROTEST_LOC_NAMES[activeProtest.location]}
                    </div>
                    <div className="text-xs font-bold text-white leading-snug">{activeProtest.title}</div>
                    <p className="text-[11px] text-slate-300 leading-snug mt-0.5 line-clamp-2">{activeProtest.reason}</p>
                  </div>
                </div>
                <button
                  onClick={() => onFocusProtest(activeProtest.location)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-amber-300 flex items-center gap-1 shrink-0 cursor-pointer"
                  title="Move outside to witness and command police on site"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Go Outside
                </button>
              </div>

              {activeProtest.againstPlayer ? (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-rose-950/90 border border-rose-500/60 text-[11px] text-rose-100 space-y-1.5">
                    <div className="font-bold text-rose-300 uppercase tracking-wide">
                      Criminal Offense Outrage — Citizens Demand Your Resignation!
                    </div>
                    <p className="text-slate-200 leading-snug">
                      Citizens are protesting against you outside {PROTEST_LOC_NAMES[activeProtest.location]}. Public pressure is forcing you to step down!
                    </p>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${state.criminalCase?.pressureLevel ?? 75}%` }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={onSubmitResignation}
                    className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow"
                  >
                    <Gavel className="w-4 h-4" />
                    Submit Resignation Now
                  </button>
                </div>
              ) : !activeProtest.policeCalled ? (
                <button
                  onClick={onCallPolice}
                  className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Call Mumbai Police Squad (10 Officers with Lathis)
                </button>
              ) : activeProtest.currentOrder === 'lathi_charge' ? (
                <div className="p-2 rounded-lg bg-rose-950/80 border border-rose-500/50 text-[11px] text-rose-100 font-medium flex items-center gap-2">
                  <Gavel className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    Police Lathi Charge in progress — Officers swinging sticks &amp; scattering crowd (-11% Trust, -7.5 Next-Election Swing).
                  </span>
                </div>
              ) : activeProtest.currentOrder === 'dialogue' ? (
                <div className="p-2 rounded-lg bg-emerald-950/80 border border-emerald-500/50 text-[11px] text-emerald-100 font-medium flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Peaceful talks accepted — Protesters dispersing calmly (+4% Trust, +2.5 Next-Election Swing).</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-sky-300">
                    Police Squad Deployed — Issue Your Command:
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      onClick={() => onPoliceOrder('cordon')}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-100 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-sky-400" />
                        Hold Barricade Line (No Force)
                      </span>
                      <span className="text-[10px] text-slate-400">-0.8% Trust</span>
                    </button>
                    <button
                      onClick={() => onPoliceOrder('dialogue')}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/50 text-xs text-emerald-100 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                        Peaceful Talks &amp; Relief (₹4 Cr)
                      </span>
                      <span className="text-[10px] text-emerald-300 font-semibold">+2.5 Next Poll</span>
                    </button>
                    <button
                      onClick={() => onPoliceOrder('lathi_charge')}
                      className="w-full text-left px-2.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 border border-rose-400/60 text-xs text-white flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-bold flex items-center gap-1.5">
                        <Gavel className="w-3.5 h-3.5 text-amber-200" />
                        Order Lathi Charge (Beat with Sticks)
                      </span>
                      <span className="text-[10px] text-amber-200 font-bold">-7.5 Next Poll!</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* UNREAD CANDIDATE GRIEVANCE ALERT (Direct message requiring solution) */}
          {latestUnreadMsg && !activePanel && (
            <div className="pointer-events-auto w-[min(25rem,92vw)] bg-slate-950/94 border border-amber-500/70 rounded-xl p-3 shadow-2xl flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-300">
                    Candidate Message ({unreadMessages.length} Urgent)
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {latestUnreadMsg.senderName}: {latestUnreadMsg.subject}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    Reply with a solution or they may resign &amp; join another party!
                  </div>
                </div>
              </div>
              <button
                onClick={() => onOpenPanel('comms', 'messages')}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
              >
                Reply
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2 relative">
          <div className="relative">
            <button
              onClick={() => setTeleportOpen((v) => !v)}
              className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              Locations
            </button>
            {teleportOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-slate-950 border border-slate-800 rounded-xl p-2 shadow-2xl space-y-1 z-30">
                <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">Mumbai Civic Landmarks</div>
                {[
                  { id: 'zone_party_hq', label: `${playerParty.shortName} Party HQ` },
                  { id: 'zone_vidhan', label: 'Vidhan Bhavan (Assembly)' },
                  { id: 'zone_mantralaya', label: 'Mantralaya Secretariat' },
                  { id: 'zone_bmc', label: 'BMC Headquarters' },
                  { id: 'zone_maidan', label: 'Azad Maidan Rally Ground' },
                ].map((loc) => (
                  <button
                    key={loc.id}
                    onClick={() => {
                      onTeleportLandmark(loc.id);
                      setTeleportOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onQuickSave}
            className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Quick Save"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            Save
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
            className="px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            Menu
          </button>
        </div>
      </div>

      {/* Toast Notification (if active) */}
      {toastMessage && (
        <div className="mx-auto bg-slate-950/95 border border-amber-500/50 text-amber-100 px-4 py-2 rounded-lg text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* BOTTOM COLLAPSIBLE CONTROL DOCK & PROXIMITY INTERACTION PROMPT */}
      <div className="flex flex-col items-center gap-2.5">
        {nearestTarget && !activePanel && (
          <button
            onClick={() => onInteractTarget(nearestTarget)}
            className="pointer-events-auto bg-slate-950/95 hover:bg-slate-900 border border-amber-500/70 rounded-xl px-5 py-2.5 flex items-center gap-3 shadow-xl cursor-pointer transition-transform active:scale-95"
          >
            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-xs">E</span>
            <div className="text-left">
              <div className="text-sm font-bold text-white leading-tight">{nearestTarget.label}</div>
              <div className="text-xs text-slate-300">{nearestTarget.subtitle}</div>
            </div>
          </button>
        )}

        {inVehicle && !activePanel && (
          <div className="pointer-events-none bg-slate-950/90 border border-sky-500/50 rounded-lg px-4 py-1.5 text-xs text-sky-100 shadow-lg flex items-center gap-3">
            <span className="font-semibold text-sky-300">VIP SUV Driving Mode (4 Police Guards inside)</span>
            <span className="text-slate-300">W/S Drive · A/D Steer · Shift Boost · F Exit Car</span>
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
          <div className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-xl p-1.5 flex flex-wrap items-center justify-center gap-1 shadow-2xl max-w-[96vw]">
            <button
              onClick={onToggleWorldZone}
              className="px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              {state.worldZone === 'mumbai_city' ? 'Enter Party HQ' : 'Exit to Mumbai'}
            </button>

            <button
              onClick={onToggleVehicle}
              disabled={Boolean(vehicleTransitioning)}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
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
                : 'Enter & Drive SUV (F)'}
            </button>

            <button
              onClick={onToggleConvoy}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                convoyActive ? 'bg-slate-800 text-amber-300 border border-amber-500/40' : 'text-slate-400 hover:bg-slate-800'
              }`}
              title="Toggle 12-Vehicle Mumbai Police Escort Convoy (6 Ahead + 6 Behind)"
            >
              <Shield className={`w-3.5 h-3.5 ${convoyActive ? 'text-amber-400' : 'text-slate-500'}`} />
              {state.stateGovernment.formed
                ? convoyActive
                  ? 'CM Convoy: 12 Cars'
                  : 'CM Convoy: Off'
                : convoyActive
                ? 'Police Convoy: 12'
                : 'Police Convoy: Off'}
            </button>

            <button
              onClick={onTriggerControversialOrder}
              className="px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/60 border border-rose-800/40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Pass an unpopular tough order (+₹18 Cr funds, drops trust & sparks protests outside!)"
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              Tough Policy
            </button>

            {!inVehicle && state.worldZone === 'mumbai_city' && (
              <button
                onClick={onTriggerFight}
                className="px-3 py-2 rounded-lg text-xs font-medium text-amber-300 hover:bg-amber-950/60 border border-amber-700/40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Throw street punch on foot (Q). Hitting a citizen sparks a Criminal Case, Protest & Forced Resignation!"
              >
                <Gavel className="w-3.5 h-3.5 text-amber-400" />
                Fight (Q)
              </button>
            )}

            <button
              onClick={() => onOpenPanel('party')}
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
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
    </div>
  );
};
