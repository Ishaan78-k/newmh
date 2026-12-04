import React, { useState } from 'react';
import {
  FileWarning,
  Flag,
  Gavel,
  Handshake,
  Landmark,
  Megaphone,
  Mic,
  Radio,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createDefaultOppositionMode,
  OppositionActionId,
  performOppositionAction,
} from '../engine/politicalCrisis';
import { soundEngine } from '../engine/audio';
import { ElectionType, GameState } from '../types/game';

interface OppositionHqModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onLaunchComebackElection: (electionType: ElectionType) => void;
  onClose: () => void;
}

const OPP_ACTIONS: Array<{
  id: OppositionActionId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'question_government',
    label: 'Question Government (Question Hour)',
    desc: 'Cross-examine treasury ministers on inflation & pending tenders (+5 Momentum, +1.5% Trust).',
    icon: Gavel,
  },
  {
    id: 'attend_session',
    label: 'Lead Legislative Session Debate',
    desc: 'Coordinate Shadow Cabinet floor speeches in Vidhan Bhavan (+8 Shadow Readiness).',
    icon: Landmark,
  },
  {
    id: 'organize_protest',
    label: 'Organize Peaceful Jan Morcha',
    desc: 'Stage peaceful Azad Maidan rally criticizing govt failures (+8 Momentum, +1.5 Poll Swing).',
    icon: Megaphone,
  },
  {
    id: 'press_conference',
    label: 'Hold Mumbai Press Room Briefing',
    desc: 'Release audit findings to TV & print journalists (+6 Momentum, +2% Trust).',
    icon: Mic,
  },
  {
    id: 'criticize_policy',
    label: 'Publish Policy White Paper',
    desc: 'Counter unpopular taxes & cost overruns (+5 Momentum, +1.2 Poll Swing).',
    icon: FileWarning,
  },
  {
    id: 'raise_constituency_issue',
    label: 'Raise Constituency Issues',
    desc: 'Champion water, crop dues & civic drainage motions (+1.8% Trust).',
    icon: Flag,
  },
  {
    id: 'recruit_member',
    label: 'Recruit Political Members',
    desc: 'Induct disillusioned district leaders & youth cadres (+7 Momentum).',
    icon: UserPlus,
  },
  {
    id: 'build_coalition',
    label: 'Build United Opposition Front',
    desc: 'Align seat-sharing coordination with rival blocs (+10 Shadow Readiness, +1.8 Poll Swing).',
    icon: Handshake,
  },
];

export const OppositionHqModal: React.FC<OppositionHqModalProps> = ({
  state,
  onUpdateState,
  onLaunchComebackElection,
  onClose,
}) => {
  const [notice, setNotice] = useState<string | null>(
    state.oppositionMode?.lastActionSummary || null
  );
  const opp = state.oppositionMode || createDefaultOppositionMode();
  const party = state.parties[state.playerPartyId];

  const handleAction = (act: OppositionActionId) => {
    soundEngine.playClick();
    onUpdateState((prev) => {
      const res = performOppositionAction(prev, act);
      setNotice(res.summary);
      return res.nextState;
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/92 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[92dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Radio className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Opposition Headquarters &amp; Shadow Cabinet Command
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Leader of Opposition: {opp.leaderOfOppositionName} · Opposing: {opp.rulingPartyName} · Rebuild public trust to win the next election!
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {notice && (
          <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-sky-200 flex items-center justify-between gap-2 shrink-0">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Opposition Momentum</div>
              <div className="text-2xl font-extrabold text-amber-400 mt-0.5">{opp.momentumScore} / 100</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Shadow Cabinet Readiness</div>
              <div className="text-2xl font-extrabold text-sky-400 mt-0.5">{opp.shadowCabinetReadiness}%</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Public Approval ({party?.shortName})</div>
              <div className="text-2xl font-extrabold text-emerald-400 mt-0.5">{party?.publicTrust ?? 0}%</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Questions / Morchas / Press</div>
              <div className="text-lg font-bold text-white mt-1">
                {opp.questionsAsked} · {opp.protestsOrganized} · {opp.pressConferencesHeld}
              </div>
            </div>
          </div>

          {/* Inline tally metadata */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums px-1">
            <span>Constituency Motions: <strong className="text-white">{opp.constituencyIssuesRaised}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Recruits: <strong className="text-white">{opp.membersRecruited}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Coalition Allies: <strong className="text-white">{opp.coalitionAlliesBuilt}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Next Election Swing Modifier: <strong className="text-emerald-400">{state.nextElectionSwingPenalty >= 0 ? `+${state.nextElectionSwingPenalty}` : state.nextElectionSwingPenalty}</strong></span>
          </div>

          {/* 8 Opposition Operations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {OPP_ACTIONS.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.id}
                  onClick={() => handleAction(a.id)}
                  className="p-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/60 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Icon className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{a.label}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{a.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Return Election Trigger */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Launch Comeback Election Cycle</h3>
                <p className="text-xs text-slate-400">
                  When ready to challenge the ruling party at the ballot box, open any Maharashtra election cycle and win back power!
                </p>
              </div>
              <span className="text-xs font-semibold text-amber-300 tabular-nums">
                Treasury ₹{party?.treasuryCr ?? 0} Cr
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'vidhan_sabha', label: 'Vidhan Sabha (288)' },
                  { id: 'bmc', label: `BMC (${state.constituencies.bmc.length})` },
                  { id: 'municipal_corp', label: `Municipal Corp (${state.constituencies.municipal_corp.length})` },
                  { id: 'municipal_council', label: `Municipal Council (${state.constituencies.municipal_council.length})` },
                  { id: 'lok_sabha', label: 'Lok Sabha (48)' },
                ] as { id: ElectionType; label: string }[]
              ).map((et) => (
                <button
                  key={et.id}
                  onClick={() => onLaunchComebackElection(et.id)}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Contest {et.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
