import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Crosshair,
  Megaphone,
  Radio,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  advanceElectionScheduleStage,
  ALL_MAHARASHTRA_REGIONS,
  assignPlayerTicket,
  autoAssignPlayerTickets,
  CAMPAIGN_ACTION_COSTS,
  computePoliticianPowerScore,
  deployStrongCounterCandidate,
  executeCampaignAction,
  generateCampaignReport,
  getAllianceAllocatedPartyForSeat,
  initializeLiveElection,
  searchAllPartyElectionCandidates,
} from '../engine/simulation';
import { soundEngine } from '../engine/audio';
import { CampaignActionType, ElectionType, GameState } from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

interface CandidateCampaignModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onStartCountingView: () => void;
  onClose: () => void;
}

export const CandidateCampaignModal: React.FC<CandidateCampaignModalProps> = ({
  state,
  onUpdateState,
  onStartCountingView,
  onClose,
}) => {
  const [electionType, setElectionType] = useState<ElectionType>(state.activeElectionType);
  const [subTab, setSubTab] = useState<'tickets' | 'intel' | 'campaign' | 'report'>('tickets');
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unassigned' | 'strong' | 'swing' | 'weak'>('all');
  const [search, setSearch] = useState('');
  const [intelQuery, setIntelQuery] = useState('');
  const [intelPartyFilter, setIntelPartyFilter] = useState<string>('ALL');
  const [selectedConstId, setSelectedConstId] = useState<string>(
    state.constituencies[state.activeElectionType][0]?.id || ''
  );
  const [campaignTarget, setCampaignTarget] = useState<string>('Mumbai');
  const [lastReaction, setLastReaction] = useState<string | null>(null);

  const playerParty = state.parties[state.playerPartyId];
  const seats = state.constituencies[electionType];
  const report = useMemo(() => generateCampaignReport(state, electionType), [state, electionType]);

  const strongSet = useMemo(() => new Set(report.strongSeats.map((c) => c.id)), [report.strongSeats]);
  const swingSet = useMemo(() => new Set(report.swingSeats.map((c) => c.id)), [report.swingSeats]);
  const weakSet = useMemo(() => new Set(report.weakSeats.map((c) => c.id)), [report.weakSeats]);

  const filteredSeats = useMemo(() => {
    return seats.filter((c) => {
      if (selectedRegion !== 'ALL' && c.region !== selectedRegion) return false;
      if (statusFilter === 'unassigned' && state.tickets[electionType][c.id]) return false;
      if (statusFilter === 'strong' && !strongSet.has(c.id)) return false;
      if (statusFilter === 'swing' && !swingSet.has(c.id)) return false;
      if (statusFilter === 'weak' && !weakSet.has(c.id)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (c.name.toLowerCase().includes(q) || c.district.toLowerCase().includes(q)) return true;
        const playerTid = state.tickets[electionType]?.[c.id];
        const playerPol = playerTid ? state.politicians[playerTid] : null;
        if (playerPol && playerPol.fullName.toLowerCase().includes(q)) return true;
        const rivals = state.allPartyTickets[electionType]?.[c.id] || {};
        return Object.values(rivals).some((polId) => state.politicians[polId]?.fullName.toLowerCase().includes(q));
      }
      return true;
    });
  }, [
    seats,
    selectedRegion,
    statusFilter,
    search,
    electionType,
    state.tickets,
    state.allPartyTickets,
    state.politicians,
    strongSet,
    swingSet,
    weakSet,
  ]);

  const intelResults = useMemo(
    () => searchAllPartyElectionCandidates(state, electionType, intelQuery, intelPartyFilter),
    [state, electionType, intelQuery, intelPartyFilter]
  );

  const activeSeat = seats.find((c) => c.id === selectedConstId) || filteredSeats[0] || seats[0];
  const assignedCount = Object.keys(state.tickets[electionType]).length;

  const availableCandidates = useMemo(() => {
    const list = Object.values(state.politicians).filter((p) => p.status !== 'resigned');
    // Prioritize player party + independents + local district leaders
    return list.sort((a, b) => {
      const aMine = a.partyId === state.playerPartyId ? 200 : a.partyId === 'ind' ? 80 : 0;
      const bMine = b.partyId === state.playerPartyId ? 200 : b.partyId === 'ind' ? 80 : 0;
      const aDist = activeSeat && a.district === activeSeat.district ? 50 : 0;
      const bDist = activeSeat && b.district === activeSeat.district ? 50 : 0;
      return bMine + bDist + b.popularity - (aMine + aDist + a.popularity);
    });
  }, [state.politicians, state.playerPartyId, activeSeat]);

  const handleAssignTicket = (polId: string) => {
    if (!activeSeat) return;
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const { nextState, result } = assignPlayerTicket(prev, electionType, activeSeat.id, polId);
      setLastReaction(result.message);
      return nextState;
    });
  };

  const handleAutoFill = () => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const { nextState, assignedCount: added } = autoAssignPlayerTickets(prev, electionType);
      setLastReaction(`Auto-nominated candidates across ${added} remaining open constituencies.`);
      return nextState;
    }, 'Remaining open party tickets distributed!');
  };

  const handleDeployCounterCandidate = (constituencyId: string) => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const { nextState, message } = deployStrongCounterCandidate(prev, electionType, constituencyId);
      setLastReaction(message);
      return nextState;
    }, 'Strong counter-candidate deployed to constituency!');
  };

  const handleCampaignAction = (actionType: CampaignActionType) => {
    soundEngine.playClick();
    onUpdateState((prev) => {
      const { nextState, log, error } = executeCampaignAction(
        prev,
        actionType,
        electionType,
        CAMPAIGN_ACTION_COSTS[actionType].scope === 'constituency' ? activeSeat?.id : campaignTarget
      );
      if (error) {
        setLastReaction(error);
        return prev;
      }
      if (log) setLastReaction(log.impactSummary);
      return nextState;
    });
  };

  const handleLaunchElectionDay = () => {
    soundEngine.playBroadcastChime();
    onUpdateState((prev) => {
      const { nextState } = autoAssignPlayerTickets(prev, electionType);
      return initializeLiveElection(nextState, electionType);
    });
    onStartCountingView();
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-7xl h-[94dvh] sm:h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white">Candidate Selection, Tickets & Statewide Campaign</h2>
            <p className="text-xs text-slate-400 tabular-nums">
              {playerParty.shortName} · Treasury ₹{playerParty.treasuryCr} Cr · Campaign Days Left: {state.campaignDaysRemaining} · Assigned Tickets: {assignedCount}/{seats.length}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleLaunchElectionDay}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-4 h-4" />
              Start Polling & Live Vote Counting
            </button>
            <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Election Selector + Sub Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-800 bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {(
              [
                { id: 'vidhan_sabha', label: 'Vidhan Sabha (288)' },
                { id: 'lok_sabha', label: 'Lok Sabha (48)' },
                { id: 'bmc', label: `BMC (${state.constituencies.bmc.length})` },
                { id: 'municipal_corp', label: `Municipal Corp (${state.constituencies.municipal_corp.length})` },
                { id: 'municipal_council', label: `Municipal Council (${state.constituencies.municipal_council.length})` },
              ] as { id: ElectionType; label: string }[]
            ).map((et) => (
              <button
                key={et.id}
                onClick={() => {
                  setElectionType(et.id);
                  setSelectedConstId(state.constituencies[et.id][0]?.id || '');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  electionType === et.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                {et.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 overflow-x-auto max-w-full">
            {[
              { id: 'tickets', label: 'Candidate Tickets', icon: UserCheck },
              { id: 'intel', label: 'All-Party Search & Counter', icon: Crosshair },
              { id: 'campaign', label: 'Campaign Actions', icon: Megaphone },
              { id: 'report', label: 'Projection Reports', icon: BarChart3 },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setSubTab(t.id as typeof subTab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    subTab === t.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Election Commission Schedule, MCC & Expenditure Cap Strip */}
        {state.electionSchedule && (
          <div className="px-4 sm:px-6 py-2 border-b border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums shrink-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
              <span>
                EC Stage:{' '}
                <strong className="text-amber-400 uppercase">
                  {state.electionSchedule.stage.replace(/_/g, ' ')}
                </strong>
              </span>
              <span>·</span>
              <span>
                MCC:{' '}
                <strong className={state.electionSchedule.mccActive ? 'text-rose-400' : 'text-emerald-400'}>
                  {state.electionSchedule.mccActive ? 'ACTIVE' : 'Pre-MCC'}
                </strong>
              </span>
              <span>·</span>
              <span>
                Expenditure Cap:{' '}
                <strong
                  className={
                    state.electionSchedule.campaignExpenditureCr > state.electionSchedule.expenditureLimitCr
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }
                >
                  ₹{state.electionSchedule.campaignExpenditureCr} / ₹{state.electionSchedule.expenditureLimitCr} Cr
                </strong>
              </span>
              <span>·</span>
              <span>
                Scrutiny:{' '}
                <strong className="text-slate-100">
                  {state.electionSchedule.nominationsScrutinized ? 'Verified' : 'Pending'}
                </strong>
              </span>
            </div>
            <button
              onClick={() =>
                onUpdateState((prev) => {
                  const res = advanceElectionScheduleStage(prev);
                  setLastReaction(res.summary);
                  return res.nextState;
                })
              }
              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-semibold cursor-pointer"
            >
              Advance EC Stage
            </button>
          </div>
        )}

        {lastReaction && (
          <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-center justify-between shrink-0">
            <span>{lastReaction}</span>
            <button onClick={() => setLastReaction(null)} className="text-amber-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {subTab === 'tickets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
              {/* Left Constituency List */}
              <div className="lg:col-span-5 flex flex-col gap-3 min-h-[420px]">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[150px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search seat, district or candidate..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full pl-8 pr-2.5 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                  </div>
                  <select
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                  >
                    <option value="ALL">All Regions</option>
                    {ALL_MAHARASHTRA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                    className="px-2.5 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                  >
                    <option value="all">All Status</option>
                    <option value="unassigned">No Candidate</option>
                    <option value="strong">Strong Seats</option>
                    <option value="swing">Swing Seats</option>
                    <option value="weak">Weak Seats</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 tabular-nums">
                    Showing {filteredSeats.length} of {seats.length} constituencies
                  </span>
                  <button
                    onClick={handleAutoFill}
                    className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Auto-Fill Open Seats
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto border border-slate-800 rounded-xl divide-y divide-slate-800/70 max-h-[52vh]">
                  {filteredSeats.map((c) => {
                    const ticketId = state.tickets[electionType][c.id];
                    const nominee = ticketId ? state.politicians[ticketId] : null;
                    const partnerAlloc = getAllianceAllocatedPartyForSeat(state, electionType, c.id);
                    const isSelected = activeSeat?.id === c.id;
                    const tag = strongSet.has(c.id) ? 'Strong' : swingSet.has(c.id) ? 'Swing' : 'Weak';
                    const tagColor =
                      tag === 'Strong' ? 'text-emerald-400' : tag === 'Swing' ? 'text-amber-400' : 'text-rose-400';

                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedConstId(c.id)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isSelected ? 'bg-slate-800/90' : 'hover:bg-slate-900/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            #{c.number} {c.name}{' '}
                            {c.reservedCategory && c.reservedCategory !== 'General' && (
                              <span className="text-[10px] text-amber-400 font-semibold">({c.reservedCategory})</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {c.district} · {c.reservedCategory || 'General'} · Issue: {c.keyIssue}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {partnerAlloc && partnerAlloc !== state.playerPartyId ? (
                            <span className="text-[11px] font-semibold text-sky-400">
                              Partner: {state.parties[partnerAlloc]?.shortName}
                            </span>
                          ) : nominee ? (
                            <span className="text-[11px] font-semibold text-emerald-300 truncate max-w-[130px] block">
                              {nominee.fullName}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">Unassigned</span>
                          )}
                          <span className={`text-[10px] font-medium ${tagColor}`}>{tag}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Candidate Selector for Active Constituency */}
              <div className="lg:col-span-7 space-y-4">
                {activeSeat && (
                  <>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-amber-400 font-semibold">
                          #{activeSeat.number} · {activeSeat.district} ({activeSeat.region}) · {activeSeat.reservedCategory || 'General'} Seat
                        </div>
                        <h3 className="text-lg font-bold text-white">{activeSeat.name}</h3>
                        <div className="text-xs text-slate-400 tabular-nums">
                          Voters {activeSeat.totalVoters.toLocaleString()} · Key Local Issue: {activeSeat.keyIssue}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="text-slate-400">Current Nominee</div>
                        <div className="font-bold text-white">
                          {state.tickets[electionType][activeSeat.id]
                            ? state.politicians[state.tickets[electionType][activeSeat.id]]?.fullName
                            : 'None Selected'}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-slate-200">
                          Declared Rival Nominees in {activeSeat.name}
                        </div>
                        <button
                          onClick={() => handleDeployCounterCandidate(activeSeat.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          Deploy Strong Counter-Candidate
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {Object.entries(state.allPartyTickets[electionType]?.[activeSeat.id] || {})
                          .filter(([pid]) => pid !== state.playerPartyId)
                          .map(([pid, polId]) => {
                            const rivalPol = state.politicians[polId];
                            const rivalParty = state.parties[pid];
                            if (!rivalPol || !rivalParty) return null;
                            return (
                              <div
                                key={`${pid}_${polId}`}
                                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <PartySymbolIcon symbolId={rivalParty.symbolId} color={rivalParty.primaryColor} size={18} />
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-white truncate">{rivalPol.fullName}</div>
                                    <div className="text-[10px] text-slate-400 truncate">{rivalParty.shortName}</div>
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-amber-400 tabular-nums shrink-0">
                                  Pwr {computePoliticianPowerScore(rivalPol)}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    <div className="text-xs text-slate-400">
                      Select an internal leader, recruit from another party, or endorse an Independent candidate:
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[48vh] overflow-y-auto pr-1">
                      {availableCandidates.slice(0, 36).map((pol) => {
                        const isAssignedHere = state.tickets[electionType][activeSeat.id] === pol.id;
                        const polParty = state.parties[pol.partyId];
                        const isExternal = pol.partyId !== state.playerPartyId;
                        return (
                          <div
                            key={pol.id}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 ${
                              isAssignedHere
                                ? 'bg-emerald-950/30 border-emerald-500/60'
                                : 'bg-slate-900/80 border-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PoliticianPortrait politician={pol} partyColor={polParty?.primaryColor} size={42} />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{pol.fullName}</div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {polParty?.shortName} · {pol.district}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  Pop {pol.popularity} · Inf {pol.localInfluence} · Loy {pol.loyalty}
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => handleAssignTicket(pol.id)}
                              disabled={isAssignedHere}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                                isAssignedHere
                                  ? 'bg-emerald-600 text-white'
                                  : isExternal
                                  ? 'bg-sky-600 hover:bg-sky-500 text-white'
                                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              }`}
                            >
                              {isAssignedHere ? (
                                <span className="flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Ticketed
                                </span>
                              ) : isExternal ? (
                                pol.partyId === 'ind' ? 'Support' : 'Recruit'
                              ) : (
                                'Give Ticket'
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {subTab === 'intel' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Pre-Election All-Party Candidate Intelligence ({electionType.replace('_', ' ').toUpperCase()})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Search any candidate by name (for example, &ldquo;Rohit&rdquo;) across BJP, Congress, Shiv Sena, UBT, NCP, MNS &amp; Independents to see which seat they are contesting and field your strongest counter-candidate.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-amber-400 tabular-nums">
                    {intelResults.length.toLocaleString()} Matches
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search candidate name (e.g. Rohit), party, seat, or district..."
                      value={intelQuery}
                      onChange={(e) => setIntelQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                  <select
                    value={intelPartyFilter}
                    onChange={(e) => setIntelPartyFilter(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="ALL">All Political Parties</option>
                    {Object.values(state.parties).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {intelResults.slice(0, 60).map((item) => {
                  const playerScore = item.playerNominee ? computePoliticianPowerScore(item.playerNominee) : 0;
                  const isStronger = playerScore >= item.powerScore;
                  return (
                    <div
                      key={`${item.constituency.id}_${item.party.id}_${item.politician.id}`}
                      className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <PoliticianPortrait politician={item.politician} partyColor={item.party.primaryColor} size={46} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-white truncate">{item.politician.fullName}</span>
                              <PartySymbolIcon symbolId={item.party.symbolId} color={item.party.primaryColor} size={18} />
                            </div>
                            <div className="text-xs text-slate-300 font-medium truncate">
                              {item.party.shortName} · {item.party.name}
                            </div>
                            <div className="text-xs text-amber-300 font-semibold mt-0.5 truncate">
                              Standing In: #{item.constituency.number} {item.constituency.name} · {item.constituency.district} ({item.constituency.region})
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-xs font-extrabold text-amber-400">Power {item.powerScore}</div>
                          <div className="text-[11px] text-slate-400">Pop {item.politician.popularity}</div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs min-w-0">
                          {item.partnerAllocatedParty && item.partnerAllocatedParty.id !== state.playerPartyId ? (
                            <span className="text-sky-400 font-semibold">
                              Alliance Seat: {item.partnerAllocatedParty.shortName}
                            </span>
                          ) : item.playerNominee ? (
                            <span className={isStronger ? 'text-emerald-400 font-semibold' : 'text-rose-300 font-semibold'}>
                              Your Nominee: {item.playerNominee.fullName} (Power {playerScore})
                            </span>
                          ) : (
                            <span className="text-slate-400">Your Seat Ticket: Open / Unassigned</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleDeployCounterCandidate(item.constituency.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            Deploy Strong Counter
                          </button>
                          <button
                            onClick={() => {
                              setSelectedConstId(item.constituency.id);
                              setSubTab('tickets');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Inspect Seat
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {intelResults.length === 0 && (
                <div className="p-8 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
                  No matching candidates found across party lists. Try another name, district, or switch party filter to All Political Parties.
                </div>
              )}
            </div>
          )}

          {subTab === 'campaign' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white">Target Region for Rallies & Townhalls</div>
                    <div className="text-[11px] text-slate-400">
                      Constituency-scoped actions apply directly to: {activeSeat?.name} ({activeSeat?.district})
                    </div>
                  </div>
                  <select
                    value={campaignTarget}
                    onChange={(e) => setCampaignTarget(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {ALL_MAHARASHTRA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        Region: {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(CAMPAIGN_ACTION_COSTS) as CampaignActionType[]).map((key) => {
                    const cfg = CAMPAIGN_ACTION_COSTS[key];
                    const canAfford = playerParty.treasuryCr >= cfg.costCr && state.campaignDaysRemaining > 0;
                    return (
                      <div
                        key={key}
                        className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{cfg.label}</div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                            Scope: {cfg.scope} · +{cfg.trustGain}% trust · ₹{cfg.costCr} Cr
                          </div>
                        </div>
                        <button
                          onClick={() => handleCampaignAction(key)}
                          disabled={!canAfford}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Launch
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Campaign Log */}
              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Campaign Execution Log</h3>
                <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
                  {state.campaignLogs.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-xs text-slate-400">
                      No campaign events launched yet. Run rallies, roadshows, or debates to swing seats!
                    </div>
                  ) : (
                    state.campaignLogs.map((log) => (
                      <div key={log.id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs space-y-1">
                        <div className="flex justify-between text-slate-400 tabular-nums">
                          <span>Day {log.day}</span>
                          <span>₹{log.costCr} Cr</span>
                        </div>
                        <div className="text-slate-100">{log.impactSummary}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === 'report' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Projected Party Seats</div>
                  <div className="text-2xl font-extrabold text-amber-400 mt-1">
                    {report.projectedSeatsByParty[state.playerPartyId] || 0} / {seats.length}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Alliance Projection</div>
                  <div className="text-2xl font-extrabold text-sky-400 mt-1">
                    {report.allianceProjectedSeats} / {seats.length}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Strong Seats</div>
                  <div className="text-2xl font-extrabold text-emerald-400 mt-1">{report.strongSeats.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Swing Seats</div>
                  <div className="text-2xl font-extrabold text-amber-300 mt-1">{report.swingSeats.length}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Weak Seats</div>
                  <div className="text-2xl font-extrabold text-rose-400 mt-1">{report.weakSeats.length}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-white">Projected Party Seat Tally & Vote Share</h3>
                  <div className="space-y-2.5">
                    {Object.entries(report.projectedSeatsByParty)
                      .sort((a, b) => b[1] - a[1])
                      .map(([pid, count]) => {
                        const party = state.parties[pid];
                        const pct = Math.round((count / Math.max(1, seats.length)) * 100);
                        return (
                          <div key={pid} className="space-y-1">
                            <div className="flex justify-between text-xs tabular-nums">
                              <span className="font-semibold text-white">{party?.name}</span>
                              <span className="text-slate-300">
                                {count} seats ({report.projectedVoteShareByParty[pid]}% vote)
                              </span>
                            </div>
                            <div className="h-2 rounded bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded"
                                style={{ width: `${pct}%`, backgroundColor: party?.primaryColor || '#64748B' }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-white">Priority Swing Constituencies to Target</h3>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto">
                    {report.swingSeats.slice(0, 20).map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-800/70">
                        <span className="text-slate-200 font-medium">
                          {c.name} ({c.district})
                        </span>
                        <span className="text-amber-400">Issue: {c.keyIssue}</span>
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
