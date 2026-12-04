import React, { useState } from 'react';
import {
  FileText,
  Gavel,
  MapPin,
  PhoneCall,
  Plus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import {
  executePoliceCommissionerCommand,
  handleCorruptionPoliticalStance,
  triggerFreshCorruptionCase,
} from '../engine/politicalCrisis';
import { soundEngine } from '../engine/audio';
import { CorruptionCase, GameState } from '../types/game';

interface CorruptionInvestigationModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onVisitScene3D: (caseId: string) => void;
  onExecuteArrest3D?: (activeCase: CorruptionCase) => void;
  onClose: () => void;
}

export const CorruptionInvestigationModal: React.FC<CorruptionInvestigationModalProps> = ({
  state,
  onUpdateState,
  onVisitScene3D,
  onExecuteArrest3D,
  onClose,
}) => {
  const cases = state.corruptionCases || [];
  const [selectedId, setSelectedId] = useState<string>(cases[0]?.id || '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeCase: CorruptionCase | null =
    cases.find((c) => c.id === selectedId) || cases[0] || null;

  const handlePoliceCommand = (
    cmd:
      | 'call_commissioner'
      | 'order_lawful_investigation'
      | 'request_immediate_investigation'
      | 'request_arrest'
      | 'request_report'
  ) => {
    if (!activeCase) return;
    soundEngine.playClick();
    const canTrigger3DArrest =
      cmd === 'request_arrest' &&
      activeCase.status !== 'arrested' &&
      activeCase.legalThresholdMet &&
      activeCase.evidenceLevel >= 65;

    if (canTrigger3DArrest) {
      soundEngine.playGavel();
    }

    onUpdateState((prev) => {
      const res = executePoliceCommissionerCommand(prev, activeCase.id, cmd);
      setFeedback(res.summary);
      return res.nextState;
    });

    if (canTrigger3DArrest && onExecuteArrest3D) {
      onExecuteArrest3D(activeCase);
    }
  };

  const handlePoliticalStance = (
    stance: 'protect_politician' | 'support_independent_inquiry'
  ) => {
    if (!activeCase) return;
    soundEngine.playGavel();
    onUpdateState((prev) => {
      const res = handleCorruptionPoliticalStance(prev, activeCase.id, stance);
      setFeedback(res.summary);
      return res.nextState;
    });
  };

  const handleTriggerNewCase = () => {
    soundEngine.playStamp();
    onUpdateState((prev) => {
      const next = triggerFreshCorruptionCase(prev);
      const newest = next.corruptionCases[0];
      if (newest) setSelectedId(newest.id);
      setFeedback('New Anti-Corruption Bureau dossier opened.');
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/92 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[92dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Scale className="w-5 h-5 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                MLA &amp; MP Corruption Dossiers — Police Commissioner Console
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Inspect corruption scenes in 3D, direct lawful investigations, and enforce legal arrest thresholds (≥65/100 evidence).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerNewCase}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Dossier
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{feedback}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Split Dossiers + Console */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Case List */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-400 tabular-nums">
              Active &amp; Reported Cases ({cases.length})
            </div>
            <div className="space-y-2 max-h-[64vh] overflow-y-auto pr-1">
              {cases.map((c) => {
                const selected = activeCase?.id === c.id;
                const party = state.parties[c.partyId];
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      selected
                        ? 'bg-slate-800 border-amber-500'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-amber-300 uppercase">{c.status.replace('_', ' ')}</span>
                      <span className="text-slate-400 tabular-nums">Evidence {c.evidenceLevel}/100</span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {c.politicianName} ({party?.shortName || c.partyId} {c.houseRole})
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {c.title} · ₹{c.amountCr} Cr
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Case Details & Actions */}
          <div className="lg:col-span-8 space-y-4">
            {!activeCase ? (
              <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                No active corruption dossiers. Click New Dossier above to inspect a complaint.
              </div>
            ) : (
              <>
                <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-amber-400 font-semibold">
                        {activeCase.houseRole} {activeCase.politicianName} · {activeCase.district} ({activeCase.constituencyName})
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">{activeCase.title}</h3>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs text-slate-400">Alleged Value</div>
                      <div className="text-lg font-bold text-rose-400">₹{activeCase.amountCr} Cr</div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{activeCase.description}</p>

                  {/* Evidence Bar with 65 threshold marker */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-slate-300">
                        Admissible Evidence Level (65/100 required for court-backed Arrest)
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          activeCase.legalThresholdMet ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {activeCase.evidenceLevel} / 100 {activeCase.legalThresholdMet ? '· ARREST READY' : '· INSUFFICIENT'}
                      </span>
                    </div>
                    <div className="relative h-3 rounded bg-slate-950 border border-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeCase.legalThresholdMet ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${activeCase.evidenceLevel}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white"
                        style={{ left: '65%' }}
                        title="Legal Arrest Threshold: 65/100"
                      />
                    </div>
                  </div>

                  {activeCase.lastActionNote && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200">
                      {activeCase.lastActionNote}
                    </div>
                  )}
                </div>

                {/* OPTION A: VISIT 3D LOCATION */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white">A. Visit Politician&apos;s Constituency Office in 3D</div>
                    <div className="text-[11px] text-slate-400">
                      Teleports you to MLA/MP Office where DCP Investigators, citizens, accused reps &amp; camera crews are gathered.
                    </div>
                  </div>
                  <button
                    onClick={() => onVisitScene3D(activeCase.id)}
                    className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {activeCase.visitedSceneIn3D ? 'Revisit 3D Scene' : 'Visit Scene in 3D (+14 Evidence)'}
                  </button>
                </div>

                {/* OPTION B: POLICE COMMISSIONER CONSOLE */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Siren className="w-4 h-4 text-sky-400" />
                      B. Police Commissioner Direct Line &amp; Legal Warrant Desk
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {activeCase.legalThresholdMet
                        ? 'Legal warrant criteria satisfied'
                        : 'Illegal arrests blocked below 65 evidence'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    <button
                      onClick={() => handlePoliceCommand('call_commissioner')}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-sky-400" />
                      Call Police Commissioner
                    </button>
                    <button
                      onClick={() => handlePoliceCommand('order_lawful_investigation')}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5 text-emerald-400" />
                      Order Lawful Probe (+25)
                    </button>
                    <button
                      onClick={() => handlePoliceCommand('request_immediate_investigation')}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      Fast-Track Raid (+34)
                    </button>
                    <button
                      onClick={() => handlePoliceCommand('request_report')}
                      className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-300" />
                      Request Report (+18)
                    </button>
                    <button
                      onClick={() => handlePoliceCommand('request_arrest')}
                      disabled={activeCase.status === 'arrested'}
                      className={`sm:col-span-2 px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        activeCase.status === 'arrested'
                          ? 'bg-slate-800 text-slate-400'
                          : activeCase.legalThresholdMet
                          ? 'bg-rose-600 hover:bg-rose-500 text-white'
                          : 'bg-slate-950 border border-rose-700/60 text-rose-300 hover:bg-rose-950/40'
                      }`}
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      {activeCase.status === 'arrested'
                        ? 'Accused Arrested & Suspended'
                        : activeCase.legalThresholdMet
                        ? 'Execute Lawful Arrest Warrant'
                        : `Attempt Arrest (Requires ≥65 Evidence · Currently ${activeCase.evidenceLevel})`}
                    </button>
                  </div>
                </div>

                {/* OPTION C: POLITICAL CONSEQUENCE DECISION */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="text-xs font-bold text-white">C. Party Leadership Stance</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => handlePoliticalStance('support_independent_inquiry')}
                      className="p-3 rounded-xl bg-emerald-950/35 hover:bg-emerald-950/60 border border-emerald-700/60 text-left cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Support Independent Inquiry
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Boosts Public Trust (+4%) &amp; +2.5 Poll Swing, though accused&apos;s loyalists protest outside MLA Office.
                      </div>
                    </button>
                    <button
                      onClick={() => handlePoliticalStance('protect_politician')}
                      className="p-3 rounded-xl bg-rose-950/35 hover:bg-rose-950/60 border border-rose-700/60 text-left cursor-pointer space-y-1"
                    >
                      <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4" />
                        Shield Politician (Interfere)
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Triggers whistleblower leak, Media criticism, investigation risk &amp; Residence protests (-8.5% Trust)!
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
