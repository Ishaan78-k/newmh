import React from 'react';
import { AlertOctagon, RotateCcw, ShieldAlert, UserCheck } from 'lucide-react';
import { GameState } from '../types/game';

interface ForcedResignationModalProps {
  state: GameState;
  onAppointCaretaker: () => void;
  onReturnToTitle: () => void;
}

const OFFENSE_LABELS: Record<string, string> = {
  car_accident: 'VIP Convoy Vehicular Accident',
  street_assault: 'Public Street Assault / Fighting',
  excessive_force: 'Excessive Force Controversy',
};

export const ForcedResignationModal: React.FC<ForcedResignationModalProps> = ({
  state,
  onAppointCaretaker,
  onReturnToTitle,
}) => {
  const cCase = state.criminalCase;
  if (!cCase || !cCase.forcedResigned) return null;

  const party = state.parties[state.playerPartyId];
  const successor = Object.values(state.politicians)
    .filter((p) => p.partyId === state.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active')
    .sort((a, b) => b.leadership - a.leadership)[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-950 border-2 border-rose-500/80 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-400 shrink-0">
            <AlertOctagon className="w-7 h-7" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Breaking: Criminal Case &amp; Citizen Protests
            </div>
            <h2 className="text-xl font-extrabold text-white mt-0.5">
              FORCED RESIGNATION ACCEPTED
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Street protests outside Mumbai civic landmarks forced your immediate resignation from Party Leadership and public office.
            </p>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400 font-medium">Offense Registered</span>
            <span className="font-bold text-rose-300">
              {OFFENSE_LABELS[cCase.offenseType] || 'Criminal Offense'}
            </span>
          </div>
          <div className="text-sm font-bold text-white">{cCase.title}</div>
          <p className="text-slate-300 leading-relaxed">{cCase.resignedSummary || cCase.description}</p>
          <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-slate-400">Public Trust: </span>
              <span className="font-bold text-rose-400">{party?.publicTrust ?? 0}%</span>
            </div>
            <div>
              <span className="text-slate-400">Next Election Swing: </span>
              <span className="font-bold text-rose-400">{state.nextElectionSwingPenalty ?? 0} pts</span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {successor && (
            <button
              onClick={onAppointCaretaker}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <UserCheck className="w-4 h-4" />
              Step Down &amp; Hand Over Party to {successor.fullName}
            </button>
          )}

          <button
            onClick={onReturnToTitle}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-rose-400" />
            Accept Resignation &amp; Exit to Main Menu
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Tip: Drive safely around pedestrians and avoid street fights to retain public trust and government power.</span>
        </div>
      </div>
    </div>
  );
};
