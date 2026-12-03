import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Coffee,
  Handshake,
  PhoneCall,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { getUnhappySeniorLeaders } from '../engine/simulation';
import { GameState, Politician } from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

interface LeaderVisitModalProps {
  state: GameState;
  onSummonLeader: (politician: Politician) => void;
  onResolveConversation: (
    politicianId: string,
    choiceId: 'grant_support' | 'assure_post' | 'tea_consultation' | 'reprimand'
  ) => void;
  onDismissVisitor: () => void;
  onClose: () => void;
}

export const LeaderVisitModal: React.FC<LeaderVisitModalProps> = ({
  state,
  onSummonLeader,
  onResolveConversation,
  onDismissVisitor,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unhappy'>('all');

  const party = state.parties[state.playerPartyId];
  const unhappyLeaders = useMemo(() => getUnhappySeniorLeaders(state), [state]);
  const unhappySet = useMemo(() => new Set(unhappyLeaders.map((u) => u.id)), [unhappyLeaders]);

  const visitingPol = state.visitingLeader ? state.politicians[state.visitingLeader.politicianId] : null;
  const isArrived = state.visitingLeader?.status === 'arrived' && Boolean(visitingPol);

  const partyLeaders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(state.politicians)
      .filter((p) => {
        if (p.partyId !== state.playerPartyId || p.id === 'pol_player_president' || p.status !== 'active') {
          return false;
        }
        if (filterMode === 'unhappy' && !unhappySet.has(p.id)) return false;
        if (!q) return true;
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aUnhappy = unhappySet.has(a.id) ? 1 : 0;
        const bUnhappy = unhappySet.has(b.id) ? 1 : 0;
        if (aUnhappy !== bUnhappy) return bUnhappy - aUnhappy;
        return b.popularity + b.leadership - (a.popularity + a.leadership);
      });
  }, [state.politicians, state.playerPartyId, search, filterMode, unhappySet]);

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[94dvh] sm:max-h-[88vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950">
          <div className="flex items-center gap-3 min-w-0">
            <PartySymbolIcon symbolId={party.symbolId} color={party.primaryColor} size={32} />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white truncate">
                {isArrived && visitingPol
                  ? `In-Person Meeting: ${visitingPol.fullName}`
                  : `Call Any ${party.shortName} Leader for One-on-One Talks`}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {isArrived
                  ? 'Arrived in their vehicle — discuss grievances, loyalty & Maharashtra strategy.'
                  : 'Summon any party leader — their car drives to your location or Living Bungalow!'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Split Risk / Party Unity Banner */}
          {unhappyLeaders.length >= 2 && (
            <div className="p-3.5 rounded-xl bg-rose-950/85 border border-rose-500/60 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-rose-200 uppercase tracking-wide">
                  Senior Leader Rebellion Risk ({unhappyLeaders.length} Unhappy Leaders!)
                </div>
                <p className="text-rose-100/90 leading-relaxed">
                  If 3 or more senior leaders turn disgruntled at once, they can break away and split {party.shortName} into a rival faction (like a Shiv Sena-style party split). Call &amp; win them back!
                </p>
              </div>
            </div>
          )}

          {isArrived && visitingPol ? (
            <div className="space-y-4">
              {/* Arrived Leader Profile Card */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <PoliticianPortrait politician={visitingPol} size={68} />
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base sm:text-lg font-bold text-white">{visitingPol.fullName}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-semibold text-amber-300">
                      {visitingPol.position}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] text-slate-300">
                      {visitingPol.district}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    <div className="bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Loyalty: </span>
                      <span
                        className={`font-bold ${
                          visitingPol.loyalty < 45
                            ? 'text-rose-400'
                            : visitingPol.loyalty < 65
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {visitingPol.loyalty}%
                      </span>
                    </div>
                    <div className="bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Rapport: </span>
                      <span
                        className={`font-bold ${
                          visitingPol.relationshipWithPlayer < 0 ? 'text-rose-400' : 'text-sky-300'
                        }`}
                      >
                        {visitingPol.relationshipWithPlayer}
                      </span>
                    </div>
                    <div className="bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Popularity: </span>
                      <span className="font-bold text-white">{visitingPol.popularity}</span>
                    </div>
                    <div className="bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Clout: </span>
                      <span className="font-bold text-white">{visitingPol.localInfluence}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Leader Statement */}
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700 text-xs sm:text-sm text-slate-100 leading-relaxed">
                <div className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-1">
                  {visitingPol.fullName} says:
                </div>
                {unhappySet.has(visitingPol.id)
                  ? `"President, thank you for calling me personally. Honestly, workers in ${visitingPol.district} are restless and several senior colleagues are discussing a breakaway move if our concerns aren't addressed. What is your assurance?"`
                  : `"Jai Maharashtra, President! I drove right over on your call. Our ${visitingPol.district} booths are ready for mobilization — let me know how we should coordinate next."`}
              </div>

              {/* Dialogue Choices */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => onResolveConversation(visitingPol.id, 'grant_support')}
                  className="text-left p-3.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/50 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-emerald-300">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Approve ₹2.5 Cr District Package
                    </span>
                    <span className="text-[11px] text-emerald-200">+24 Loyalty</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Fund local booths in {visitingPol.district}, clear grievances &amp; boost assembly strength.
                  </p>
                </button>

                <button
                  onClick={() => onResolveConversation(visitingPol.id, 'assure_post')}
                  className="text-left p-3.5 rounded-xl bg-sky-950/70 hover:bg-sky-900/80 border border-sky-600/50 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-sky-300">
                    <span className="flex items-center gap-1.5">
                      <Handshake className="w-4 h-4" />
                      Assure Key Post &amp; Priority Ticket
                    </span>
                    <span className="text-[11px] text-sky-200">+14 Loyalty</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Elevate organizational standing &amp; calm faction anxiety at zero treasury cost.
                  </p>
                </button>

                <button
                  onClick={() => onResolveConversation(visitingPol.id, 'tea_consultation')}
                  className="text-left p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Coffee className="w-4 h-4" />
                      Warm Chai &amp; Unity Consultation
                    </span>
                    <span className="text-[11px] text-amber-200">+9 Loyalty</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Friendly personal dialogue to strengthen rapport &amp; public image (+0.5% Trust).
                  </p>
                </button>

                <button
                  onClick={() => onResolveConversation(visitingPol.id, 'reprimand')}
                  className="text-left p-3.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-600/50 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-rose-300">
                    <span className="flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      Sternly Reprimand &amp; Reject Demands
                    </span>
                    <span className="text-[11px] text-rose-200">Split Risk!</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Enforce hard authority. If 3+ senior leaders turn unhappy, they will split the party!
                  </p>
                </button>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  onClick={onDismissVisitor}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Conclude &amp; Send Car Back
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Search & Filter Row */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search leader name, district, or role..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setFilterMode('all')}
                    className={`flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      filterMode === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    All ({partyLeaders.length})
                  </button>
                  <button
                    onClick={() => setFilterMode('unhappy')}
                    className={`flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      filterMode === 'unhappy'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-800 text-rose-300 border border-rose-800/40'
                    }`}
                  >
                    Unhappy ({unhappyLeaders.length})
                  </button>
                </div>
              </div>

              {state.visitingLeader?.status === 'arriving' && (
                <div className="p-3 rounded-xl bg-sky-950/70 border border-sky-500/50 text-xs text-sky-200 flex items-center gap-2.5">
                  <Car className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>
                    {state.politicians[state.visitingLeader.politicianId]?.fullName || 'Summoned Leader'} is currently driving over to meet you in 3D! Close this menu or wait outside/inside your Bungalow.
                  </span>
                </div>
              )}

              {/* Leader List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {partyLeaders.slice(0, 60).map((pol) => {
                  const isUnhappy = unhappySet.has(pol.id);
                  return (
                    <div
                      key={pol.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        isUnhappy
                          ? 'bg-rose-950/35 border-rose-600/50'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PoliticianPortrait politician={pol} size={44} />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-white truncate flex items-center gap-1.5">
                            {pol.fullName}
                            {isUnhappy && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] text-white font-bold uppercase shrink-0">
                                Unhappy
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {pol.position} · {pol.district}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span className={pol.loyalty < 45 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                              Loyalty {pol.loyalty}%
                            </span>
                            <span>Pop {pol.popularity}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => onSummonLeader(pol)}
                        className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        Call
                      </button>
                    </div>
                  );
                })}
                {partyLeaders.length === 0 && (
                  <div className="col-span-full py-10 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <UserCheck className="w-6 h-6 text-slate-600" />
                    No matching leaders found in your party.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
