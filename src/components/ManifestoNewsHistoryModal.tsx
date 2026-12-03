import React, { useState } from 'react';
import { BookOpen, History, Newspaper, PlayCircle, Sparkles, Users, X } from 'lucide-react';
import { resolvePartyEvent, startNewElectionCycle } from '../engine/simulation';
import { soundEngine } from '../engine/audio';
import { CivicIssue, ElectionType, GameState } from '../types/game';

interface ManifestoNewsHistoryModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onClose: () => void;
}

const MANIFESTO_AREAS: { key: string; label: string }[] = [
  { key: 'Roads', label: 'Roads & Expressways' },
  { key: 'Housing', label: 'Affordable Housing & Redevelopment' },
  { key: 'Employment', label: 'Youth Employment & Startups' },
  { key: 'Education', label: 'Schools & Technical Education' },
  { key: 'Healthcare', label: 'Public Healthcare & Hospitals' },
  { key: 'Agriculture', label: 'Agriculture, MSP & Irrigation' },
  { key: 'Infrastructure', label: 'Metro, Ports & Energy Infrastructure' },
  { key: 'Water', label: 'Clean Water Supply & Rivers' },
  { key: 'Public Transport', label: 'BEST, Suburban Rail & Buses' },
];

export const ManifestoNewsHistoryModal: React.FC<ManifestoNewsHistoryModalProps> = ({
  state,
  onUpdateState,
  onClose,
}) => {
  const [tab, setTab] = useState<'news' | 'manifesto' | 'relationships' | 'history'>('news');
  const [newPromise, setNewPromise] = useState('');

  const playerParty = state.parties[state.playerPartyId];

  const handlePriorityChange = (key: string, val: number) => {
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      (next.manifesto.priorities as Record<string, number>)[key] = val;
      return next;
    });
  };

  const handleAddPromise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromise.trim()) return;
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      next.manifesto.keyPromises.push(newPromise.trim());
      return next;
    });
    setNewPromise('');
  };

  const handlePublishManifesto = () => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      next.manifesto.published = true;
      next.parties[next.playerPartyId].publicTrust = Math.min(99, next.parties[next.playerPartyId].publicTrust + 3.5);
      next.news.unshift({
        id: `news_man_${Date.now()}`,
        day: next.day,
        category: 'CAMPAIGN',
        headline: `${next.parties[next.playerPartyId].shortName} releases "${next.manifesto.title}"`,
        summary: `Manifesto prioritizes ${Object.entries(next.manifesto.priorities)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k]) => k)
          .join(', ')}. (Fictional Simulation)`,
        isFictionalDisclaimer: true,
      });
      return next;
    }, 'Party Manifesto published across Maharashtra (+3.5% trust)!');
  };

  const handleResolvePartyEvt = (id: string, choiceIdx: number) => {
    soundEngine.playClick();
    onUpdateState((prev) => resolvePartyEvent(prev, id, choiceIdx), 'Party HQ decision recorded.');
  };

  const handleStartCycle = (type: ElectionType) => {
    soundEngine.playBroadcastChime();
    onUpdateState((prev) => startNewElectionCycle(prev, type), `New ${type.replace('_', ' ')} election cycle started!`);
    onClose();
  };

  const keyLeaders = Object.values(state.politicians)
    .filter((p) => p.id !== 'pol_player_president')
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 28);

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[94dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Manifesto, Newsroom, Relationships & Election History</h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              All headlines and events represent fictional simulation scenarios generated inside Maharashtra Rajniti 3D.
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-900/40 flex flex-nowrap sm:flex-wrap overflow-x-auto gap-1.5 shrink-0">
          {[
            { id: 'news', label: 'Newsroom & Party Events', icon: Newspaper },
            { id: 'manifesto', label: 'Party Manifesto', icon: BookOpen },
            { id: 'relationships', label: 'Political Relationships', icon: Users },
            { id: 'history', label: 'Election History & Next Cycle', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'news' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-sm font-bold text-white">Maharashtra Political News Wire (Fictional)</h3>
                <div className="space-y-2.5">
                  {state.news.map((item) => (
                    <div key={item.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-amber-400 font-semibold">
                        <span>{item.category}</span>
                        <span className="tabular-nums text-slate-400">Day {item.day}</span>
                      </div>
                      <div className="text-sm font-bold text-white">{item.headline}</div>
                      <p className="text-xs text-slate-300">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Internal Party Events & Challenges</h3>
                {state.partyEvents.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-xs text-slate-400">
                    No active faction disputes or party events at the moment. Events arise dynamically during campaigns.
                  </div>
                ) : (
                  state.partyEvents.map((evt) => (
                    <div key={evt.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                      <div className="text-xs font-bold text-amber-300">{evt.title}</div>
                      <p className="text-xs text-slate-300">{evt.description}</p>
                      {evt.resolved ? (
                        <div className="text-xs font-semibold text-emerald-400">Resolved</div>
                      ) : (
                        <div className="space-y-1.5">
                          {evt.choices.map((c, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleResolvePartyEvt(evt.id, idx)}
                              className="w-full text-left p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs text-slate-100 cursor-pointer"
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'manifesto' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 p-4 rounded-xl border border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-white">{state.manifesto.title}</h3>
                  <p className="text-xs text-slate-400">
                    Set policy priority weights (1–10) across 9 Maharashtra development sectors.
                  </p>
                </div>
                <button
                  onClick={handlePublishManifesto}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {state.manifesto.published ? 'Update Published Manifesto' : 'Publish Manifesto'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MANIFESTO_AREAS.map((area) => {
                  const val = (state.manifesto.priorities as Record<string, number>)[area.key] ?? 7;
                  return (
                    <div key={area.key} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-white">{area.label}</span>
                        <span className="font-mono-tabular text-amber-400 font-bold">{val}/10</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={val}
                        onChange={(e) => handlePriorityChange(area.key as CivicIssue, Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-white">Key Manifesto Pledges</h4>
                <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-5">
                  {state.manifesto.keyPromises.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                <form onSubmit={handleAddPromise} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Add a custom Maharashtra policy promise..."
                    value={newPromise}
                    onChange={(e) => setNewPromise(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    Add Pledge
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'relationships' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {keyLeaders.map((pol) => {
                const p = state.parties[pol.partyId];
                return (
                  <div key={pol.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{pol.fullName}</span>
                      <span className="text-[11px] font-semibold" style={{ color: p?.primaryColor }}>
                        {p?.shortName}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {pol.position} · {pol.district}
                    </div>
                    <div className="space-y-1 text-[11px] tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Relation with {playerParty.shortName} Chief</span>
                        <span className={pol.relationshipWithPlayer >= 50 ? 'text-emerald-400' : 'text-rose-400'}>
                          {pol.relationshipWithPlayer}/100
                        </span>
                      </div>
                      <div className="h-1.5 rounded bg-slate-950 overflow-hidden">
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${Math.max(5, Math.min(100, pol.relationshipWithPlayer))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-6">
              {/* Public Order & Next-Election Impact Tracker */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Public Order Decisions &amp; Next-Election Swing Impact</h3>
                    <p className="text-xs text-slate-400">
                      Police lathi charges clear streets fast but anger voters; peaceful talks build goodwill for the next election.
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs tabular-nums">
                    <span className="text-slate-400">Active Next-Election Modifier: </span>
                    <span
                      className={`font-bold ${
                        (state.nextElectionSwingPenalty ?? 0) < 0
                          ? 'text-rose-400'
                          : (state.nextElectionSwingPenalty ?? 0) > 0
                          ? 'text-emerald-400'
                          : 'text-slate-200'
                      }`}
                    >
                      {(state.nextElectionSwingPenalty ?? 0) > 0
                        ? `+${state.nextElectionSwingPenalty} pts`
                        : `${state.nextElectionSwingPenalty ?? 0} pts`}
                    </span>
                  </div>
                </div>

                {(state.publicOrderHistory || []).length === 0 ? (
                  <div className="text-xs text-slate-400">
                    No police crackdowns or protest settlements recorded yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(state.publicOrderHistory || []).map((rec) => (
                      <div
                        key={rec.id}
                        className={`p-3 rounded-lg border text-xs space-y-1 ${
                          rec.decision === 'lathi_charge'
                            ? 'bg-rose-950/30 border-rose-700/50'
                            : rec.decision === 'military_protection'
                            ? 'bg-lime-950/25 border-lime-700/45'
                            : 'bg-emerald-950/25 border-emerald-700/40'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span
                            className={
                              rec.decision === 'lathi_charge'
                                ? 'text-rose-300'
                                : rec.decision === 'military_protection'
                                ? 'text-lime-300'
                                : 'text-emerald-300'
                            }
                          >
                            {rec.decision === 'lathi_charge'
                              ? 'Police Lathi Charge'
                              : rec.decision === 'military_protection'
                              ? 'Military Protection Escort'
                              : 'Peaceful Dialogue'}{' '}
                            (Day {rec.day})
                          </span>
                          <span className="tabular-nums">
                            {rec.nextElectionImpact > 0 ? `+${rec.nextElectionImpact}` : rec.nextElectionImpact} Poll Pts
                          </span>
                        </div>
                        <div className="text-white font-semibold">{rec.title}</div>
                        <p className="text-slate-300 text-[11px]">{rec.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Launch Next Maharashtra Election Cycle</h3>
                  <p className="text-xs text-slate-400">
                    Transition to the next Assembly, Parliamentary, or BMC Municipal election while preserving party, leaders, alliances, and history.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleStartCycle('vidhan_sabha')}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Vidhan Sabha (288)
                  </button>
                  <button
                    onClick={() => handleStartCycle('lok_sabha')}
                    className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Lok Sabha (48)
                  </button>
                  <button
                    onClick={() => handleStartCycle('bmc')}
                    className="px-3.5 py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    BMC ({state.constituencies.bmc.length} Wards)
                  </button>
                </div>
              </div>

              {state.electionHistory.length === 0 ? (
                <div className="p-8 rounded-xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
                  No completed elections recorded yet. Finish counting in any election to archive results permanently.
                </div>
              ) : (
                <div className="space-y-3">
                  {state.electionHistory.map((h) => (
                    <div key={h.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">
                          Cycle #{h.cycleNumber} ({h.year}) — {h.summary}
                        </span>
                        <span className="text-xs text-amber-400 font-mono-tabular">
                          {h.chiefMinisterName ? `CM: ${h.chiefMinisterName}` : h.mayorName ? `Mayor: ${h.mayorName}` : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-300 tabular-nums">
                        {Object.entries(h.seatResults)
                          .filter(([, s]) => s > 0)
                          .sort((a, b) => b[1] - a[1])
                          .map(([pid, s]) => (
                            <span key={pid}>
                              {state.parties[pid]?.shortName}: <strong>{s}</strong> ({h.voteSharePct[pid]}%)
                            </span>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
