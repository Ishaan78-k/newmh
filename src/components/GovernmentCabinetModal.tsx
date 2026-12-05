import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  Crown,
  Gavel,
  Landmark,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
  Vote,
  X,
} from 'lucide-react';
import {
  assignMinistryPortfolio,
  conductInternalPositionVote,
  electBMCMayor,
  enactControversialExecutiveOrder,
  formStateGovernment,
  getElectedPoliticiansForParty,
  getHouseWinnersDirectory,
  getInternalVoteContext,
  getLatestElectionSeatTally,
  getMajorityMark,
  getSwitchableWinningCandidates,
  getTotalOutstandingDebtCr,
  INTERNAL_POSITION_META,
  investMunicipalProject,
  isPartyAlliedAntiPoaching,
  LOAN_PACKAGES,
  poachWinningCandidate,
  repayPartyLoan,
  resolveAssemblyEvent,
  startOrAdvanceInfrastructureProject,
  takePartyLoan,
} from '../engine/simulation';
import { resolveNoConfidenceVote } from '../engine/politicalCrisis';
import { soundEngine } from '../engine/audio';
import { BMC_CIVIC_ISSUES } from '../data/maharashtraData';
import {
  CivicIssue,
  ElectionType,
  GameState,
  InfrastructureProjectId,
  InternalPositionVoteResult,
  InternalVotePositionId,
  LoanPackageId,
  ProtestLocationId,
} from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

export type GovModalMode = 'state' | 'bmc' | 'voting' | 'infra' | 'poach' | 'winners' | 'loans';

interface GovernmentCabinetModalProps {
  state: GameState;
  initialMode?: GovModalMode;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onFocusProtest?: (location: ProtestLocationId, surroundCar?: boolean) => void;
  onOpenOppositionHq?: () => void;
  onClose: () => void;
}

export const GovernmentCabinetModal: React.FC<GovernmentCabinetModalProps> = ({
  state,
  initialMode,
  onUpdateState,
  onFocusProtest,
  onOpenOppositionHq,
  onClose,
}) => {
  const isCivicActive =
    state.activeElectionType === 'bmc' ||
    state.activeElectionType === 'municipal_corp' ||
    state.activeElectionType === 'municipal_council';
  const [mode, setMode] = useState<GovModalMode>(
    initialMode || (isCivicActive ? 'bmc' : 'state')
  );
  const [civicBodyType, setCivicBodyType] = useState<'bmc' | 'municipal_corp' | 'municipal_council'>(
    state.activeElectionType === 'municipal_corp' || state.activeElectionType === 'municipal_council'
      ? state.activeElectionType
      : state.municipalGovernment.bodyType || 'bmc'
  );
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [poachSearch, setPoachSearch] = useState('');
  const [poachPartyFilter, setPoachPartyFilter] = useState<string>('ALL');
  const [winnersHouseTab, setWinnersHouseTab] = useState<ElectionType>('vidhan_sabha');
  const [winnersSearch, setWinnersSearch] = useState('');
  const [winnersPartyFilter, setWinnersPartyFilter] = useState<string>('ALL');
  const [winnersOnlySwitched, setWinnersOnlySwitched] = useState(false);
  const [votePositionId, setVotePositionId] = useState<InternalVotePositionId>(
    state.activeElectionType === 'bmc' ? 'bmc_mayor' : 'chief_minister'
  );
  const [nomineeIds, setNomineeIds] = useState<string[]>([]);
  const [endorsedNomineeId, setEndorsedNomineeId] = useState<string>('');
  const [latestVoteResult, setLatestVoteResult] = useState<InternalPositionVoteResult | null>(null);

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

  // Civic / Municipal Government Selection (BMC 227, Municipal Corp 120, Municipal Council 45)
  const bmcTally = useMemo(() => getLatestElectionSeatTally(state, civicBodyType), [state, civicBodyType]);
  const bmcTotal = state.constituencies[civicBodyType].length;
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
    return bmcCoalitionIds.flatMap((pid) => getElectedPoliticiansForParty(state, civicBodyType, pid));
  }, [state, bmcCoalitionIds, civicBodyType]);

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
    if (vsCoalitionSeats < vsMajority) {
      setActionNotice(
        `Strict Majority Rule: Government requires at least ${vsMajority} of ${vsTotal} MLAs (currently ${vsCoalitionSeats}). Add alliance partners or acquire winning MLAs first.`
      );
    }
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
    }, vsCoalitionSeats >= vsMajority ? 'Floor Test Passed! Maharashtra Government formed.' : `Floor Test short (${vsCoalitionSeats}/${vsMajority}) — cannot form CM government yet.`);
  };

  const handleResolveNoConfidence = () => {
    soundEngine.playGavel();
    let lostVote = false;
    onUpdateState((prev) => {
      const res = resolveNoConfidenceVote(prev);
      setActionNotice(res.summary);
      lostVote = !res.survived;
      return res.nextState;
    });
    if (lostVote && onOpenOppositionHq) {
      onClose();
      onOpenOppositionHq();
    }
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
      `Tax/Price Hike passed! 100 protesters surrounded your VIP car — police stepped out to protect you!`
    );
    onClose();
    onFocusProtest?.(location, true);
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
        bodyType: civicBodyType,
      });
      return nextState;
    }, bmcCoalitionSeats >= bmcMajority ? `Mayor/President elected (${bmcCoalitionSeats}/${bmcTotal})!` : `Mayoral vote short (${bmcCoalitionSeats}/${bmcMajority}) — need majority corporator support.`);
  };

  const handleMunicipalProject = (issue: CivicIssue) => {
    soundEngine.playClick();
    onUpdateState((prev) => investMunicipalProject(prev, issue, 1500), `Allocated ₹1,500 Cr to Mumbai ${issue}.`);
  };

  const handleInfraAction = (projectId: InfrastructureProjectId, fundingMode: 'govt_budget' | 'party_fund') => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const res = startOrAdvanceInfrastructureProject(prev, projectId, fundingMode);
      if (res.error) {
        setActionNotice(res.error);
        return prev;
      }
      setActionNotice(res.summary);
      return res.nextState;
    });
  };

  const handlePoachWinner = (constituencyId: string, promiseCabinetPost: boolean, houseOverride?: ElectionType) => {
    const electionType = houseOverride || state.liveElection?.electionType || winnersHouseTab;
    if (!electionType) return;
    soundEngine.playStamp();
    const res = poachWinningCandidate(state, electionType, constituencyId, promiseCabinetPost);
    if (res.error) {
      setActionNotice(res.error);
      return;
    }
    setActionNotice(res.summary);
    onUpdateState(() => res.nextState, res.summary);
  };

  const hasVsResults = Object.values(vsTally).some((v) => v > 0);
  const hasBmcResults = Object.values(bmcTally).some((v) => v > 0);

  const playerParty = state.parties[state.playerPartyId];
  const govtFormed = state.stateGovernment.formed || state.municipalGovernment.formed;
  const completedLive = state.liveElection?.completed ? state.liveElection : null;
  const poachElectionType: ElectionType | null = useMemo(() => {
    if (completedLive) return completedLive.electionType;
    const order: ElectionType[] = ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'];
    return order.find((et) => getHouseWinnersDirectory(state, et).length > 0) || null;
  }, [completedLive, state]);

  const switchableWinners = useMemo(() => {
    if (!poachElectionType) return [];
    const raw = getSwitchableWinningCandidates(state, poachElectionType);
    const q = poachSearch.trim().toLowerCase();
    return raw.filter((w) => {
      if (poachPartyFilter !== 'ALL' && w.currentParty.id !== poachPartyFilter) return false;
      if (q) {
        const hay = `${w.politician.fullName} ${w.constituencyName} ${w.district} ${w.currentParty.shortName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state, poachElectionType, poachSearch, poachPartyFilter]);

  const poachTally = useMemo(
    () => (poachElectionType ? getLatestElectionSeatTally(state, poachElectionType) : {}),
    [state, poachElectionType]
  );
  const playerPoachSeats = poachElectionType ? poachTally[state.playerPartyId] || 0 : 0;
  const poachTotalSeats = poachElectionType ? state.constituencies[poachElectionType].length : 0;
  const poachMajorityMark = getMajorityMark(poachTotalSeats);

  const houseWinnersList = useMemo(
    () => getHouseWinnersDirectory(state, winnersHouseTab),
    [state, winnersHouseTab]
  );

  const houseWinnersPartyTally = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const w of houseWinnersList) {
      counts[w.currentPartyId] = (counts[w.currentPartyId] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [houseWinnersList]);

  const filteredHouseWinners = useMemo(() => {
    const q = winnersSearch.trim().toLowerCase();
    return houseWinnersList.filter((w) => {
      if (winnersPartyFilter !== 'ALL' && w.currentPartyId !== winnersPartyFilter) return false;
      if (winnersOnlySwitched && w.originalPartyId === w.currentPartyId) return false;
      if (q) {
        const currP = state.parties[w.currentPartyId];
        const origP = state.parties[w.originalPartyId];
        const hay = `${w.politicianName} ${w.constituencyName} ${w.district} ${currP?.name || ''} ${currP?.shortName || ''} ${origP?.shortName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [houseWinnersList, winnersPartyFilter, winnersOnlySwitched, winnersSearch, state.parties]);

  const activeVoteCoalition = useMemo(() => {
    const src = INTERNAL_POSITION_META[votePositionId].electionSource;
    if (src === 'bmc') return bmcCoalitionIds;
    if (src === 'vidhan_sabha') return Array.from(new Set([...coalitionIds, ...outsideIds]));
    return [state.playerPartyId];
  }, [votePositionId, bmcCoalitionIds, coalitionIds, outsideIds, state.playerPartyId]);

  const voteContext = useMemo(
    () => getInternalVoteContext(state, votePositionId, activeVoteCoalition),
    [state, votePositionId, activeVoteCoalition]
  );

  const validNomineeIds = useMemo(() => {
    const eligibleSet = new Set(voteContext.eligibleCandidates.map((c) => c.id));
    return nomineeIds.filter((id) => eligibleSet.has(id)).slice(0, 3);
  }, [nomineeIds, voteContext.eligibleCandidates]);

  const handleToggleNominee = (polId: string) => {
    setNomineeIds((prev) => {
      const eligibleSet = new Set(voteContext.eligibleCandidates.map((c) => c.id));
      const clean = prev.filter((id) => eligibleSet.has(id));
      if (clean.includes(polId)) {
        if (endorsedNomineeId === polId) setEndorsedNomineeId('');
        return clean.filter((x) => x !== polId);
      }
      if (clean.length >= 3) {
        return [...clean.slice(1), polId];
      }
      return [...clean, polId];
    });
  };

  const handleAutoPickTop3 = () => {
    const top3 = voteContext.eligibleCandidates.slice(0, 3).map((c) => c.id);
    setNomineeIds(top3);
    setEndorsedNomineeId('');
  };

  const handleRunInternalVote = () => {
    soundEngine.playGavel();
    onUpdateState((prev) => {
      const res = conductInternalPositionVote(prev, {
        positionId: votePositionId,
        candidateIds: validNomineeIds,
        coalitionPartyIds: activeVoteCoalition,
        endorsedPoliticianId: endorsedNomineeId || undefined,
      });
      if (res.error || !res.result) {
        setActionNotice(res.error || 'Could not hold vote.');
        return prev;
      }
      setLatestVoteResult(res.result);
      setActionNotice(res.result.summary);
      if (votePositionId === 'chief_minister') setSelectedCmId(res.result.winnerPoliticianId);
      if (votePositionId === 'bmc_mayor') setSelectedMayorId(res.result.winnerPoliticianId);
      if (votePositionId === 'bmc_deputy_mayor') setSelectedDyMayorId(res.result.winnerPoliticianId);
      soundEngine.playVictoryFanfare();
      return res.nextState;
    });
  };

  const handleTakeLoan = (pkgId: LoanPackageId) => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const res = takePartyLoan(prev, pkgId);
      if (res.error) {
        setActionNotice(res.error);
        return prev;
      }
      setActionNotice(res.summary);
      return res.nextState;
    });
  };

  const handleRepayLoan = (loanId: string, fullPayoff: boolean) => {
    soundEngine.playClick();
    onUpdateState((prev) => {
      const res = repayPartyLoan(prev, loanId, fullPayoff);
      if (res.error) {
        setActionNotice(res.error);
        return prev;
      }
      setActionNotice(res.summary);
      return res.nextState;
    });
  };

  const totalDebtCr = useMemo(() => getTotalOutstandingDebtCr(state), [state]);
  const totalDailyEmiCr = useMemo(
    () =>
      Number(
        (state.loans || [])
          .filter((l) => l.status === 'active')
          .reduce((sum, l) => sum + l.dailyInstallmentCr, 0)
          .toFixed(2)
      ),
    [state.loans]
  );

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-7xl h-[94dvh] sm:h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'state' ? (
              <Crown className="w-6 h-6 text-amber-400 shrink-0" />
            ) : mode === 'bmc' ? (
              <Landmark className="w-6 h-6 text-pink-400 shrink-0" />
            ) : mode === 'voting' ? (
              <Vote className="w-6 h-6 text-violet-400 shrink-0" />
            ) : mode === 'infra' ? (
              <Building2 className="w-6 h-6 text-emerald-400 shrink-0" />
            ) : mode === 'loans' ? (
              <Banknote className="w-6 h-6 text-emerald-400 shrink-0" />
            ) : (
              <UserPlus className="w-6 h-6 text-sky-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                {mode === 'state'
                  ? 'Vidhan Bhavan — CM Selection, Floor Test & Cabinet Ministries'
                  : mode === 'bmc'
                  ? 'BMC Municipal Council — Corporator Mayor Vote & Standing Committee'
                  : mode === 'voting'
                  ? 'Internal Party & Coalition Secret Ballot (3 Nominees)'
                  : mode === 'infra'
                  ? 'Maharashtra Infrastructure Works — Real 3D Mumbai Construction'
                  : mode === 'winners'
                  ? 'All Elected MLAs, MPs & Corporators (Persisted Until Next Election)'
                  : mode === 'loans'
                  ? 'Party Treasury Credit & Bank Loan Facility'
                  : 'Post-Poll Majority Builder — Acquire Winning Candidates'}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {mode === 'state'
                  ? 'Party President may appoint any eligible elected MLA as Chief Minister and allocate 22 Maharashtra portfolios.'
                  : mode === 'bmc'
                  ? 'Mayor is elected by corporator majority vote; executive civic powers remain distinct under the Municipal Commissioner.'
                  : mode === 'voting'
                  ? 'Suggest 3 candidates for CM, DyCM, Mayor, State President or Whip — highest ballot votes wins the post.'
                  : mode === 'infra'
                  ? 'Launch and inaugurate Metro, Coastal Road, Sea Link, Hospital, Solar Grid & IT Hub directly in 3D Mumbai.'
                  : mode === 'winners'
                  ? 'View every elected MLA, MP & Corporator until the next election — showing exact leader names even after party splits or switches.'
                  : mode === 'loans'
                  ? 'Borrow party funds instantly for campaigns, 3D infra or post-poll deals, and repay EMIs or settle early.'
                  : 'Negotiate switches with winning Independents or rival MLAs/MPs/Corporators (respecting Alliance Anti-Poaching Pacts).'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
            <div className="flex p-1 bg-slate-900 rounded-lg border border-slate-800 overflow-x-auto max-w-[78vw] sm:max-w-none">
              <button
                onClick={() => setMode('state')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'state' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Maharashtra Govt (288)
              </button>
              <button
                onClick={() => setMode('bmc')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'bmc' ? 'bg-pink-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                BMC &amp; Civic ({bmcTotal})
              </button>
              <button
                onClick={() => setMode('winners')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'winners' ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                All MLA/MP Winners
              </button>
              <button
                onClick={() => setMode('voting')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'voting' ? 'bg-violet-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Internal Vote (3 Picks)
              </button>
              <button
                onClick={() => setMode('infra')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'infra' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Infrastructure (3D)
              </button>
              <button
                onClick={() => setMode('poach')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'poach' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Acquire Winners (+Seats)
              </button>
              <button
                onClick={() => setMode('loans')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'loans' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Bank Loans (₹)
              </button>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {actionNotice && (
          <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-center justify-between shrink-0">
            <span>{actionNotice}</span>
            <button onClick={() => setActionNotice(null)} className="text-amber-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Tough / Controversial Executive Orders — Shown in State/BMC modes */}
          {(mode === 'state' || mode === 'bmc') && (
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
          )}

          {mode === 'voting' ? (
            <div className="space-y-5">
              {/* Position Selector Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {(Object.keys(INTERNAL_POSITION_META) as InternalVotePositionId[]).map((posId) => {
                  const m = INTERNAL_POSITION_META[posId];
                  const active = votePositionId === posId;
                  return (
                    <button
                      key={posId}
                      onClick={() => {
                        setVotePositionId(posId);
                        setNomineeIds([]);
                        setEndorsedNomineeId('');
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-violet-600/25 border-violet-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold leading-snug">{m.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 capitalize">
                        {m.electionSource === 'party_internal'
                          ? 'Party Organ'
                          : m.electionSource === 'bmc'
                          ? 'BMC House'
                          : 'Vidhan Sabha'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Scope & Coalition Status Strip */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {INTERNAL_POSITION_META[votePositionId].label}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-violet-600/30 border border-violet-400/40 text-violet-200 text-[10px] font-bold uppercase">
                      {voteContext.scope === 'coalition_alliance'
                        ? 'Coalition Alliance Ballot'
                        : voteContext.scope === 'solo_majority'
                        ? 'Solo Majority Ballot'
                        : 'Party Internal Ballot'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{INTERNAL_POSITION_META[votePositionId].description}</p>
                  <div className="text-[11px] text-amber-300 tabular-nums">
                    Participating Parties:{' '}
                    {voteContext.participatingPartyIds.map((pid) => state.parties[pid]?.shortName || pid).join(' + ')} ·
                    Strength: {voteContext.blocSeats} / {voteContext.majorityMark} needed
                  </div>
                </div>

                {voteContext.unlocked && (
                  <button
                    onClick={handleAutoPickTop3}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Auto-Suggest Top 3 Candidates
                  </button>
                )}
              </div>

              {!voteContext.unlocked ? (
                <div className="p-6 rounded-xl bg-slate-900/70 border border-slate-800 text-center space-y-2">
                  <div className="text-sm font-bold text-amber-300">Internal Vote Not Yet Unlocked</div>
                  <p className="text-xs text-slate-300 max-w-xl mx-auto">{voteContext.lockReason}</p>
                  <div className="pt-2 flex flex-wrap justify-center gap-2">
                    <button
                      onClick={() => setMode(INTERNAL_POSITION_META[votePositionId].electionSource === 'bmc' ? 'bmc' : 'state')}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      Manage Coalition Partners
                    </button>
                    <button
                      onClick={() => setMode('poach')}
                      className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Acquire Winning Candidates (+Seats)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Pick 3 Candidates */}
                  <div className="lg:col-span-7 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">
                        1. Suggest 3 Candidate Names ({validNomineeIds.length}/3 Selected)
                      </h3>
                      <span className="text-xs text-slate-400">
                        Pick any 3 from your party or alliance partners
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[46vh] overflow-y-auto pr-1">
                      {voteContext.eligibleCandidates.slice(0, 40).map((cand) => {
                        const isPicked = validNomineeIds.includes(cand.id);
                        const p = state.parties[cand.partyId];
                        return (
                          <div
                            key={cand.id}
                            onClick={() => handleToggleNominee(cand.id)}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                              isPicked
                                ? 'bg-violet-950/50 border-violet-400'
                                : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PoliticianPortrait politician={cand} partyColor={p?.primaryColor} size={40} />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{cand.fullName}</div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {p?.shortName} · {cand.district}
                                </div>
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  Lead {cand.leadership} · Pop {cand.popularity} · Cab {cand.cabinetExperience}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-1 rounded text-[10px] font-bold shrink-0 ${
                                isPicked ? 'bg-violet-500 text-white' : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {isPicked ? `Pick #${validNomineeIds.indexOf(cand.id) + 1}` : 'Suggest'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Ballot Slate, Optional Whip & Results */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                      <h3 className="text-sm font-bold text-white">2. Nominee Ballot Slate (3 Candidates)</h3>
                      {validNomineeIds.length === 0 ? (
                        <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                          Click 3 candidates on the left (or click Auto-Suggest Top 3) to put their names to an internal secret ballot.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {validNomineeIds.map((id, idx) => {
                            const pol = state.politicians[id];
                            const p = pol ? state.parties[pol.partyId] : null;
                            if (!pol) return null;
                            const isEndorsed = endorsedNomineeId === id;
                            return (
                              <div
                                key={id}
                                className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-violet-400">#{idx + 1}</span>
                                  <PoliticianPortrait politician={pol} partyColor={p?.primaryColor} size={32} />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate">{pol.fullName}</div>
                                    <div className="text-[10px] text-slate-400">{p?.shortName}</div>
                                  </div>
                                </div>
                                <button
                                  onClick={() => setEndorsedNomineeId(isEndorsed ? '' : id)}
                                  className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer shrink-0 ${
                                    isEndorsed
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-slate-800 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {isEndorsed ? 'Endorsed Choice' : 'Endorse'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <button
                        onClick={handleRunInternalVote}
                        disabled={validNomineeIds.length !== 3}
                        className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Vote className="w-4 h-4" />
                        Hold Secret Ballot ({validNomineeIds.length}/3 Nominees)
                      </button>
                    </div>

                    {latestVoteResult && (
                      <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-500/40 space-y-3">
                        <div>
                          <div className="text-[11px] font-bold uppercase text-emerald-400">
                            Official Ballot Result · {latestVoteResult.positionLabel}
                          </div>
                          <div className="text-sm font-extrabold text-white mt-0.5">
                            Winner: {latestVoteResult.winnerName} (
                            {state.parties[latestVoteResult.winnerPartyId]?.shortName})
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          {latestVoteResult.nominees.map((n) => (
                            <div key={n.politicianId} className="space-y-1">
                              <div className="flex justify-between text-xs tabular-nums">
                                <span className={n.isWinner ? 'font-bold text-emerald-300' : 'text-slate-200'}>
                                  {n.politicianName} ({n.partyShortName}) {n.isWinner ? '· WINNER' : ''}
                                </span>
                                <span className="font-bold text-white">
                                  {n.votes}/{latestVoteResult.totalVoters} ({n.votePct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded bg-slate-950 overflow-hidden">
                                <div
                                  className={`h-full rounded ${n.isWinner ? 'bg-emerald-500' : 'bg-slate-600'}`}
                                  style={{ width: `${n.votePct}%` }}
                                />
                              </div>
                              {n.partyBreakdown.length > 1 && (
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  Ally Split:{' '}
                                  {n.partyBreakdown.map((pb) => `${pb.partyShortName}: ${pb.votes}`).join(' · ')}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(state.internalVoteHistory || []).length > 0 && (
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold text-white">Past Internal Voting Verdicts</h4>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                    {(state.internalVoteHistory || []).map((v) => (
                      <div key={v.id} className="py-1.5 border-b border-slate-800/70 flex flex-wrap justify-between gap-2">
                        <span className="text-slate-200">{v.summary}</span>
                        <span className="text-slate-400 tabular-nums">Day {v.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : mode === 'loans' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Available Party Treasury</div>
                  <div className="text-xl font-extrabold text-emerald-400 mt-0.5">₹{playerParty.treasuryCr} Cr</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Outstanding Debt / Cap</div>
                  <div className="text-xl font-extrabold text-amber-400 mt-0.5">₹{totalDebtCr} / 280 Cr</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Daily EMI Auto-Deduction</div>
                  <div className="text-xl font-extrabold text-rose-400 mt-0.5">₹{totalDailyEmiCr} Cr/day</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Active Credit Lines</div>
                  <div className="text-xl font-extrabold text-sky-400 mt-0.5">
                    {(state.loans || []).filter((l) => l.status === 'active').length} / 4
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(Object.values(LOAN_PACKAGES)).map((pkg) => {
                  const totalRepay = Number((pkg.principalCr * (1 + pkg.interestRatePct / 100)).toFixed(1));
                  const dailyEmi = Number((totalRepay / pkg.tenureDays).toFixed(2));
                  const canTake =
                    playerParty.publicTrust >= pkg.minTrust &&
                    totalDebtCr + pkg.principalCr <= 280 &&
                    (state.loans || []).filter((l) => l.status === 'active').length < 4;
                  return (
                    <div key={pkg.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-emerald-400">{pkg.lenderName}</div>
                        <div className="text-2xl font-extrabold text-white tabular-nums">+₹{pkg.principalCr} Cr</div>
                        <p className="text-xs text-slate-300 leading-relaxed">{pkg.description}</p>
                        <div className="text-[11px] text-slate-400 tabular-nums pt-1">
                          Interest: {pkg.interestRatePct}% · Total Repayable: ₹{totalRepay} Cr · EMI ₹{dailyEmi} Cr/day ({pkg.tenureDays}d) · Min Trust {pkg.minTrust}%
                        </div>
                      </div>
                      <button
                        onClick={() => handleTakeLoan(pkg.id)}
                        disabled={!canTake}
                        className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Borrow ₹{pkg.principalCr} Cr Now
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-white">Active &amp; Past Loan Accounts</h3>
                {(state.loans || []).length === 0 ? (
                  <div className="text-xs text-slate-400">
                    No loans taken yet. Borrow working capital above whenever you need extra campaign, infrastructure, or coalition funds.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(state.loans || []).map((loan) => (
                      <div
                        key={loan.id}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">
                            {loan.lenderName}{' '}
                            <span className={loan.status === 'repaid' ? 'text-emerald-400' : 'text-amber-400'}>
                              ({loan.status === 'repaid' ? 'REPAID' : 'ACTIVE'})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            Borrowed ₹{loan.principalCr} Cr on Day {loan.takenDay} · Remaining: ₹{loan.remainingCr} Cr · EMI ₹{loan.dailyInstallmentCr} Cr/day ({loan.daysRemaining}d left)
                          </div>
                        </div>
                        {loan.status === 'active' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleRepayLoan(loan.id, false)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                            >
                              Pay 5x EMI
                            </button>
                            <button
                              onClick={() => handleRepayLoan(loan.id, true)}
                              disabled={playerParty.treasuryCr < loan.remainingCr}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                            >
                              Settle Full (₹{loan.remainingCr} Cr)
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : mode === 'infra' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Party Civic Treasury</div>
                  <div className="text-xl font-extrabold text-amber-400 mt-0.5">₹{playerParty.treasuryCr} Cr</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">State Capital Budget</div>
                  <div className="text-xl font-extrabold text-emerald-400 mt-0.5">
                    ₹{state.stateGovernment.stateBudgetCr.toLocaleString()} Cr
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">BMC Municipal Budget</div>
                  <div className="text-xl font-extrabold text-pink-400 mt-0.5">
                    ₹{state.municipalGovernment.municipalBudgetCr.toLocaleString()} Cr
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-xs text-slate-400">Mumbai Civic Average</div>
                  <div className="text-xl font-extrabold text-sky-400 mt-0.5">
                    {Math.round(
                      Object.values(state.municipalGovernment.civicScores).reduce((a, b) => a + b, 0) /
                        Math.max(1, Object.values(state.municipalGovernment.civicScores).length)
                    )}
                    /100
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap gap-3 text-xs tabular-nums">
                {BMC_CIVIC_ISSUES.map((issue) => (
                  <div key={issue} className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">{issue}: </span>
                    <span className="font-bold text-white">{state.municipalGovernment.civicScores[issue] || 55}/100</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(state.infrastructureProjects || []).map((proj) => {
                  const stagePartyCost = Number((proj.partyCoFundCr * 0.5).toFixed(1));
                  const stageGovtCost = Math.round(proj.stateCostCr * 0.5);
                  const isDone = proj.status === 'completed';
                  const isWorking = proj.status === 'under_construction';
                  return (
                    <div
                      key={proj.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        isDone
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : isWorking
                          ? 'bg-amber-950/15 border-amber-500/40'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-slate-400">
                            {proj.category} · {proj.districtFocus} ({proj.regionFocus})
                          </div>
                          <h4 className="text-sm font-bold text-white mt-0.5">{proj.name}</h4>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isWorking
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {isDone ? 'OPERATIONAL IN 3D' : isWorking ? 'BUILDING 50%' : 'PLANNED'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{proj.description}</p>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>3D Construction Progress</span>
                          <span>{proj.progressPct}%</span>
                        </div>
                        <div className="h-2 rounded bg-slate-950 overflow-hidden border border-slate-800">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isDone ? 'bg-emerald-500' : isWorking ? 'bg-amber-500' : 'bg-slate-700'
                            }`}
                            style={{ width: `${proj.progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-[11px] text-emerald-300 font-medium tabular-nums">
                        Impact: +{proj.issueBoostAmount} {proj.civicIssueBoost} · +{proj.regionalSwingBoost} {proj.regionFocus} Swing · +{proj.trustBoost}% Trust
                        {proj.id === 'it_industrial_hub' ? ' · +₹12 Cr Revenue Dividend' : ''}
                      </div>

                      {!isDone ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => handleInfraAction(proj.id, 'party_fund')}
                            className="flex-1 min-w-[155px] px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            {isWorking ? 'Inaugurate via Party Cell' : 'Start via Party Cell'} (₹{stagePartyCost} Cr)
                          </button>
                          <button
                            onClick={() => handleInfraAction(proj.id, 'govt_budget')}
                            disabled={!govtFormed}
                            title={
                              govtFormed
                                ? 'Spend State or BMC Capital Budget'
                                : 'Form State CM or BMC Mayor government to unlock Govt Capital Budget'
                            }
                            className="flex-1 min-w-[155px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                          >
                            {isWorking ? 'Complete via Govt' : 'Sanction Govt'} (₹{stageGovtCost.toLocaleString()} Cr)
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 pt-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Active Landmark Built &amp; Running in 3D Mumbai
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : mode === 'winners' ? (
            <div className="space-y-5">
              {/* House Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5 p-1 bg-slate-900 rounded-lg border border-slate-800">
                  {(
                    [
                      { id: 'vidhan_sabha', label: 'Vidhan Sabha (MLAs)' },
                      { id: 'lok_sabha', label: 'Lok Sabha (MPs)' },
                      { id: 'bmc', label: 'BMC (Corporators)' },
                      { id: 'municipal_corp', label: 'Municipal Corp' },
                      { id: 'municipal_council', label: 'Municipal Council' },
                    ] as { id: ElectionType; label: string }[]
                  ).map((ht) => {
                    const count = getHouseWinnersDirectory(state, ht.id).length;
                    return (
                      <button
                        key={ht.id}
                        onClick={() => {
                          setWinnersHouseTab(ht.id);
                          setWinnersPartyFilter('ALL');
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          winnersHouseTab === ht.id
                            ? 'bg-indigo-500 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {ht.label} ({count > 0 ? count : 'Pending'})
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-slate-400">
                  Persists until next election of this house · Keeps exact leader names across party splits &amp; switches
                </div>
              </div>

              {houseWinnersList.length === 0 ? (
                <div className="p-8 rounded-xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
                  <Users className="w-8 h-8 text-indigo-400 mx-auto" />
                  <h3 className="text-base font-bold text-white">
                    No {winnersHouseTab.replace('_', ' ').toUpperCase()} Winners Recorded Yet
                  </h3>
                  <p className="text-xs text-slate-400 max-w-lg mx-auto">
                    Complete an election for this house in Campaign &amp; Counting to populate every sitting{' '}
                    {winnersHouseTab === 'lok_sabha' ? 'MP' : winnersHouseTab === 'vidhan_sabha' ? 'MLA' : 'Corporator'} here until the next election.
                  </p>
                </div>
              ) : (
                <>
                  {/* Live House Tally Strip (including Split Parties!) */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white">
                        Live House Strength ({houseWinnersList.length} Total · Majority {getMajorityMark(houseWinnersList.length)})
                      </span>
                      <span className="text-slate-400">
                        Click a party badge to filter · Switched/Split members tracked live
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {houseWinnersPartyTally.map(([pid, cnt]) => {
                        const p = state.parties[pid];
                        const isSplit = pid.startsWith('split_');
                        const selected = winnersPartyFilter === pid;
                        return (
                          <button
                            key={pid}
                            onClick={() => setWinnersPartyFilter(selected ? 'ALL' : pid)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                : isSplit
                                ? 'bg-amber-950/35 border-amber-500/40 text-amber-200 hover:bg-amber-900/40'
                                : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-700'
                            }`}
                          >
                            {p && <PartySymbolIcon symbolId={p.symbolId} color={p.primaryColor} size={16} />}
                            <span className="font-semibold">{p?.shortName || pid}</span>
                            <span className="font-bold tabular-nums text-amber-300">{cnt}</span>
                            {isSplit && (
                              <span className="text-[10px] px-1 rounded bg-amber-500/20 text-amber-300">SPLIT</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search exact MLA/MP name, constituency, district, or party..."
                        value={winnersSearch}
                        onChange={(e) => setWinnersSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                      />
                    </div>
                    <select
                      value={winnersPartyFilter}
                      onChange={(e) => setWinnersPartyFilter(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                    >
                      <option value="ALL">All Parties ({houseWinnersList.length})</option>
                      {houseWinnersPartyTally.map(([pid, cnt]) => (
                        <option key={pid} value={pid}>
                          {state.parties[pid]?.name || pid} ({cnt})
                        </option>
                      ))}
                    </select>
                    <label className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={winnersOnlySwitched}
                        onChange={(e) => setWinnersOnlySwitched(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      Split / Switched Party Only (
                      {houseWinnersList.filter((w) => w.originalPartyId !== w.currentPartyId).length})
                    </label>
                  </div>

                  {/* Winners List */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredHouseWinners.slice(0, 90).map((w) => {
                      const currParty = state.parties[w.currentPartyId];
                      const origParty = state.parties[w.originalPartyId];
                      const pol = state.politicians[w.politicianId];
                      const changedParty = w.originalPartyId !== w.currentPartyId;
                      const isSplitFaction = w.currentPartyId.startsWith('split_');
                      const isMine = w.currentPartyId === state.playerPartyId;
                      const antiPoach = !isMine ? isPartyAlliedAntiPoaching(state, w.currentPartyId) : { blocked: false };
                      return (
                        <div
                          key={`${w.electionType}_${w.constituencyId}`}
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                            isMine
                              ? 'bg-emerald-950/20 border-emerald-700/40'
                              : changedParty
                              ? 'bg-amber-950/15 border-amber-600/40'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {pol ? (
                              <PoliticianPortrait
                                politician={pol}
                                partyColor={currParty?.primaryColor}
                                size={42}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-white shrink-0">
                                {w.politicianName.charAt(0)}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-sm font-bold text-white truncate">{w.politicianName}</span>
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold shrink-0">
                                  {w.houseRole}
                                </span>
                              </div>
                              <div className="text-xs text-slate-300 truncate">
                                {w.constituencyName} · {w.district}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                {currParty && (
                                  <PartySymbolIcon
                                    symbolId={currParty.symbolId}
                                    color={currParty.primaryColor}
                                    size={16}
                                  />
                                )}
                                <span className="text-xs font-semibold text-amber-300 truncate">
                                  {currParty?.name || w.currentPartyId}
                                </span>
                              </div>
                            </div>
                          </div>

                          {changedParty && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-500/35 text-[11px] text-amber-200 flex items-center gap-1.5">
                              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="truncate">
                                {isSplitFaction ? 'Party Split' : 'Switched'}: Elected as{' '}
                                <strong>{origParty?.shortName || w.originalPartyId}</strong> → Now{' '}
                                <strong>{currParty?.shortName || w.currentPartyId}</strong>
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 tabular-nums">
                            <span>
                              {w.votes.toLocaleString()} votes ({w.votePct}%) · +{w.margin.toLocaleString()}
                            </span>
                            {!isMine && (
                              antiPoach.blocked ? (
                                <span className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-300 font-semibold">
                                  Ally Pact
                                </span>
                              ) : (
                                <button
                                  onClick={() => handlePoachWinner(w.constituencyId, false, winnersHouseTab)}
                                  className="px-2 py-1 rounded bg-sky-600/30 hover:bg-sky-600/50 text-sky-200 font-semibold cursor-pointer"
                                >
                                  Offer Switch
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredHouseWinners.length > 90 && (
                    <div className="text-center text-xs text-slate-400">
                      Showing first 90 of {filteredHouseWinners.length} matching winners — refine search or party filter above.
                    </div>
                  )}
                </>
              )}
            </div>
          ) : mode === 'poach' ? (
            !poachElectionType ? (
              <div className="p-8 rounded-xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
                <h3 className="text-base font-bold text-white">Complete Live Election Counting First</h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Finish all 20 rounds of Vidhan Sabha, Lok Sabha, or BMC live counting to negotiate with winning Independents and rival winners to join {playerParty.shortName} and raise your seat count.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">
                      {playerParty.shortName} Seat Count ({poachElectionType.replace('_', ' ').toUpperCase()})
                    </div>
                    <div className="text-2xl font-extrabold text-amber-400 mt-0.5">
                      {playerPoachSeats} / {poachTotalSeats} (Majority {poachMajorityMark})
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-400">Available Party Treasury</div>
                      <div className="text-2xl font-extrabold text-emerald-400 mt-0.5">₹{playerParty.treasuryCr} Cr</div>
                    </div>
                    <button
                      onClick={() => setMode('loans')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      + Loan
                    </button>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-400">Switchable Rival / Ind Winners</div>
                      <div className="text-2xl font-extrabold text-sky-400 mt-0.5">{switchableWinners.length}</div>
                    </div>
                    <button
                      onClick={() => {
                        setWinnersHouseTab(poachElectionType);
                        setMode('winners');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      View All Winners
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search winning candidate, constituency, district..."
                      value={poachSearch}
                      onChange={(e) => setPoachSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                  </div>
                  <select
                    value={poachPartyFilter}
                    onChange={(e) => setPoachPartyFilter(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white"
                  >
                    <option value="ALL">All Non-Player Winning Parties</option>
                    {Object.values(state.parties)
                      .filter((p) => p.id !== state.playerPartyId && (poachTally[p.id] || 0) > 0)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortName} ({poachTally[p.id] || 0} won)
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {switchableWinners.slice(0, 60).map((w) => (
                    <div
                      key={w.constituencyId}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                        w.blockedByAlliance
                          ? 'bg-slate-900/60 border-rose-700/40'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PoliticianPortrait politician={w.politician} partyColor={w.currentParty.primaryColor} size={44} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-white truncate">{w.politician.fullName}</span>
                              <PartySymbolIcon symbolId={w.currentParty.symbolId} color={w.currentParty.primaryColor} size={18} />
                            </div>
                            <div className="text-xs text-slate-300 truncate">
                              Current Party: {w.currentParty.shortName} · Won {w.constituencyName}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {w.district} · Margin +{w.margin.toLocaleString()} · Loyalty {w.politician.loyalty}
                            </div>
                          </div>
                        </div>
                        {w.blockedByAlliance && (
                          <span className="px-2 py-0.5 rounded bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold shrink-0 flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" />
                            Ally Protected
                          </span>
                        )}
                      </div>

                      {w.blockedByAlliance ? (
                        <div className="pt-2 border-t border-slate-800 text-[11px] text-rose-300">
                          Alliance Anti-Poaching Pact active with {w.currentParty.shortName}. Dissolve the alliance first to poach their elected winners.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                          <button
                            onClick={() => handlePoachWinner(w.constituencyId, false, poachElectionType)}
                            disabled={playerParty.treasuryCr < w.baseCostCr}
                            className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                          >
                            Buy / Sign Deal (₹{w.baseCostCr} Cr)
                          </button>
                          <button
                            onClick={() => handlePoachWinner(w.constituencyId, true, poachElectionType)}
                            disabled={playerParty.treasuryCr < w.costWithPostCr}
                            className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Assure Post + Switch (₹{w.costWithPostCr} Cr)
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {(state.poachedWinners || []).length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <h4 className="text-xs font-bold text-white">Recent Acquired Winners</h4>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                      {(state.poachedWinners || []).map((pw) => (
                        <div key={pw.id} className="flex items-center justify-between py-1 border-b border-slate-800/70">
                          <span className="text-slate-200">
                            {pw.politicianName} ({pw.constituencyName}) switched from{' '}
                            {state.parties[pw.fromPartyId]?.shortName || pw.fromPartyId}
                          </span>
                          <span className="text-amber-400 font-semibold tabular-nums">
                            ₹{pw.costCr} Cr{pw.promisedCabinetPost ? ' · Post Assured' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : mode === 'state' ? (
            !hasVsResults ? (
              <div className="p-8 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
                <h3 className="text-base font-bold text-white">Vidhan Sabha Election Pending</h3>
                <p className="text-xs text-slate-400">
                  Complete the 288-seat Maharashtra Vidhan Sabha live counting first to unlock Governor invitation, Floor Test, CM appointment, and Cabinet allocation.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {state.stateGovernment.noConfidenceActive && (
                  <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase text-rose-300">
                        No-Confidence Motion Active in Vidhan Bhavan
                      </div>
                      <p className="text-xs text-rose-100 mt-0.5">
                        {state.stateGovernment.noConfidenceReason ||
                          'Opposition filed a No-Confidence Motion testing your 145/288 majority.'}
                      </p>
                    </div>
                    <button
                      onClick={handleResolveNoConfidence}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Defend No-Confidence Vote (288 MLAs)
                    </button>
                  </div>
                )}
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white">2. Select Chief Minister &amp; Deputy CMs</h3>
                        <p className="text-xs text-slate-400">
                          Pick directly or hold a 3-Candidate Internal Party / Coalition Secret Ballot Vote.
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setVotePositionId('chief_minister');
                          setNomineeIds([]);
                          setMode('voting');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Vote className="w-3.5 h-3.5" />
                        Hold 3-Candidate CM Vote
                      </button>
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
            <div className="p-8 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-4">
              <div className="flex flex-wrap justify-center gap-2">
                {(
                  [
                    { id: 'bmc', label: `BMC (${state.constituencies.bmc.length})` },
                    { id: 'municipal_corp', label: `Municipal Corp (${state.constituencies.municipal_corp.length})` },
                    { id: 'municipal_council', label: `Municipal Council (${state.constituencies.municipal_council.length})` },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setCivicBodyType(b.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      civicBodyType === b.id ? 'bg-pink-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <h3 className="text-base font-bold text-white">
                {civicBodyType.replace('_', ' ').toUpperCase()} Municipal Election Pending
              </h3>
              <p className="text-xs text-slate-400">
                Run live counting for the {bmcTotal}-ward {civicBodyType.replace('_', ' ')} election first to convene the corporator Mayor / Council President vote and Standing Committee allocation.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'bmc', label: `BMC (${state.constituencies.bmc.length} Wards)` },
                    { id: 'municipal_corp', label: `Municipal Corp (${state.constituencies.municipal_corp.length} Wards)` },
                    { id: 'municipal_council', label: `Municipal Council (${state.constituencies.municipal_council.length} Wards)` },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setCivicBodyType(b.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      civicBodyType === b.id ? 'bg-pink-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Mayoral Support & Corporator Vote */}
              <div className="lg:col-span-5 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    {civicBodyType === 'municipal_council' ? 'Council President Vote' : 'Corporator Mayoral Vote'}
                  </h3>
                  <span
                    className={`text-xs font-mono-tabular font-bold ${
                      bmcCoalitionSeats >= bmcMajority ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {bmcCoalitionSeats} / {bmcMajority} majority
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
                  <button
                    onClick={() => {
                      setVotePositionId('bmc_mayor');
                      setNomineeIds([]);
                      setMode('voting');
                    }}
                    className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Vote className="w-3.5 h-3.5" />
                    Hold 3-Candidate Secret Ballot for Mayor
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
