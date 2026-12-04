import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  FastForward,
  Landmark,
  Pause,
  Play,
  Radio,
  Search,
  SkipForward,
  UserPlus,
  Vote,
  X,
} from 'lucide-react';
import { enterOppositionMode } from '../engine/politicalCrisis';
import {
  autoAssignPlayerTickets,
  initializeLiveElection,
  stepLiveCountingRound,
} from '../engine/simulation';
import { soundEngine } from '../engine/audio';
import { ElectionType, GameState } from '../types/game';
import { PartySymbolIcon } from './PartyVisuals';

interface LiveCountingBroadcastProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onProceedToGovernance: () => void;
  onProceedToPoach?: () => void;
  onProceedToInternalVote?: () => void;
  onProceedToOpposition?: () => void;
  onClose: () => void;
}

type BroadcastViewMode = 'statewide' | 'district' | 'constituency' | 'alliance';

export const LiveCountingBroadcast: React.FC<LiveCountingBroadcastProps> = ({
  state,
  onUpdateState,
  onProceedToGovernance,
  onProceedToPoach,
  onProceedToInternalVote,
  onProceedToOpposition,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<BroadcastViewMode>('statewide');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedSeatId, setSelectedSeatId] = useState<string>('');
  const [autoPlay, setAutoPlay] = useState(true);
  const [speedMs, setSpeedMs] = useState<number>(1100);

  const live = state.liveElection;

  // Auto-advance counting rounds when running
  useEffect(() => {
    if (!live || live.completed || !autoPlay || live.isPaused) return;
    const timer = window.setInterval(() => {
      onUpdateState((prev) => {
        if (!prev.liveElection || prev.liveElection.completed) return prev;
        const next = stepLiveCountingRound(prev, 1);
        if (next.liveElection?.completed) {
          soundEngine.playVictoryFanfare();
        }
        return next;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [live, autoPlay, speedMs, onUpdateState]);

  const startFreshCounting = (type: ElectionType) => {
    soundEngine.playBroadcastChime();
    setAutoPlay(true);
    onUpdateState((prev) => {
      const { nextState } = autoAssignPlayerTickets(prev, type);
      return initializeLiveElection(nextState, type);
    });
  };

  const seatList = useMemo(() => {
    if (!live) return [];
    return Object.values(live.constituencies);
  }, [live]);

  const districts = useMemo(() => {
    const s = new Set(seatList.map((c) => c.district));
    return Array.from(s).sort();
  }, [seatList]);

  const filteredSeats = useMemo(() => {
    return seatList.filter((c) => {
      if (selectedDistrict !== 'ALL' && c.district !== selectedDistrict) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.leadingCandidateName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [seatList, selectedDistrict, search]);

  const inspectedSeat =
    (selectedSeatId && live?.constituencies[selectedSeatId]) || filteredSeats[0] || seatList[0];

  const partyLeaderboard = useMemo(() => {
    if (!live) return [];
    const totalVotes = Object.values(live.voteTally).reduce((s, v) => s + v, 0) || 1;
    return Object.entries(live.seatTally)
      .map(([pid, counts]) => ({
        party: state.parties[pid],
        partyId: pid,
        leading: counts.leading,
        won: counts.won,
        total: counts.leading + counts.won,
        votes: live.voteTally[pid] || 0,
        votePct: Number((((live.voteTally[pid] || 0) / totalVotes) * 100).toFixed(1)),
      }))
      .filter((row) => row.party && (row.total > 0 || row.votes > 0 || row.party.isPlayerParty))
      .sort((a, b) => b.total - a.total || b.votes - a.votes);
  }, [live, state.parties]);

  const allianceLeaderboard = useMemo(() => {
    if (!live) return [];
    const activeAlliances = state.alliances.filter((a) => a.active && a.electionType === live.electionType);
    const assignedParties = new Set<string>();
    const blocks = activeAlliances.map((a) => {
      let total = 0;
      let votes = 0;
      a.partnerPartyIds.forEach((pid) => {
        assignedParties.add(pid);
        const t = live.seatTally[pid];
        if (t) total += t.leading + t.won;
        votes += live.voteTally[pid] || 0;
      });
      return { id: a.id, name: a.name, partners: a.partnerPartyIds, total, votes };
    });

    for (const row of partyLeaderboard) {
      if (!assignedParties.has(row.partyId)) {
        blocks.push({
          id: row.partyId,
          name: `${row.party.shortName} (Solo)`,
          partners: [row.partyId],
          total: row.total,
          votes: row.votes,
        });
      }
    }
    return blocks.sort((a, b) => b.total - a.total || b.votes - a.votes);
  }, [live, state.alliances, partyLeaderboard]);

  const stepOneRound = () => {
    soundEngine.playClick();
    onUpdateState((prev) => stepLiveCountingRound(prev, 1));
  };

  const completeAllRounds = () => {
    soundEngine.playVictoryFanfare();
    setAutoPlay(false);
    onUpdateState((prev) => {
      if (!prev.liveElection) return prev;
      const remaining = 20 - prev.liveElection.globalRound;
      return stepLiveCountingRound(prev, Math.max(1, remaining));
    });
  };

  if (!live) {
    return (
      <div className="fixed inset-0 z-30 bg-slate-950/92 flex items-center justify-center p-4">
        <div className="bg-slate-950 border border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <Radio className="w-6 h-6 text-rose-500" />
              <h2 className="text-xl font-bold text-white">Election Counting Broadcast Studio</h2>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-slate-300">
            Select which Maharashtra election to open for 20-round live EVM & postal ballot counting. Any unassigned seats will automatically receive bench nominees before polling starts.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <button
              onClick={() => startFreshCounting('vidhan_sabha')}
              className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-left cursor-pointer"
            >
              <div className="text-sm font-bold text-amber-400">Vidhan Sabha</div>
              <div className="text-xs text-slate-300 mt-1">288 Assembly Seats · Majority 145</div>
            </button>
            <button
              onClick={() => startFreshCounting('lok_sabha')}
              className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-left cursor-pointer"
            >
              <div className="text-sm font-bold text-sky-400">Lok Sabha</div>
              <div className="text-xs text-slate-300 mt-1">48 Parliamentary Seats · Maharashtra</div>
            </button>
            <button
              onClick={() => startFreshCounting('bmc')}
              className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-pink-500/40 text-left cursor-pointer"
            >
              <div className="text-sm font-bold text-pink-400">BMC Municipal</div>
              <div className="text-xs text-slate-300 mt-1">
                {state.constituencies.bmc.length} Wards · Mayor Vote
              </div>
            </button>
            <button
              onClick={() => startFreshCounting('municipal_corp')}
              className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-left cursor-pointer"
            >
              <div className="text-sm font-bold text-emerald-400">Municipal Corps</div>
              <div className="text-xs text-slate-300 mt-1">
                {state.constituencies.municipal_corp.length} Wards · City Mayor
              </div>
            </button>
            <button
              onClick={() => startFreshCounting('municipal_council')}
              className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-violet-500/40 text-left cursor-pointer"
            >
              <div className="text-sm font-bold text-violet-400">Municipal Councils</div>
              <div className="text-xs text-slate-300 mt-1">
                {state.constituencies.municipal_council.length} Wards · Council President
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalBallotsPool =
    live.totalBallotsPool || seatList.reduce((acc, c) => acc + c.totalValidBallots, 0);
  const notaTotalVotes =
    live.notaTotalVotes ??
    seatList.reduce((acc, c) => acc + (c.notaVotes || c.candidates.find((x) => x.isNota || x.partyId === 'nota')?.cumulativeVotes || 0), 0);
  const partyVotesCounted = Object.values(live.voteTally).reduce((s, v) => s + v, 0);
  const totalVotesCounted = partyVotesCounted + notaTotalVotes;
  const remainingVotes = Math.max(0, totalBallotsPool - totalVotesCounted);

  const playerWonOrLeading =
    (live.seatTally[state.playerPartyId]?.won || 0) + (live.seatTally[state.playerPartyId]?.leading || 0);
  const playerAllianceBlocSeats = state.alliances
    .filter((a) => a.active && a.electionType === live.electionType && a.partnerPartyIds.includes(state.playerPartyId))
    .reduce(
      (sum, a) =>
        a.partnerPartyIds.reduce(
          (s2, pid) => s2 + (live.seatTally[pid]?.won || 0) + (live.seatTally[pid]?.leading || 0),
          sum
        ),
      0
    );
  const playerBestBlocSeats = Math.max(playerWonOrLeading, playerAllianceBlocSeats);
  const topPartyName = partyLeaderboard[0]?.party?.name || 'Ruling Coalition';

  const nextElectionRotation: Record<ElectionType, ElectionType> = {
    vidhan_sabha: 'lok_sabha',
    lok_sabha: 'bmc',
    bmc: 'municipal_corp',
    municipal_corp: 'municipal_council',
    municipal_council: 'vidhan_sabha',
  };

  const electionTitle =
    live.electionType === 'vidhan_sabha'
      ? 'MAHARASHTRA VIDHAN SABHA ELECTION'
      : live.electionType === 'lok_sabha'
      ? 'LOK SABHA — MAHARASHTRA'
      : live.electionType === 'bmc'
      ? 'BRIHANMUMBAI MUNICIPAL CORPORATION (BMC)'
      : live.electionType === 'municipal_corp'
      ? 'MAHARASHTRA MUNICIPAL CORPORATIONS'
      : 'MAHARASHTRA MUNICIPAL COUNCILS';

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/95 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[#080E1A] border border-slate-800 rounded-xl w-full max-w-[1400px] h-[94dvh] sm:h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* BROADCAST HEADER BAR */}
        <div className="bg-gradient-to-r from-[#881337] via-[#0F172A] to-[#0F172A] px-4 sm:px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-extrabold tracking-wider">
              {live.completed ? 'COUNTING COMPLETED' : 'LIVE'}
            </span>
            <div>
              <div className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                {electionTitle} · ROUND {live.globalRound} / 20
              </div>
              <div className="text-[11px] text-slate-300 tabular-nums">
                Total Seats: {live.totalSeats} · Majority Mark: {live.majorityMark} · Fictional Broadcast Simulation
              </div>
            </div>
          </div>

          {/* Speed & Playback Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!live.completed ? (
              <>
                <button
                  onClick={() => setAutoPlay((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoPlay ? 'Pause' : 'Resume'}
                </button>
                <button
                  onClick={stepOneRound}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  +1 Round
                </button>
                <button
                  onClick={() => setSpeedMs((ms) => (ms === 1100 ? 350 : 1100))}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    speedMs === 350
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-200 border-slate-700'
                  }`}
                >
                  <FastForward className="w-3.5 h-3.5" />
                  {speedMs === 350 ? '5x Fast' : '1x Speed'}
                </button>
                <button
                  onClick={completeAllRounds}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  Declare All 20 Rounds
                </button>
              </>
            ) : (
              <>
                {onProceedToInternalVote && live.electionType !== 'lok_sabha' && (
                  <button
                    onClick={onProceedToInternalVote}
                    className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Vote className="w-4 h-4" />
                    Internal Vote (3 Picks)
                  </button>
                )}
                {onProceedToPoach && (
                  <button
                    onClick={onProceedToPoach}
                    className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Buy / Acquire Winners (+Seats)
                  </button>
                )}
                {live.electionType !== 'lok_sabha' && playerBestBlocSeats < live.majorityMark && onProceedToOpposition && (
                  <button
                    onClick={() => {
                      soundEngine.playGavel();
                      onUpdateState(
                        (prev) => enterOppositionMode(prev, live.electionType, topPartyName),
                        'Entered Opposition Politics Mode — Lead the Shadow Cabinet & prepare a comeback!'
                      );
                      onProceedToOpposition();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Enter Opposition Politics Mode ({playerBestBlocSeats}/{live.majorityMark})
                  </button>
                )}
                {live.electionType !== 'lok_sabha' && (
                  <button
                    onClick={onProceedToGovernance}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    {live.electionType === 'bmc' ||
                    live.electionType === 'municipal_corp' ||
                    live.electionType === 'municipal_council' ? (
                      <Landmark className="w-4 h-4" />
                    ) : (
                      <Crown className="w-4 h-4" />
                    )}
                    {live.electionType === 'bmc' ||
                    live.electionType === 'municipal_corp' ||
                    live.electionType === 'municipal_council'
                      ? 'Proceed to Civic Mayor Vote'
                      : 'Proceed to CM & Cabinet Formation'}
                  </button>
                )}
                <button
                  onClick={() => startFreshCounting(nextElectionRotation[live.electionType])}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Simulate Next Election
                </button>
              </>
            )}
            <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* STACKED SEAT TALLY BAR WITH MAJORITY MARK LINE */}
        <div className="px-5 py-3 bg-[#0C1425] border-b border-slate-800 shrink-0 space-y-2">
          <div className="relative h-6 rounded-md bg-slate-900 overflow-hidden flex border border-slate-800">
            {partyLeaderboard.map((row) => {
              const widthPct = (row.total / Math.max(1, live.totalSeats)) * 100;
              if (widthPct <= 0) return null;
              return (
                <div
                  key={row.partyId}
                  style={{ width: `${widthPct}%`, backgroundColor: row.party.primaryColor }}
                  className="h-full flex items-center justify-center text-[10px] font-bold text-white overflow-hidden transition-all duration-300"
                  title={`${row.party.shortName}: ${row.total} seats`}
                >
                  {widthPct > 5 ? `${row.party.shortName} ${row.total}` : ''}
                </div>
              );
            })}
            {/* Majority Marker */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
              style={{ left: `${(live.majorityMark / Math.max(1, live.totalSeats)) * 100}%` }}
              title={`Majority Mark: ${live.majorityMark}`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-amber-300 font-semibold truncate">{live.lastLeadChangeHeadline}</span>
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-slate-300 shrink-0">
              <span>Counted: {totalVotesCounted.toLocaleString()}</span>
              <span className="text-slate-500">·</span>
              <span>Remaining: {remainingVotes.toLocaleString()}</span>
              <span className="text-slate-500">·</span>
              <span className="text-amber-200">NOTA: {notaTotalVotes.toLocaleString()}</span>
              <span className="text-slate-500">·</span>
              <span>Majority: {live.majorityMark} Seats</span>
            </div>
          </div>
        </div>

        {/* VIEW MODE SWITCHER */}
        <div className="px-5 py-2.5 border-b border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
            {(
              [
                { id: 'statewide', label: 'Party Seat Tally' },
                { id: 'alliance', label: 'Alliance Blocks' },
                { id: 'district', label: 'District-Wise Grid' },
                { id: 'constituency', label: 'Constituency / Candidate Details' },
              ] as { id: BroadcastViewMode; label: string }[]
            ).map((v) => (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  viewMode === v.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
            >
              <option value="ALL">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search seat or candidate..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white w-48"
              />
            </div>
          </div>
        </div>

        {/* MAIN BROADCAST CONTENT */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Main View */}
          <div className="lg:col-span-7 space-y-4">
            {viewMode === 'statewide' && (
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">Party</th>
                      <th className="py-2.5 px-3 text-right">Leading</th>
                      <th className="py-2.5 px-3 text-right">Won</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Votes Counted</th>
                      <th className="py-2.5 px-4 text-right">Vote %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 tabular-nums">
                    {partyLeaderboard.map((row) => (
                      <tr key={row.partyId} className="hover:bg-slate-900/60">
                        <td className="py-2.5 px-4 flex items-center gap-2.5">
                          <PartySymbolIcon symbolId={row.party.symbolId} color={row.party.primaryColor} size={24} />
                          <div>
                            <div className="font-bold text-white">
                              {row.party.shortName}{' '}
                              {row.party.isPlayerParty && <span className="text-amber-400 text-[10px]">(YOU)</span>}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[200px]">{row.party.name}</div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-300 font-semibold">{row.leading}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-400 font-semibold">{row.won}</td>
                        <td className="py-2.5 px-3 text-right text-white font-extrabold text-sm">{row.total}</td>
                        <td className="py-2.5 px-3 text-right text-slate-300">{row.votes.toLocaleString()}</td>
                        <td className="py-2.5 px-4 text-right text-slate-200 font-semibold">{row.votePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {viewMode === 'alliance' && (
              <div className="space-y-3">
                {allianceLeaderboard.map((block) => {
                  const pct = Math.round((block.total / Math.max(1, live.totalSeats)) * 100);
                  const reachedMajority = block.total >= live.majorityMark;
                  return (
                    <div key={block.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-bold text-white">{block.name}</div>
                        <div className="text-sm font-extrabold font-mono-tabular text-amber-400">
                          {block.total} / {live.totalSeats} seats {reachedMajority ? '· MAJORITY' : ''}
                        </div>
                      </div>
                      <div className="h-3 rounded bg-slate-950 overflow-hidden">
                        <div
                          className="h-full rounded bg-amber-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        Combined Votes: {block.votes.toLocaleString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(viewMode === 'district' || viewMode === 'constituency') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
                {filteredSeats.map((c) => {
                  const leadParty = state.parties[c.leadingPartyId];
                  const isSel = inspectedSeat?.constituencyId === c.constituencyId;
                  return (
                    <button
                      key={c.constituencyId}
                      onClick={() => setSelectedSeatId(c.constituencyId)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isSel ? 'bg-slate-800 border-amber-500' : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{c.name}</span>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: leadParty?.primaryColor || '#475569',
                            color: '#FFFFFF',
                          }}
                        >
                          {leadParty?.shortName || '---'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {c.district} · {c.leadingCandidateName}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300 mt-1.5 tabular-nums">
                        <span>{c.completed ? 'WON' : 'LEADING'} (+{c.margin.toLocaleString()})</span>
                        <span>Round {c.currentRound}/20</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Live Constituency Round-by-Round Candidate Inspector */}
          <div className="lg:col-span-5">
            {inspectedSeat && (
              <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-xs font-semibold text-amber-400">
                      {inspectedSeat.district} · {inspectedSeat.region}
                    </div>
                    <h3 className="text-lg font-bold text-white">{inspectedSeat.name}</h3>
                    <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                      Counting Round {inspectedSeat.currentRound} of {inspectedSeat.totalRounds} · Total Valid Ballots:{' '}
                      {inspectedSeat.totalValidBallots.toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-[11px] font-bold ${
                      inspectedSeat.completed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {inspectedSeat.completed ? 'DECLARED' : 'COUNTING LIVE'}
                  </span>
                </div>

                {/* Progress bar of rounds */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>Counting Progress</span>
                    <span>{Math.round((inspectedSeat.currentRound / 20) * 100)}%</span>
                  </div>
                  <div className="h-2 rounded bg-slate-950 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${(inspectedSeat.currentRound / 20) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Candidate Vote Table */}
                <div className="space-y-2.5">
                  {inspectedSeat.candidates.map((cand, idx) => {
                    const isNota = Boolean(cand.isNota || cand.partyId === 'nota');
                    const p = isNota ? undefined : state.parties[cand.partyId];
                    const badge =
                      cand.status === 'WON'
                        ? 'WON'
                        : cand.status === 'LOST'
                        ? 'LOST'
                        : idx === 0
                        ? 'LEADING'
                        : 'TRAILING';
                    return (
                      <div key={cand.candidateId} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <PartySymbolIcon symbolId={p?.symbolId || 'shield_star'} color={p?.primaryColor || '#64748B'} size={22} />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {cand.candidateName}{' '}
                                {cand.isRebel && <span className="text-rose-400 text-[10px]">(REBEL)</span>}
                              </div>
                              <div className="text-[11px] text-slate-400">{isNota ? 'NOTA' : p?.shortName || 'IND'}</div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-xs font-extrabold text-white">
                              {cand.cumulativeVotes.toLocaleString()} ({cand.votePct}%)
                            </div>
                            <div
                              className={`text-[10px] font-bold ${
                                badge === 'WON' || badge === 'LEADING' ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {badge}
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 rounded bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded transition-all duration-300"
                            style={{
                              width: `${cand.votePct}%`,
                              backgroundColor: p?.primaryColor || '#64748B',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {inspectedSeat.candidates.length >= 2 && (
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between text-xs tabular-nums">
                    <span className="text-slate-400">Current Margin (1st vs 2nd)</span>
                    <span className="font-bold text-amber-400">{inspectedSeat.margin.toLocaleString()} votes</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
