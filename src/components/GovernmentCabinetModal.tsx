import React, { useMemo, useState } from 'react';
import { AlertTriangle, Briefcase, CheckCircle2, Crown, Gavel, Landmark, ShieldCheck, X } from 'lucide-react';
import {
  assignMinistryPortfolio,
  electBMCMayor,
  enactControversialExecutiveOrder,
  formStateGovernment,
  getElectedPoliticiansForParty,
  getLatestElectionSeatTally,
  getMajorityMark,
  investMunicipalProject,
  resolveAssemblyEvent,
} from '../engine/simulation';
import { soundEngine } from '../engine/audio';
import { BMC_CIVIC_ISSUES } from '../data/maharashtraData';
import { CivicIssue, GameState, ProtestLocationId } from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

interface GovernmentCabinetModalProps {
  state: GameState;
  initialMode?: 'state' | 'bmc';
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onFocusProtest?: (location: ProtestLocationId) => void;
  onClose: () => void;
}

export const GovernmentCabinetModal: React.FC<GovernmentCabinetModalProps> = ({
  state,
  initialMode,
  onUpdateState,
  onFocusProtest,
  onClose,
}) => {
  const [mode, setMode] = useState<'state' | 'bmc'>(
    initialMode || (state.activeElectionType === 'bmc' ? 'bmc' : 'state')
  );

  // State Government Selection
  const vsTally = useMemo(() => getLatestElectionSeatTally(state, 'vidhan_sabha'), [state]);
  const vsTotal = state.constituencies.vidhan_sabha.length;
  const vsMajority = getMajorityMark(vsTotal);

  const [coalitionIds, setCoalitionIds] = useState<string[]>(() => {
    if (state.stateGovernment.rulingCoalitionPartyIds.length > 0) {
      return state.stateGovernment.rulingCoalitionPartyIds;
    }
    const base = new Set<string>([state.playerPartyId]);
    state.alliances
      .filter((a) => a.active && a.electionType === 'vidhan_sabha' && a.partnerPartyIds.includes(state.playerPartyId))
      .forEach((a) => a.partnerPartyIds.forEach((p) => base.add(p)));
    return Array.from(base);
  });
  const [outsideIds, setOutsideIds] = useState<string[]>(state.stateGovernment.outsideSupportPartyIds);
  const [selectedCmId, setSelectedCmId] = useState<string>(state.stateGovernment.chiefMinisterId || '');
  const [selectedDyCmIds, setSelectedDyCmIds] = useState<string[]>(state.stateGovernment.deputyCmIds);

  // BMC Government Selection
  const bmcTally = useMemo(() => getLatestElectionSeatTally(state, 'bmc'), [state]);
  const bmcTotal = state.constituencies.bmc.length;
  const bmcMajority = getMajorityMark(bmcTotal);

  const [bmcCoalitionIds, setBmcCoalitionIds] = useState<string[]>(() => {
    if (state.municipalGovernment.rulingPartyIds.length > 0) {
      return state.municipalGovernment.rulingPartyIds;
    }
    return [state.playerPartyId];
  });
  const [selectedMayorId, setSelectedMayorId] = useState<string>(state.municipalGovernment.mayorId || '');
  const [selectedDyMayorId, setSelectedDyMayorId] = useState<string>(state.municipalGovernment.deputyMayorId || '');

  const eligibleMlas = useMemo(() => {
    return coalitionIds.flatMap((pid) => getElectedPoliticiansForParty(state, 'vidhan_sabha', pid));
  }, [state, coalitionIds]);

  const eligibleCorporators = useMemo(() => {
    return bmcCoalitionIds.flatMap((pid) => getElectedPoliticiansForParty(state, 'bmc', pid));
  }, [state, bmcCoalitionIds]);

  const vsCoalitionSeats = useMemo(() => {
    const all = new Set([...coalitionIds, ...outsideIds]);
    let sum = 0;
    all.forEach((pid) => (sum += vsTally[pid] || 0));
    return sum;
  }, [coalitionIds, outsideIds, vsTally]);

  const bmcCoalitionSeats = useMemo(() => {
    let sum = 0;
    bmcCoalitionIds.forEach((pid) => (sum += bmcTally[pid] || 0));
    return sum;
  }, [bmcCoalitionIds, bmcTally]);

  const handleToggleCoalition = (pid: string) => {
    setCoalitionIds((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]));
  };

  const handleToggleOutside = (pid: string) => {
    setOutsideIds((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]));
  };

  const handleFloorTest = () => {
    const cmId = selectedCmId || eligibleMlas[0]?.id;
    if (!cmId) return;
    soundEngine.playGavel();
    onUpdateState((prev) => {
      const { nextState, passedFloorTest } = formStateGovernment(prev, {
        rulingCoalitionPartyIds: coalitionIds,
        outsideSupportPartyIds: outsideIds,
        chiefMinisterId: cmId,
        deputyCmIds: selectedDyCmIds,
      });
      if (passedFloorTest) soundEngine.playVictoryFanfare();
      return nextState;
    }, vsCoalitionSeats >= vsMajority ? 'Floor Test Passed! Maharashtra Government formed.' : 'Floor Test short of majority — add coalition partners or outside support.');
  };

  const handleAssignMinistry = (ministryId: string, polId: string) => {
    soundEngine.playStamp();
    onUpdateState((prev) => assignMinistryPortfolio(prev, ministryId, polId), 'Cabinet portfolio updated.');
  };

  const handleResolveAssemblyEvt = (evtId: string, idx: number) => {
    soundEngine.playGavel();
    onUpdateState((prev) => resolveAssemblyEvent(prev, evtId, idx), 'Assembly floor decision recorded.');
  };

  const handleControversialOrder = (
    location: ProtestLocationId,
    title: string,
    gainCr: number,
    reason: string
  ) => {
    soundEngine.playGavel();
    onUpdateState(
      (prev) => enactControversialExecutiveOrder(prev, location, title, gainCr, reason),
      `Unpopular order passed! Protesters are gathering outside — step outside to command Mumbai Police.`
    );
    onClose();
    onFocusProtest?.(location);
  };

  const handleBMCMayorVote = () => {
    const mayorId = selectedMayorId || eligibleCorporators[0]?.id;
    const dyId = selectedDyMayorId || eligibleCorporators[1]?.id || mayorId;
    if (!mayorId) return;
    soundEngine.playGavel();
    onUpdateState((prev) => {
      const { nextState } = electBMCMayor(prev, {
        rulingPartyIds: bmcCoalitionIds,
        mayorId,
        deputyMayorId: dyId,
      });
      return nextState;
    }, bmcCoalitionSeats >= bmcMajority ? 'BMC Mayor elected in Corporator House Vote!' : 'Mayoral vote failed — need more corporator support.');
  };

  const handleMunicipalProject = (issue: CivicIssue) => {
    soundEngine.playClick();
    onUpdateState((prev) => investMunicipalProject(prev, issue, 1500), `Allocated ₹1,500 Cr to Mumbai ${issue}.`);
  };

  const hasVsResults = Object.values(vsTally).some((v) => v > 0);
  const hasBmcResults = Object.values(bmcTally).some((v) => v > 0);

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-7xl h-[94dvh] sm:h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            {mode === 'state' ? <Crown className="w-6 h-6 text-amber-400" /> : <Landmark className="w-6 h-6 text-pink-400" />}
            <div>
              <h2 className="text-lg font-bold text-white">
                {mode === 'state'
                  ? 'Vidhan Bhavan — CM Selection, Floor Test & Cabinet Ministries'
                  : 'BMC Municipal Council — Corporator Mayor Vote & Standing Committee'}
              </h2>
              <p className="text-xs text-slate-400">
                {mode === 'state'
                  ? 'Party President may appoint any eligible elected MLA as Chief Minister and allocate 22 Maharashtra portfolios.'
                  : 'Mayor is elected by corporator majority vote; executive civic powers remain distinct under the Municipal Commissioner.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 bg-slate-900 rounded-lg border border-slate-800">
              <button
                onClick={() => setMode('state')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  mode === 'state' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                Maharashtra Govt (288)
              </button>
              <button
                onClick={() => setMode('bmc')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  mode === 'bmc' ? 'bg-pink-500 text-white' : 'text-slate-300'
                }`}
              >
                BMC Mayor & Civic ({bmcTotal})
              </button>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Tough / Controversial Executive Orders — Available Anytime */}
          <div className="p-4 rounded-xl bg-rose-950/25 border border-rose-800/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Controversial Executive Orders &amp; Unpopular Measures
              </h3>
              <span className="text-[11px] text-amber-300">
                Warning: Passing these raises funds but triggers 3D street protests outside!
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                onClick={() =>
                  handleControversialOrder(
                    'vidhan_bhavan',
                    'State Fuel & Toll Surcharge Hike',
                    18,
                    'Commuters & farmer groups protest steep transport surcharge outside Vidhan Bhavan.'
                  )
                }
                className="text-left p-3 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-rose-500/60 space-y-1 cursor-pointer"
              >
                <div className="text-xs font-bold text-white">State Fuel &amp; Toll Surcharge Hike</div>
                <div className="text-[11px] text-emerald-400">+₹18 Cr Funds · -4.5% Trust · Protest at Vidhan Bhavan</div>
              </button>
              <button
                onClick={() =>
                  handleControversialOrder(
                    'mantralaya',
                    'Fast-Track Coastal Land Acquisition',
                    22,
                    'Local residents rally outside Mantralaya demanding resettlement guarantees.'
                  )
                }
                className="text-left p-3 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-rose-500/60 space-y-1 cursor-pointer"
              >
                <div className="text-xs font-bold text-white">Fast-Track Coastal Land Acquisition</div>
                <div className="text-[11px] text-emerald-400">+₹22 Cr Funds · -4.5% Trust · Protest at Mantralaya</div>
              </button>
              <button
                onClick={() =>
                  handleControversialOrder(
                    'bmc',
                    'Mumbai Commercial Property Tax & Water Tariff Hike',
                    15,
                    'Shopkeepers and housing societies march outside BMC HQ.'
                  )
                }
                className="text-left p-3 rounded-lg bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-rose-500/60 space-y-1 cursor-pointer"
              >
                <div className="text-xs font-bold text-white">BMC Property &amp; Water Tariff Hike</div>
                <div className="text-[11px] text-emerald-400">+₹15 Cr Funds · -4.5% Trust · Protest at BMC HQ</div>
              </button>
            </div>
          </div>

          {mode === 'state' ? (
            !hasVsResults ? (
              <div className="p-8 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
                <h3 className="text-base font-bold text-white">Vidhan Sabha Election Pending</h3>
                <p className="text-xs text-slate-400">
                  Complete the 288-seat Maharashtra Vidhan Sabha live counting first to unlock Governor invitation, Floor Test, CM appointment, and Cabinet allocation.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Governor Invitation & Coalition Builder */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">1. Coalition & Support Letters</h3>
                      <span
                        className={`text-xs font-mono-tabular font-bold ${
                          vsCoalitionSeats >= vsMajority ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {vsCoalitionSeats} / {vsMajority} needed
                      </span>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {Object.values(state.parties)
                        .filter((p) => (vsTally[p.id] || 0) > 0)
                        .sort((a, b) => (vsTally[b.id] || 0) - (vsTally[a.id] || 0))
                        .map((p) => {
                          const seats = vsTally[p.id] || 0;
                          const inCoalition = coalitionIds.includes(p.id);
                          const inOutside = outsideIds.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <PartySymbolIcon symbolId={p.symbolId} color={p.primaryColor} size={22} />
                                <span className="font-semibold text-white">{p.shortName}</span>
                                <span className="font-mono-tabular text-amber-400 font-bold">{seats} MLAs</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleToggleCoalition(p.id)}
                                  className={`px-2 py-1 rounded cursor-pointer ${
                                    inCoalition ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                                  }`}
                                >
                                  Cabinet Ally
                                </button>
                                {!inCoalition && (
                                  <button
                                    onClick={() => handleToggleOutside(p.id)}
                                    className={`px-2 py-1 rounded cursor-pointer ${
                                      inOutside ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                                    }`}
                                  >
                                    Outside Support
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <button
                      onClick={handleFloorTest}
                      className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Gavel className="w-4 h-4" />
                      Face Governor & Vidhan Bhavan Floor Test ({vsCoalitionSeats}/{vsTotal})
                    </button>

                    {state.stateGovernment.formed && (
                      <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          Government Active · Floor Test Won {state.stateGovernment.floorTestVotesFor}–
                          {state.stateGovernment.floorTestVotesAgainst} · Stability {state.stateGovernment.stability}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* CM Selection Inspector */}
                  <div className="lg:col-span-7 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-white">2. Select Chief Minister & Deputy CMs</h3>
                        <p className="text-xs text-slate-400">
                          Inspect eligible elected MLAs (you remain Party President while appointing any eligible leader as CM).
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                      {eligibleMlas.slice(0, 18).map((mla) => {
                        const isCm = (selectedCmId || eligibleMlas[0]?.id) === mla.id;
                        const isDy = selectedDyCmIds.includes(mla.id);
                        const p = state.parties[mla.partyId];
                        return (
                          <div
                            key={mla.id}
                            className={`p-3 rounded-lg border space-y-2 ${
                              isCm ? 'bg-amber-500/10 border-amber-500' : 'bg-slate-950 border-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <PoliticianPortrait politician={mla} partyColor={p?.primaryColor} size={40} />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-white truncate">{mla.fullName}</div>
                                <div className="text-[11px] text-slate-400">
                                  {p?.shortName} · {mla.district}
                                </div>
                              </div>
                            </div>
                            <div className="text-[11px] text-slate-300 tabular-nums">
                              Exp {mla.experience} · Pop {mla.popularity} · Lead {mla.leadership} · Loy {mla.loyalty} · Cab {mla.cabinetExperience}
                            </div>
                            <div className="flex gap-2 text-[11px]">
                              <button
                                onClick={() => setSelectedCmId(mla.id)}
                                className={`flex-1 py-1 rounded font-semibold cursor-pointer ${
                                  isCm ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                                }`}
                              >
                                {isCm ? 'CM Nominee' : 'Pick as CM'}
                              </button>
                              <button
                                onClick={() =>
                                  setSelectedDyCmIds((prev) =>
                                    prev.includes(mla.id) ? prev.filter((x) => x !== mla.id) : [...prev, mla.id]
                                  )
                                }
                                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                  isDy ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                DyCM
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Full 22-Portfolio Cabinet & Assembly Governance */}
                {state.stateGovernment.formed && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-8 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-amber-400" />
                          3. Maharashtra Council of Ministers (Cabinet & MoS Reshuffle)
                        </h3>
                        <span className="text-xs font-mono-tabular text-emerald-400">
                          Gov Satisfaction {state.stateGovernment.publicSatisfaction}% · Budget ₹
                          {state.stateGovernment.stateBudgetCr.toLocaleString()} Cr
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
                        {state.stateGovernment.ministries.map((min) => (
                          <div
                            key={min.id}
                            className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{min.name}</div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                {min.rank} · Perf {min.ministerPerformance}% · ₹{min.budgetAllocatedCr.toLocaleString()} Cr
                              </div>
                            </div>
                            <select
                              value={min.ministerId || ''}
                              onChange={(e) => handleAssignMinistry(min.id, e.target.value)}
                              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] max-w-[165px]"
                            >
                              <option value="">Unassigned</option>
                              {eligibleMlas.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.fullName} ({state.parties[m.partyId]?.shortName})
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-4 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                      <h3 className="text-sm font-bold text-white">4. Assembly Floor Business</h3>
                      {state.stateGovernment.activeAssemblyEvents.map((evt) => (
                        <div key={evt.id} className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
                          <div className="text-xs font-bold text-amber-300">{evt.title}</div>
                          <p className="text-[11px] text-slate-300">{evt.description}</p>
                          {evt.resolved ? (
                            <div className="text-xs text-emerald-400 font-semibold">Resolved in Assembly Session</div>
                          ) : (
                            <div className="space-y-1.5">
                              {evt.options.map((opt, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => handleResolveAssemblyEvt(evt.id, idx)}
                                  className="w-full text-left p-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-100 cursor-pointer"
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : !hasBmcResults ? (
            <div className="p-8 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
              <h3 className="text-base font-bold text-white">BMC Municipal Election Pending</h3>
              <p className="text-xs text-slate-400">
                Run live counting for the {bmcTotal}-ward BMC Municipal Election first to convene the corporator mayoral election and Standing Committee allocation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Mayoral Support & Corporator Vote */}
              <div className="lg:col-span-5 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">BMC Corporator House Vote</h3>
                  <span
                    className={`text-xs font-mono-tabular font-bold ${
                      bmcCoalitionSeats >= bmcMajority ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {bmcCoalitionSeats} / {bmcMajority} corporators
                  </span>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {Object.values(state.parties)
                    .filter((p) => (bmcTally[p.id] || 0) > 0)
                    .sort((a, b) => (bmcTally[b.id] || 0) - (bmcTally[a.id] || 0))
                    .map((p) => {
                      const inBlock = bmcCoalitionIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <PartySymbolIcon symbolId={p.symbolId} color={p.primaryColor} size={22} />
                            <span className="font-semibold text-white">{p.shortName}</span>
                            <span className="font-mono-tabular text-pink-400 font-bold">{bmcTally[p.id]} wards</span>
                          </div>
                          <button
                            onClick={() =>
                              setBmcCoalitionIds((prev) =>
                                prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                            className={`px-2.5 py-1 rounded cursor-pointer ${
                              inBlock ? 'bg-pink-600 text-white' : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {inBlock ? 'Supporting' : 'Add Support'}
                          </button>
                        </div>
                      );
                    })}
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <label className="block text-xs text-slate-300">Select Mayoral Candidate (Elected Corporator)</label>
                  <select
                    value={selectedMayorId || eligibleCorporators[0]?.id || ''}
                    onChange={(e) => setSelectedMayorId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {eligibleCorporators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({state.parties[c.partyId]?.shortName})
                      </option>
                    ))}
                  </select>

                  <label className="block text-xs text-slate-300">Select Deputy Mayor Candidate</label>
                  <select
                    value={selectedDyMayorId || eligibleCorporators[1]?.id || ''}
                    onChange={(e) => setSelectedDyMayorId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {eligibleCorporators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({state.parties[c.partyId]?.shortName})
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={handleBMCMayorVote}
                    className="w-full py-2.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs cursor-pointer mt-2"
                  >
                    Conduct Corporator Mayoral Vote ({bmcCoalitionSeats}/{bmcTotal})
                  </button>
                </div>
              </div>

              {/* Right: Mayor vs Commissioner Roles, Standing Committee & Municipal Budget */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[11px] font-semibold text-pink-400">Political & Ceremonial Head</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      Mayor:{' '}
                      {state.municipalGovernment.formed
                        ? state.politicians[state.municipalGovernment.mayorId || '']?.fullName
                        : 'Pending House Election'}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Presides over BMC General Body, sets civic priorities & represents Mumbai citizens.
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-[11px] font-semibold text-sky-400">Executive Administration (Distinct)</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {state.municipalGovernment.municipalCommissionerName}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Executes tenders, municipal engineering, and statutory civic administration.
                    </div>
                  </div>
                </div>

                {state.municipalGovernment.standingCommittee.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      BMC Standing Committee Proportional Allocation (16 Members)
                    </h4>
                    <div className="flex flex-wrap gap-3 text-xs tabular-nums">
                      {state.municipalGovernment.standingCommittee.map((sc) => (
                        <div key={sc.partyId} className="px-3 py-1.5 rounded bg-slate-950 border border-slate-800">
                          <span className="font-bold text-white">{state.parties[sc.partyId]?.shortName}:</span>{' '}
                          <span className="text-pink-400 font-semibold">{sc.seats} seats</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-white">Mumbai Ward Infrastructure Projects</span>
                    <span className="font-mono-tabular text-emerald-400">
                      BMC Budget: ₹{state.municipalGovernment.municipalBudgetCr.toLocaleString()} Cr
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {BMC_CIVIC_ISSUES.map((issue) => (
                      <div
                        key={issue}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{issue}</div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            Civic Index: {state.municipalGovernment.civicScores[issue] || 55}/100
                          </div>
                        </div>
                        <button
                          onClick={() => handleMunicipalProject(issue)}
                          className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-pink-600 text-xs font-semibold text-white cursor-pointer"
                        >
                          Fund ₹1,500 Cr
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
