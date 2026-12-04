import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Handshake, ShieldAlert, X } from 'lucide-react';
import {
  computeIdeologicalCompatibility,
  dissolveAlliance,
  evaluateCounterOffer,
  finalizeAllianceAgreement,
  initiateAllianceNegotiation,
} from '../engine/simulation';
import { ElectionType, GameState } from '../types/game';
import { PartySymbolIcon } from './PartyVisuals';

interface AllianceModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onClose: () => void;
}

export const AllianceModal: React.FC<AllianceModalProps> = ({ state, onUpdateState, onClose }) => {
  const [electionType, setElectionType] = useState<ElectionType>(state.activeElectionType);
  const [offerSeats, setOfferSeats] = useState(50);
  const [offerDyCm, setOfferDyCm] = useState(true);
  const [offerCm, setOfferCm] = useState(false);
  const [offerMin, setOfferMin] = useState(4);
  const [allowFriendly, setAllowFriendly] = useState(false);

  const playerParty = state.parties[state.playerPartyId];
  const otherParties = Object.values(state.parties).filter(
    (p) => p.id !== state.playerPartyId && !p.isIndependentGroup
  );
  const totalSeats = state.constituencies[electionType].length;
  const neg = state.activeNegotiation;

  const startTalks = (targetId: string) => {
    const initial = initiateAllianceNegotiation(state, targetId, electionType);
    setOfferSeats(initial.offeredSeatsToTarget);
    setOfferDyCm(initial.offeredDeputyCm);
    setOfferCm(initial.offeredCmPost);
    setOfferMin(initial.offeredMinistries);
    setAllowFriendly(initial.allowFriendlyContests);

    onUpdateState((prev) => ({
      ...prev,
      activeNegotiation: initial,
    }));
  };

  const handleSendCounter = () => {
    if (!neg) return;
    const result = evaluateCounterOffer(state, neg, {
      offeredSeatsToTarget: offerSeats,
      offeredDeputyCm: offerDyCm,
      offeredCmPost: offerCm,
      offeredMinistries: offerMin,
      allowFriendlyContests: allowFriendly,
    });
    onUpdateState((prev) => ({
      ...prev,
      activeNegotiation: result,
    }));
  };

  const handleAcceptTargetsTerms = () => {
    if (!neg) return;
    const accepted = {
      ...neg,
      offeredSeatsToTarget: neg.requestedSeatsByTarget,
      offeredDeputyCm: neg.demandsDeputyCm,
      offeredCmPost: neg.demandsCmPost,
      offeredMinistries: neg.demandedMinistries,
      allowFriendlyContests: allowFriendly,
      status: 'accepted' as const,
    };
    onUpdateState(
      (prev) => finalizeAllianceAgreement(prev, accepted),
      `Official Alliance Signed with ${state.parties[neg.targetPartyId]?.shortName}!`
    );
  };

  const handleFinalizeAgreed = () => {
    if (!neg) return;
    onUpdateState(
      (prev) => finalizeAllianceAgreement(prev, neg),
      `Alliance Seat-Sharing Pact formalized!`
    );
  };

  const handleEndTalks = () => {
    onUpdateState((prev) => ({ ...prev, activeNegotiation: null }), 'Alliance talks closed.');
  };

  const handleDissolve = (id: string) => {
    onUpdateState((prev) => dissolveAlliance(prev, id), 'Alliance dissolved — partners will fight independently.');
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/88 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[94dvh] sm:h-[86vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <Handshake className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="text-lg font-bold text-white">Pre-Election Alliance & Seat-Sharing Desk</h2>
              <p className="text-xs text-slate-400">
                Negotiate seats, CM/Deputy CM assurances, cabinet berths, and friendly-contest rules before polls.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Election System Switch */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-900/40 flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'vidhan_sabha', label: 'Vidhan Sabha (288)' },
              { id: 'lok_sabha', label: 'Lok Sabha (48)' },
              { id: 'bmc', label: `BMC (${state.constituencies.bmc.length})` },
              { id: 'municipal_corp', label: `Municipal Corp (${state.constituencies.municipal_corp.length})` },
              { id: 'municipal_council', label: `Municipal Council (${state.constituencies.municipal_council.length})` },
            ] as { id: ElectionType; label: string }[]
          ).map((e) => (
            <button
              key={e.id}
              onClick={() => setElectionType(e.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                electionType === e.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {e.label}
            </button>
          ))}
        </div>

        {/* Main Split Layout */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Left: Approach Parties & Active Pacts */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-white mb-2.5">Approach Maharashtra Parties</h3>
              <div className="space-y-2">
                {otherParties.map((p) => {
                  const compat = computeIdeologicalCompatibility(playerParty, p);
                  const alreadyAllied = state.alliances.some(
                    (a) => a.active && a.electionType === electionType && a.partnerPartyIds.includes(p.id)
                  );
                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PartySymbolIcon symbolId={p.symbolId} color={p.primaryColor} size={32} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            Vote Share {p.baseVoteShare}% · Compatibility {compat}% · {p.ideology}
                          </div>
                        </div>
                      </div>
                      {alreadyAllied ? (
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">Allied</span>
                      ) : (
                        <button
                          onClick={() => startTalks(p.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold text-white cursor-pointer shrink-0"
                        >
                          Negotiate
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Agreements */}
            <div>
              <h3 className="text-sm font-bold text-white mb-2.5">Official Alliance Agreements</h3>
              {state.alliances.filter((a) => a.active).length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-xs text-slate-400">
                  No active alliances yet. Your party is currently contesting independently.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {state.alliances
                    .filter((a) => a.active)
                    .map((ally) => (
                      <div key={ally.id} className="p-4 rounded-xl bg-slate-900 border border-emerald-500/40 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{ally.name}</span>
                          <span className="text-[11px] font-mono-tabular text-emerald-400">
                            {ally.electionType.replace('_', ' ').toUpperCase()}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 tabular-nums">
                          {ally.partnerPartyIds
                            .map((pid) => `${state.parties[pid]?.shortName}: ${ally.seatAllocation[pid]?.length || 0} seats`)
                            .join(' · ')}
                        </div>
                        <p className="text-[11px] text-slate-400">{ally.postElectionTerms}</p>
                        <div className="flex justify-end pt-1">
                          <button
                            onClick={() => handleDissolve(ally.id)}
                            className="px-2.5 py-1 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300 text-xs cursor-pointer"
                          >
                            Collapse / Break Alliance
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Active Negotiation Table */}
          <div className="lg:col-span-7">
            {!neg ? (
              <div className="h-full min-h-[360px] rounded-xl bg-slate-900/40 border border-slate-800 flex flex-col items-center justify-center p-8 text-center">
                <Handshake className="w-10 h-10 text-slate-600 mb-3" />
                <h3 className="text-base font-bold text-slate-200">Select a Party to Open Coalition Talks</h3>
                <p className="text-xs text-slate-400 max-w-md mt-1">
                  Alliance partners transfer grassroots votes in allocated constituencies and prevent vote splitting against rival fronts.
                </p>
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <PartySymbolIcon
                      symbolId={state.parties[neg.targetPartyId].symbolId}
                      color={state.parties[neg.targetPartyId].primaryColor}
                      size={36}
                    />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Negotiating with {state.parties[neg.targetPartyId].name}
                      </h3>
                      <div className="text-xs text-slate-400 tabular-nums">
                        Partner Patience: {neg.patience}% · Total House Strength: {totalSeats}
                      </div>
                    </div>
                  </div>
                  <button onClick={handleEndTalks} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                    End Talks
                  </button>
                </div>

                {/* Partner Demand Statement */}
                <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-amber-200 flex items-start gap-2.5">
                  {neg.status === 'accepted' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : neg.status === 'collapsed' ? (
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-white mb-0.5">Latest Delegation Response</div>
                    <p>{neg.lastMessage}</p>
                  </div>
                </div>

                {neg.status === 'negotiating' && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-slate-300">
                          Seats Offered to {state.parties[neg.targetPartyId].shortName} (They seek {neg.requestedSeatsByTarget})
                        </span>
                        <span className="font-mono-tabular font-bold text-amber-400">
                          {offerSeats} / {totalSeats} seats ({playerParty.shortName} keeps {totalSeats - offerSeats})
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={Math.round(totalSeats * 0.65)}
                        value={offerSeats}
                        onChange={(e) => setOfferSeats(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300">Cabinet Ministries Promised</span>
                          <span className="font-mono-tabular font-bold text-white">{offerMin}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={offerMin}
                          onChange={(e) => setOfferMin(Number(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </div>

                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs">
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="text-slate-300">Offer Deputy CM Post</span>
                          <input
                            type="checkbox"
                            checked={offerDyCm}
                            onChange={(e) => setOfferDyCm(e.target.checked)}
                            className="accent-amber-500"
                          />
                        </label>
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="text-slate-300">Concede CM Candidate Post</span>
                          <input
                            type="checkbox"
                            checked={offerCm}
                            onChange={(e) => setOfferCm(e.target.checked)}
                            className="accent-amber-500"
                          />
                        </label>
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="text-slate-300">Allow Friendly Contests (6 seats)</span>
                          <input
                            type="checkbox"
                            checked={allowFriendly}
                            onChange={(e) => setAllowFriendly(e.target.checked)}
                            className="accent-amber-500"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                      <button
                        onClick={handleSendCounter}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        Send Counter-Offer
                      </button>
                      <button
                        onClick={handleAcceptTargetsTerms}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs cursor-pointer"
                      >
                        Accept Their Terms ({neg.requestedSeatsByTarget} Seats)
                      </button>
                    </div>
                  </div>
                )}

                {neg.status === 'accepted' && (
                  <div className="flex justify-end">
                    <button
                      onClick={handleFinalizeAgreed}
                      className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      Sign Official Alliance Agreement
                    </button>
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
