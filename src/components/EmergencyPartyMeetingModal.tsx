import React, { useMemo, useState } from 'react';
import { Building, Gavel, Home, Users, X } from 'lucide-react';
import {
  EmergencyMeetingChoiceId,
  getDissatisfactionThresholdTier,
  getDissatisfiedRepresentatives,
  openEmergencyPartyMeeting,
  resolveEmergencyPartyMeeting,
} from '../engine/politicalCrisis';
import { soundEngine } from '../engine/audio';
import { GameState } from '../types/game';
import { PoliticianPortrait } from './PartyVisuals';

interface EmergencyPartyMeetingModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onResolveNoConfidence: () => void;
  onClose: () => void;
}

const CHOICES: Array<{
  id: EmergencyMeetingChoiceId;
  label: string;
  effectHint: string;
  danger?: boolean;
}> = [
  {
    id: 'compromise',
    label: '1. Agree to Policy Compromise',
    effectHint: 'Softens unpopular directives (+22 Satisfaction, +15 Loyalty, stabilizes Govt).',
  },
  {
    id: 'reshuffle_ministries',
    label: '2. Reshuffle Cabinet Ministries',
    effectHint: 'Reassigns 4 Cabinet/MoS portfolios to top ambitious dissidents.',
  },
  {
    id: 'increase_funds',
    label: '3. Increase Constituency Funds',
    effectHint: 'Allocates ₹14 Cr development grants across rebel segments.',
  },
  {
    id: 'promise_leadership',
    label: '4. Promise Leadership & Whip Positions',
    effectHint: 'Offers Board chairmanships, party posts & DyCM committee seats.',
  },
  {
    id: 'private_discussion',
    label: '5. Hold 1-on-1 Private Discussion',
    effectHint: 'Quietly rebuilds personal trust (+16 Trust, +14 Relationship) at zero treasury cost.',
  },
  {
    id: 'reject_demands',
    label: '6. Reject Demands (Hard Line)',
    effectHint: 'WARNING: Triggers immediate resignations, opposition defections & No-Confidence Motion!',
    danger: true,
  },
];

export const EmergencyPartyMeetingModal: React.FC<EmergencyPartyMeetingModalProps> = ({
  state,
  onUpdateState,
  onResolveNoConfidence,
  onClose,
}) => {
  const [outcomeNote, setOutcomeNote] = useState<string | null>(
    state.dissatisfiedMeeting?.lastOutcome || null
  );

  const dissatisfied = useMemo(() => getDissatisfiedRepresentatives(state), [state]);
  const tier = useMemo(
    () => getDissatisfactionThresholdTier(dissatisfied.length),
    [dissatisfied.length]
  );

  const venue = state.dissatisfiedMeeting?.meetingLocation || 'residence';
  const keyDemands = state.dissatisfiedMeeting?.keyDemands || [
    'Cabinet & MoS portfolio reshuffle for sidelined MLAs/MPs',
    'Constituency road, water & irrigation development grants',
    'Consultative voice before tax hikes & candidate ticket decisions',
  ];

  const handleSwitchVenue = (loc: 'residence' | 'party_hq') => {
    soundEngine.playClick();
    onUpdateState(
      (prev) => openEmergencyPartyMeeting(prev, loc),
      `Convened Party Summit in 3D ${loc === 'residence' ? 'Living Bungalow' : 'Party HQ'}.`
    );
  };

  const handleChoice = (choiceId: EmergencyMeetingChoiceId) => {
    if (choiceId === 'reject_demands') {
      soundEngine.playGavel();
    } else {
      soundEngine.playStamp();
    }
    onUpdateState((prev) => {
      const res = resolveEmergencyPartyMeeting(prev, choiceId);
      setOutcomeNote(res.summary);
      return res.nextState;
    });
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/92 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[92dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Users className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Dissatisfied MLA &amp; MP Emergency Party Meeting
              </h2>
              <p className="text-xs text-slate-400 tabular-nums truncate">
                {tier.label} · Venue: {venue === 'residence' ? 'CM Living Bungalow' : 'Party HQ Hall'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 bg-slate-900 rounded-lg border border-slate-800">
              <button
                onClick={() => handleSwitchVenue('residence')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  venue === 'residence' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                Residence
              </button>
              <button
                onClick={() => handleSwitchVenue('party_hq')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  venue === 'party_hq' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                Party HQ
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Threshold Progress Strip */}
        <div className="px-4 sm:px-6 py-3 bg-slate-900/60 border-b border-slate-800 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-slate-300">
              Rebellion Thresholds: 5 Tension · 10 Disagreements · 15 Warning · 20+ Party Crisis
            </span>
            <span className="font-bold text-amber-300">{dissatisfied.length} / 20+ Unhappy Lawmakers</span>
          </div>
          <div className="h-2 rounded bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                dissatisfied.length >= 20
                  ? 'bg-rose-600'
                  : dissatisfied.length >= 10
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, (dissatisfied.length / 25) * 100)}%` }}
            />
          </div>
        </div>

        {outcomeNote && (
          <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{outcomeNote}</span>
            {state.stateGovernment.noConfidenceActive && (
              <button
                onClick={onResolveNoConfidence}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Gavel className="w-3.5 h-3.5" />
                Face No-Confidence Vote Now
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Attendee Lawmakers */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-amber-300">
                Key Caucus Demands Presented
              </h3>
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {keyDemands.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400 tabular-nums">
                Attending Dissatisfied MLAs &amp; MPs ({dissatisfied.length})
              </div>
              {dissatisfied.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 text-center">
                  No party MLAs or MPs are currently dissatisfied below threshold. Caucus discipline is stable.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[46vh] overflow-y-auto pr-1">
                  {dissatisfied.map((pol) => (
                    <div
                      key={pol.id}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5"
                    >
                      <PoliticianPortrait
                        politician={pol}
                        partyColor={state.parties[pol.partyId]?.primaryColor}
                        size={38}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">
                          {pol.fullName} ({pol.houseRole || 'MLA'})
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {pol.district} · Seeks: {pol.demandsMinistry || 'Constituency Grant'}
                        </div>
                        <div className="text-[10px] text-amber-300 tabular-nums mt-0.5">
                          Sat {pol.satisfaction ?? 50} · Loy {pol.loyalty} · Amb {pol.ambition ?? 65}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: 6 Negotiation Choices */}
          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-white">Leadership Negotiation Options</h3>
            <p className="text-xs text-slate-400">
              Decide how to resolve the caucus rebellion. Offering compromises, portfolios, or grants stabilizes seats; hardline rejection drives defections and triggers a Vidhan Bhavan No-Confidence Motion.
            </p>
            <div className="space-y-2.5 pt-1">
              {CHOICES.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => handleChoice(ch.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    ch.danger
                      ? 'bg-rose-950/35 hover:bg-rose-950/60 border-rose-700/60'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-800 hover:border-amber-500/60'
                  }`}
                >
                  <div className={`text-xs font-bold ${ch.danger ? 'text-rose-300' : 'text-white'}`}>
                    {ch.label}
                  </div>
                  <div className="text-[11px] text-slate-300 leading-snug">{ch.effectHint}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
