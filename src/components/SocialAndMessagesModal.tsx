import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Hash,
  Heart,
  Mail,
  MessageCircle,
  Repeat2,
  Send,
  Sparkles,
  TrendingUp,
  UserMinus,
  X,
} from 'lucide-react';
import {
  appointLeaderToPartyPost,
  publishPlayerSocialPost,
  repostSocialPost,
  resolveCandidateGrievance,
  toggleLikeSocialPost,
} from '../engine/simulation';
import { soundEngine } from '../engine/audio';
import { GameState, PartyPosition } from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

interface SocialAndMessagesModalProps {
  state: GameState;
  initialTab?: 'messages' | 'social';
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onClose: () => void;
}

export const SocialAndMessagesModal: React.FC<SocialAndMessagesModalProps> = ({
  state,
  initialTab = 'messages',
  onUpdateState,
  onClose,
}) => {
  const [tab, setTab] = useState<'messages' | 'social'>(initialTab);
  const [showHistory, setShowHistory] = useState(false);
  const messages = state.candidateMessages || [];
  const socialFeed = state.socialFeed || [];
  const unreadMessages = useMemo(() => messages.filter((m) => m.status === 'unread'), [messages]);
  const handledMessages = useMemo(() => messages.filter((m) => m.status !== 'unread'), [messages]);
  const visibleMessages = showHistory ? handledMessages : unreadMessages;
  const [selectedMsgId, setSelectedMsgId] = useState<string>(unreadMessages[0]?.id || '');
  const [customPostText, setCustomPostText] = useState('');

  useEffect(() => {
    if (!visibleMessages.some((m) => m.id === selectedMsgId)) {
      setSelectedMsgId(visibleMessages[0]?.id || '');
    }
  }, [visibleMessages, selectedMsgId]);

  const unreadCount = unreadMessages.length;
  const selectedMsg = visibleMessages.find((m) => m.id === selectedMsgId) || visibleMessages[0] || null;
  const selectedPolitician = selectedMsg ? state.politicians[selectedMsg.politicianId] : undefined;
  const playerParty = state.parties[state.playerPartyId];

  const trendingTags = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const post of socialFeed) {
      for (const tag of post.hashtags) {
        counts[tag] = (counts[tag] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [socialFeed]);

  const defectionsCount = messages.filter((m) => m.status === 'rejected_defected').length;

  const handleResolveOption = (messageId: string, optionId: string) => {
    const res = resolveCandidateGrievance(state, messageId, optionId);
    if (res.agreed) {
      soundEngine.playStamp();
    } else {
      soundEngine.playWhistle();
    }
    onUpdateState(() => res.nextState, res.summary);
  };

  const handleAppointBigPostFromMsg = (politicianId: string, post: PartyPosition) => {
    soundEngine.playStamp();
    const res = appointLeaderToPartyPost(state, politicianId, post);
    onUpdateState(() => res.nextState, res.summary);
  };

  const handlePublishCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPostText.trim()) return;
    soundEngine.playBroadcastChime();
    const res = publishPlayerSocialPost(state, 'custom', customPostText.trim());
    onUpdateState(() => res.nextState, res.summary);
    setCustomPostText('');
  };

  const handleQuickPost = (theme: 'development' | 'outreach' | 'youth' | 'opposition') => {
    soundEngine.playBroadcastChime();
    const res = publishPlayerSocialPost(state, theme);
    onUpdateState(() => res.nextState, res.summary);
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/90 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[94dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Candidate Messages &amp; Maharashtra Social Media</h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Resolve unhappy candidates&apos; demands before they resign &amp; defect, and shape public opinion on social media.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('messages')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                tab === 'messages' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Mail className="w-4 h-4" />
              Candidate Messages
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                  {unreadCount} Urgent
                </span>
              )}
            </button>
            <button
              onClick={() => setTab('social')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                tab === 'social' ? 'bg-sky-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              JanataPulse Social Feed ({socialFeed.length})
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div>
              <span className="text-slate-400">Funds: </span>
              <span className="font-bold text-emerald-400">₹{playerParty.treasuryCr} Cr</span>
            </div>
            <div>
              <span className="text-slate-400">Trust: </span>
              <span className="font-bold text-amber-400">{playerParty.publicTrust}%</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {tab === 'messages' ? (
            <div className="space-y-4">
              {/* New vs Past History Filter Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowHistory(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      !showHistory
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    New Messages ({unreadMessages.length})
                  </button>
                  {handledMessages.length > 0 && (
                    <button
                      onClick={() => setShowHistory(true)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        showHistory
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      Past Handled ({handledMessages.length})
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  {showHistory
                    ? 'Viewing already resolved messages'
                    : 'Resolved messages clear automatically so only new alerts stay here'}
                </span>
              </div>

              {visibleMessages.length === 0 ? (
                <div className="p-8 sm:p-10 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-2">
                  <Mail className="w-8 h-8 text-emerald-400 mx-auto" />
                  <h3 className="text-base font-bold text-white">
                    {showHistory ? 'No Past Messages Yet' : 'All New Candidate Messages Handled'}
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {showHistory
                      ? 'Handled grievances and defections will be archived here.'
                      : 'No pending new grievances right now. Whenever a candidate raises a new concern, it will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 h-full">
                  {/* Left Column: Inbox List (Only Unread/New unless History toggled) */}
                  <div className="lg:col-span-5 space-y-2 max-h-[34vh] lg:max-h-[62vh] overflow-y-auto pr-1">
                    {visibleMessages.map((m) => {
                      const isSelected = selectedMsg?.id === m.id;
                      const pol = state.politicians[m.politicianId];
                      return (
                        <button
                          key={m.id}
                          onClick={() => setSelectedMsgId(m.id)}
                          className={`w-full text-left p-3 rounded-xl border space-y-1 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-slate-900 border-amber-500'
                              : 'bg-slate-900/60 border-slate-800 hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">{m.senderName}</span>
                            {m.status === 'unread' ? (
                              m.messageType === 'appreciation' ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold shrink-0">
                                  HAPPY
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold shrink-0">
                                  NEW
                                </span>
                              )
                            ) : m.status === 'resolved_stayed' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-[10px] font-semibold shrink-0">
                                Agreed &amp; Stayed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-600/40 text-[10px] font-semibold shrink-0">
                                Resigned &amp; Defected
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-amber-300 font-semibold truncate">{m.subject}</div>
                          <div className="text-[11px] text-slate-400 flex items-center justify-between">
                            <span>
                              {pol?.position || m.senderPosition} · {m.district}
                            </span>
                            <span className="tabular-nums">Day {m.day}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Column: Selected Message & Solution Options */}
                  <div className="lg:col-span-7">
                  {selectedMsg && (
                    <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800">
                        <div className="flex items-center gap-3">
                          {selectedPolitician && (
                            <PoliticianPortrait
                              politician={selectedPolitician}
                              partyColor={state.parties[selectedPolitician.partyId]?.primaryColor}
                              size={52}
                            />
                          )}
                          <div>
                            <h3 className="text-base font-bold text-white">{selectedMsg.senderName}</h3>
                            <div className="text-xs text-slate-400">
                              {selectedPolitician?.position || selectedMsg.senderPosition} · {selectedMsg.district} ·{' '}
                              <span className="text-amber-300 font-semibold">
                                {state.parties[selectedPolitician?.partyId || state.playerPartyId]?.shortName}
                              </span>
                            </div>
                            {selectedPolitician && (
                              <div className="text-[11px] text-slate-300 mt-1 tabular-nums">
                                Loyalty {selectedPolitician.loyalty}% · Popularity {selectedPolitician.popularity} ·
                                Influence {selectedPolitician.localInfluence}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-[11px] px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
                          Trigger: {selectedMsg.triggerReason}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                          {selectedMsg.subject}
                        </div>
                        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 leading-relaxed">
                          &ldquo;{selectedMsg.messageText}&rdquo;
                        </div>
                      </div>

                      {selectedMsg.status === 'unread' ? (
                        selectedMsg.messageType === 'appreciation' ? (
                          <div className="space-y-3">
                            <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-2">
                              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 text-emerald-400" />
                                Appreciation &amp; Loyalty Note
                              </div>
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                {selectedMsg.grantedPost && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-semibold">
                                    New Post: {selectedMsg.grantedPost}
                                  </span>
                                )}
                                {selectedMsg.deniedTicketConstituency && (
                                  <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-200">
                                    Earlier Denied Ticket: {selectedMsg.deniedTicketConstituency}
                                  </span>
                                )}
                              </div>
                            </div>
                            {selectedMsg.options.map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => handleResolveOption(selectedMsg.id, opt.id)}
                                className="w-full text-left p-3.5 rounded-xl border bg-emerald-950/35 hover:bg-emerald-900/50 border-emerald-500/50 transition-colors cursor-pointer space-y-1"
                              >
                                <div className="text-xs font-bold text-emerald-200">{opt.label}</div>
                                <p className="text-[11px] text-emerald-100/80">{opt.description}</p>
                              </button>
                            ))}
                          </div>
                        ) : (
                        <div className="space-y-3">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-amber-400" />
                            Choose Solution (Warning: If they disagree, they will resign &amp; join a different party!)
                          </div>
                          {selectedMsg.options.map((opt) => {
                            const cannotAfford = opt.costCr > 0 && playerParty.treasuryCr < opt.costCr;
                            return (
                              <button
                                key={opt.id}
                                disabled={cannotAfford}
                                onClick={() => handleResolveOption(selectedMsg.id, opt.id)}
                                className={`w-full text-left p-3.5 rounded-xl border space-y-1 transition-colors ${
                                  cannotAfford
                                    ? 'bg-slate-950/40 border-slate-800 opacity-50 cursor-not-allowed'
                                    : opt.acceptProbability === 0
                                    ? 'bg-rose-950/35 hover:bg-rose-950/60 border-rose-700/50 cursor-pointer'
                                    : 'bg-slate-950 hover:bg-slate-800 border-slate-700 hover:border-amber-500/60 cursor-pointer'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-white">{opt.label}</span>
                                  <span
                                    className={`text-[11px] font-semibold tabular-nums ${
                                      opt.acceptProbability >= 0.9
                                        ? 'text-emerald-400'
                                        : opt.acceptProbability > 0
                                        ? 'text-amber-300'
                                        : 'text-rose-400'
                                    }`}
                                  >
                                    {opt.acceptProbability >= 0.9
                                      ? 'High Agreement Chance'
                                      : opt.acceptProbability > 0
                                      ? 'Risk of Refusal'
                                      : 'Guaranteed Resignation'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300">{opt.description}</p>
                              </button>
                            );
                          })}

                          {/* Elevate to Big Party Post Option */}
                          {selectedPolitician && selectedPolitician.partyId === state.playerPartyId && (
                            <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/35 space-y-2">
                              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                                <Award className="w-4 h-4 text-amber-400" />
                                Or Pacify by Appointing Big Party Post (Zero Funds · Sends Thank-You Note)
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(
                                  [
                                    'Spokesperson',
                                    'Chief Spokesperson',
                                    'General Secretary',
                                    'State Vice President',
                                    'Campaign Chief',
                                  ] as PartyPosition[]
                                ).map((post) => (
                                  <button
                                    key={post}
                                    onClick={() => handleAppointBigPostFromMsg(selectedMsg.politicianId, post)}
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/40 text-amber-200 text-[11px] font-semibold cursor-pointer transition-colors"
                                  >
                                    Make {post}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        )
                      ) : selectedMsg.status === 'resolved_stayed' ? (
                        <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-600/50 flex items-start gap-3">
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-sm font-bold text-emerald-200">Dispute Resolved — Leader Stayed</div>
                            <p className="text-xs text-emerald-100/90 mt-0.5">{selectedMsg.resolutionSummary}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-600/60 flex items-start gap-3">
                          <UserMinus className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                          <div className="space-y-1.5">
                            <div className="text-sm font-bold text-rose-200">
                              Resigned &amp; Joined Rival Party!
                            </div>
                            <p className="text-xs text-rose-100/90">{selectedMsg.resolutionSummary}</p>
                            {selectedMsg.defectedToPartyId && state.parties[selectedMsg.defectedToPartyId] && (
                              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-xs text-white mt-1">
                                <PartySymbolIcon
                                  symbolId={state.parties[selectedMsg.defectedToPartyId].symbolId}
                                  color={state.parties[selectedMsg.defectedToPartyId].primaryColor}
                                  size={18}
                                />
                                <span>
                                  Now campaigning for{' '}
                                  <strong>{state.parties[selectedMsg.defectedToPartyId].name}</strong>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Main Social Timeline */}
              <div className="lg:col-span-8 space-y-4">
                {/* Composer Card */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-300">
                      Post as @{playerParty.shortName}President (Official Handle)
                    </span>
                    <span className="text-[11px] text-slate-400">Digital Outreach boosts Public Trust</span>
                  </div>

                  <form onSubmit={handlePublishCustom} className="flex gap-2">
                    <input
                      type="text"
                      value={customPostText}
                      onChange={(e) => setCustomPostText(e.target.value)}
                      placeholder={`Share ${playerParty.shortName}'s message to Maharashtra voters (₹0.8 Cr boost)...`}
                      className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={!customPostText.trim() || playerParty.treasuryCr < 0.8}
                      className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Post (₹0.8 Cr)
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleQuickPost('outreach')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-600/40 text-[11px] font-semibold text-emerald-200 cursor-pointer"
                    >
                      Public Outreach &amp; Clarification (₹1.5 Cr · +2% Trust)
                    </button>
                    <button
                      onClick={() => handleQuickPost('development')}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Infra &amp; Water Record (₹0.8 Cr)
                    </button>
                    <button
                      onClick={() => handleQuickPost('youth')}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Youth &amp; Startup Jobs (₹0.8 Cr)
                    </button>
                    <button
                      onClick={() => handleQuickPost('opposition')}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      Challenge Opposition (₹0.8 Cr)
                    </button>
                  </div>
                </div>

                {/* Social Posts List */}
                <div className="space-y-3">
                  {socialFeed.map((post) => {
                    const postParty = post.partyId ? state.parties[post.partyId] : undefined;
                    return (
                      <div
                        key={post.id}
                        className={`p-4 rounded-xl border space-y-2.5 ${
                          post.authorType === 'defector'
                            ? 'bg-rose-950/25 border-rose-700/50'
                            : post.authorType === 'player_party'
                            ? 'bg-sky-950/20 border-sky-700/40'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {postParty ? (
                              <PartySymbolIcon
                                symbolId={postParty.symbolId}
                                color={postParty.primaryColor}
                                size={30}
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-200">
                                {post.authorName.charAt(0)}
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white">{post.authorName}</span>
                                <span className="text-[11px] text-slate-400">{post.handle}</span>
                                {post.authorType === 'defector' && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                                    DEFECTED
                                  </span>
                                )}
                                {post.authorType === 'player_party' && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-600/30 text-sky-300 text-[10px] font-semibold">
                                    Official
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">Day {post.day} · Maharashtra</div>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                              post.sentiment === 'positive'
                                ? 'bg-emerald-950 text-emerald-300'
                                : post.sentiment === 'critical'
                                ? 'bg-rose-950 text-rose-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {post.sentiment === 'positive'
                              ? 'Supportive'
                              : post.sentiment === 'critical'
                              ? 'Backlash'
                              : 'Analysis'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-100 leading-relaxed">{post.content}</p>

                        <div className="flex flex-wrap gap-1.5">
                          {post.hashtags.map((tag, i) => (
                            <span key={i} className="text-[11px] text-sky-400 font-medium">
                              {tag}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-6 pt-1 text-xs text-slate-400 tabular-nums">
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              onUpdateState((prev) => toggleLikeSocialPost(prev, post.id));
                            }}
                            className={`flex items-center gap-1.5 cursor-pointer ${
                              post.likedByPlayer ? 'text-rose-400 font-semibold' : 'hover:text-rose-300'
                            }`}
                          >
                            <Heart className="w-3.5 h-3.5" />
                            {post.likes.toLocaleString()}
                          </button>

                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              onUpdateState((prev) => repostSocialPost(prev, post.id));
                            }}
                            className={`flex items-center gap-1.5 cursor-pointer ${
                              post.repostedByPlayer ? 'text-emerald-400 font-semibold' : 'hover:text-emerald-300'
                            }`}
                          >
                            <Repeat2 className="w-3.5 h-3.5" />
                            {post.reposts.toLocaleString()}
                          </button>

                          <span className="flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {post.replies}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Sidebar: Trending Hashtags & Pulse */}
              <div className="lg:col-span-4 space-y-4">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5" />
                    Trending in Maharashtra
                  </h3>
                  <div className="space-y-2">
                    {trendingTags.map(([tag, count], idx) => (
                      <div key={tag} className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70">
                        <span className="font-semibold text-white">
                          {idx + 1}. {tag}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">{count * 1240} posts</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5 text-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">Digital Sentiment Summary</h3>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Party Public Trust</span>
                    <span className="font-bold text-amber-400 tabular-nums">{playerParty.publicTrust}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Next-Election Swing</span>
                    <span
                      className={`font-bold tabular-nums ${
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
                  <div className="flex justify-between">
                    <span className="text-slate-400">Leaders Defected</span>
                    <span className="font-bold text-rose-400 tabular-nums">{defectionsCount}</span>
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
