import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  DoorClosed,
  Lock,
  Monitor,
  Shield,
  ShieldAlert,
  Siren,
  Users,
  X,
} from 'lucide-react';
import {
  getDissatisfactionThresholdTier,
  getDissatisfiedRepresentatives,
  seedDissatisfiedMembers,
} from '../engine/politicalCrisis';
import {
  adjustSecurityPerimeter,
  createDefaultSecurityTelemetry,
  EXTENDED_PROTEST_LOCATION_LABELS,
  getCrowdPressureStageLabel,
  performResidenceOrHqSecurityAction,
  setPoliceResponseLevel,
  spawnDynamicProtest,
} from '../engine/securitySimulation';
import { soundEngine } from '../engine/audio';
import {
  GameState,
  GraphicsQuality,
  PerimeterSizeM,
  PoliceResponseLevel,
  WorldMapSnapshot,
} from '../types/game';
import { TacticalMinimap } from './TacticalMinimap';

interface SecurityPoliticalDashboardModalProps {
  state: GameState;
  snapshot: WorldMapSnapshot;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onOpenEmergencyMeeting: () => void;
  onOpenCorruptionConsole: () => void;
  onClose: () => void;
}

const PERIMETER_SIZES: PerimeterSizeM[] = [100, 80, 60, 40, 20, 10];

export const SecurityPoliticalDashboardModal: React.FC<SecurityPoliticalDashboardModalProps> = ({
  state,
  snapshot,
  onUpdateState,
  onOpenEmergencyMeeting,
  onOpenCorruptionConsole,
  onClose,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const sec = state.security || createDefaultSecurityTelemetry();
  const protest = state.protest?.active ? state.protest : null;
  const party = state.parties[state.playerPartyId];

  const dissatisfiedList = useMemo(() => getDissatisfiedRepresentatives(state), [state]);
  const disTier = useMemo(
    () => getDissatisfactionThresholdTier(dissatisfiedList.length),
    [dissatisfiedList.length]
  );

  const avgPartyLoyalty = useMemo(() => {
    const members = Object.values(state.politicians).filter(
      (p) => p.partyId === state.playerPartyId && p.status === 'active'
    );
    if (members.length === 0) return 0;
    return Math.round(members.reduce((sum, m) => sum + m.loyalty, 0) / members.length);
  }, [state.politicians, state.playerPartyId]);

  const activeCorruptionCount = (state.corruptionCases || []).filter(
    (c) => c.status !== 'dismissed' && c.status !== 'arrested'
  ).length;

  const pressureBarColor =
    sec.crowdPressure >= 65
      ? 'bg-emerald-500'
      : sec.crowdPressure >= 30
      ? 'bg-amber-500'
      : 'bg-rose-600';

  const handleSetResponse = (level: PoliceResponseLevel) => {
    soundEngine.playWhistle();
    onUpdateState((prev) => {
      const res = setPoliceResponseLevel(prev, level);
      setNotice(res.summary);
      return res.nextState;
    });
  };

  const handlePerimeterChange = (size: PerimeterSizeM) => {
    soundEngine.playClick();
    onUpdateState(
      (prev) => adjustSecurityPerimeter(prev, size),
      `Security Protective Square adjusted to ${size} metres.`
    );
    setNotice(`Protective Square adjusted to ${size}m around VIP convoy/venue.`);
  };

  const handleResidenceAction = (
    act:
      | 'toggle_residence_gates'
      | 'toggle_hq_gates'
      | 'toggle_cctv'
      | 'toggle_safe_room'
      | 'reinforce_guards'
      | 'emergency_evacuate'
  ) => {
    soundEngine.playClick();
    onUpdateState((prev) => {
      const res = performResidenceOrHqSecurityAction(prev, act);
      setNotice(res.summary);
      return res.nextState;
    });
  };

  const handleGraphicsQuality = (quality: GraphicsQuality) => {
    soundEngine.playClick();
    onUpdateState(
      (prev) => ({ ...prev, graphicsQuality: quality }),
      `3D Graphics preset switched to ${quality.toUpperCase()}.`
    );
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/92 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[92dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Security Operations, Crowd Pressure &amp; Political Dashboard
              </h2>
              <p className="text-xs text-slate-400 tabular-nums truncate">
                Crowd Pressure {sec.crowdPressure}/100 · Police Strength {sec.policeStrength}/100 · Protective Square{' '}
                {sec.securityPerimeterM}m · Public Trust {party?.publicTrust ?? 0}%
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
            aria-label="Close dashboard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {notice && (
          <div className="px-5 py-2 bg-slate-900 border-b border-slate-800 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* SECTION 1: PLAYER SECURITY & CROWD PRESSURE */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-400" />
                  Player &amp; Convoy Security Telemetry
                </h3>
                <span className="text-xs font-semibold text-amber-300">
                  {getCrowdPressureStageLabel(sec.crowdPressure)}
                </span>
              </div>

              {/* 100-Point Live Crowd Pressure Meter */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-slate-300">Live Crowd Pressure Meter (100 = Full Police Control)</span>
                  <span className="font-mono font-bold text-white">{sec.crowdPressure} / 100</span>
                </div>
                <div className="h-3 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${pressureBarColor}`}
                    style={{ width: `${Math.max(0, Math.min(100, sec.crowdPressure))}%` }}
                  />
                </div>
              </div>

              {/* Key Telemetry Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums pt-1">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-slate-400">Police Force Strength</div>
                  <div className="text-lg font-bold text-sky-400 mt-0.5">{sec.policeStrength} / 100</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-slate-400">VIP Vehicle Health</div>
                  <div className="text-lg font-bold text-amber-400 mt-0.5">{sec.vehicleHealth}%</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-slate-400">Leader Health</div>
                  <div className="text-lg font-bold text-emerald-400 mt-0.5">{sec.playerHealth}%</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-slate-400">Military Support</div>
                  <div className="text-lg font-bold text-white mt-0.5">
                    {sec.militaryActive ? `${sec.militarySoldiersDeployed} Active` : sec.militaryAuthorized ? 'Authorized' : 'Standby'}
                  </div>
                </div>
              </div>

              {/* Adjustable Protective Square */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200">
                    Protective Square Perimeter Dimension (Auto-adjusts under crowd pressure)
                  </span>
                  <span className="text-emerald-400 font-mono tabular-nums">{sec.securityPerimeterM} metres</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PERIMETER_SIZES.map((sz) => (
                    <button
                      key={sz}
                      onClick={() => handlePerimeterChange(sz)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer tabular-nums ${
                        sec.securityPerimeterM === sz
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {sz}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Consequences & Inquiries */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums pt-1 border-t border-slate-800">
                <span>HR Inquiries: <strong className="text-white">{sec.humanRightsInquiries}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Court Cases: <strong className="text-white">{sec.courtCasesCount}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Media Criticism: <strong className="text-amber-300">{sec.mediaCriticism}%</strong></span>
                <span aria-hidden="true">·</span>
                <span>Opposition Protests: <strong className="text-rose-300">{sec.oppositionProtestsCount}</strong></span>
              </div>
            </div>

            {/* Tactical Radar + 3D Graphics Quality */}
            <div className="lg:col-span-4 p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-4">
              <div className="flex flex-col items-center gap-2">
                <TacticalMinimap
                  snapshot={snapshot}
                  locationLabel={
                    protest ? EXTENDED_PROTEST_LOCATION_LABELS[protest.location] : 'Mumbai Tactical Map'
                  }
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Monitor className="w-3.5 h-3.5 text-amber-400" />
                    3D Graphics Quality
                  </span>
                  <span className="uppercase text-amber-300 font-mono">{state.graphicsQuality || 'high'}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => handleGraphicsQuality(q)}
                      className={`py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                        (state.graphicsQuality || 'high') === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: RESIDENCE & PARTY HQ SECURITY + ACTIVE PROTEST AI RESPONSE */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Residence & HQ Compound Security */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-400" />
                  Residence &amp; Party HQ Compound Security
                </h3>
                {sec.residenceBreached && (
                  <span className="text-xs font-bold text-rose-400">BREACH ALERT</span>
                )}
              </div>

              <div className="text-xs text-slate-400 tabular-nums flex flex-wrap gap-x-3 gap-y-1">
                <span>Residence Gate: <strong className="text-white">{sec.residenceGatesClosed ? 'Locked' : 'Open'}</strong></span>
                <span aria-hidden="true">·</span>
                <span>HQ Gate: <strong className="text-white">{sec.hqGatesClosed ? 'Locked' : 'Open'}</strong></span>
                <span aria-hidden="true">·</span>
                <span>CCTV Grid: <strong className="text-white">{sec.cctvActive ? 'Online' : 'Standby'}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Safe Room: <strong className="text-white">{sec.safeRoomActive ? 'Engaged' : 'Open'}</strong></span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleResidenceAction('toggle_residence_gates')}
                  className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                >
                  <DoorClosed className="w-3.5 h-3.5 text-amber-400" />
                  {sec.residenceGatesClosed ? 'Open Residence Gate' : 'Lock Residence Gate'}
                </button>
                <button
                  onClick={() => handleResidenceAction('toggle_hq_gates')}
                  className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                >
                  <DoorClosed className="w-3.5 h-3.5 text-sky-400" />
                  {sec.hqGatesClosed ? 'Open Party HQ Gate' : 'Lock Party HQ Gate'}
                </button>
                <button
                  onClick={() => handleResidenceAction('toggle_cctv')}
                  className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  {sec.cctvActive ? 'CCTV Monitoring ON' : 'Enable CCTV Grid'}
                </button>
                <button
                  onClick={() => handleResidenceAction('toggle_safe_room')}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                    sec.safeRoomActive
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  {sec.safeRoomActive ? 'Exit Safe Room' : 'Enter Safe Room'}
                </button>
                <button
                  onClick={() => handleResidenceAction('reinforce_guards')}
                  className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  Reinforce Stationed Guards
                </button>
                <button
                  onClick={() => handleResidenceAction('emergency_evacuate')}
                  className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Emergency Evacuate VIP
                </button>
              </div>
            </div>

            {/* Active Protest & 3-Level Police AI Response */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Siren className="w-4 h-4 text-rose-400" />
                  Protest AI &amp; 3-Level Police Response
                </h3>
                {protest && (
                  <span className="text-xs font-semibold text-rose-300 capitalize">
                    {protest.personality} · Aggression {protest.aggressionLevel}/100
                  </span>
                )}
              </div>

              {protest ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <strong className="text-white">{protest.title}</strong> ({EXTENDED_PROTEST_LOCATION_LABELS[protest.location]})
                    <div className="text-slate-400 mt-1 tabular-nums">
                      Protesters: {protest.crowdCount} · Armed Lathis: {protest.armedLathiCount} · Police Deployed:{' '}
                      {protest.policeOfficersDeployed} · Arrests: {sec.arrestedProtesters} · Casualties (Civ/Pol/Mil):{' '}
                      {sec.injuredCivilians}/{sec.injuredPolice}/{sec.injuredMilitary}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleSetResponse('low')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        protest.responseLevel === 'low'
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Low (Warnings)
                    </button>
                    <button
                      onClick={() => handleSetResponse('medium')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        protest.responseLevel === 'medium'
                          ? 'bg-amber-500 border-amber-300 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Medium (Shields)
                    </button>
                    <button
                      onClick={() => handleSetResponse('high')}
                      className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        protest.responseLevel === 'high'
                          ? 'bg-rose-600 border-rose-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      High (Lathi)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    Mumbai Civic Sectors are currently peaceful. You can drill a realistic security scenario to test Crowd Pressure, Police AI, or Convoy Exit-Vehicle formations.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        onUpdateState(
                          (prev) =>
                            spawnDynamicProtest(prev, {
                              location: 'residence',
                              title: 'Demonstrators Gather Outside CM Residence Gates',
                              reason: 'Crowds march toward Living Bungalow demanding utility tariff relief.',
                              crowdCount: 65,
                              personality: 'aggressive',
                            }),
                          'Security Drill: Protesters assembled outside CM Residence!'
                        )
                      }
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-amber-300 cursor-pointer"
                    >
                      Simulate Residence Protest
                    </button>
                    <button
                      onClick={() =>
                        onUpdateState(
                          (prev) =>
                            spawnDynamicProtest(prev, {
                              location: 'vidhan_bhavan',
                              title: '100-Crowd Convoy Blockade on Boulevard',
                              reason: 'Angry protestors surround VIP vehicle during transit.',
                              crowdCount: 100,
                              personality: 'aggressive',
                              surroundCar: true,
                            }),
                          'Security Drill: 100 protesters surrounding VIP convoy!'
                        )
                      }
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-rose-300 cursor-pointer"
                    >
                      Simulate 100-Crowd Car Blockade
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 3: POLITICAL CRISIS, DISSATISFIED MLAs & CORRUPTION CONSOLE */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-400" />
                Political Stability, Dissatisfied Lawmakers &amp; Integrity Status
              </h3>
              <span className="text-xs font-semibold text-amber-300">{disTier.label}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Avg Party Loyalty</div>
                <div className="text-lg font-bold text-white mt-0.5">{avgPartyLoyalty}%</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Dissatisfied MLAs/MPs</div>
                <div className={`text-lg font-bold mt-0.5 ${dissatisfiedList.length >= 20 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {dissatisfiedList.length} / 20
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Govt Majority</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">
                  {state.stateGovernment.formed
                    ? `${state.stateGovernment.floorTestVotesFor} Seats`
                    : state.phase === 'opposition'
                    ? 'Opposition'
                    : 'Not Formed'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Public Approval</div>
                <div className="text-lg font-bold text-sky-400 mt-0.5">{party?.publicTrust ?? 0}%</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400">Active Probes</div>
                <div className="text-lg font-bold text-rose-400 mt-0.5">{activeCorruptionCount} Dossiers</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={onOpenEmergencyMeeting}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Open Dissatisfied MLA/MP Emergency Meeting ({dissatisfiedList.length})
              </button>
              <button
                onClick={onOpenCorruptionConsole}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                Open MLA/MP Corruption &amp; Police Console ({activeCorruptionCount})
              </button>
              {dissatisfiedList.length < 20 && (
                <button
                  onClick={() =>
                    onUpdateState(
                      (prev) => seedDissatisfiedMembers(prev, 22),
                      'Internal Revolt Simulation: 22 MLAs/MPs now dissatisfied — Emergency Party Meeting unlocked!'
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 cursor-pointer"
                >
                  Simulate 22-MLA Revolt Crisis
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
