import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Crown,
  Edit3,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraData';
import {
  appointLeaderToPartyPost,
  BIG_PARTY_POSTS,
  isPartyAlliedAntiPoaching,
  offerRivalLeaderToJoin,
  previewRivalLeaderOffer,
} from '../engine/simulation';
import { GameState, PartyPosition, Politician } from '../types/game';
import { PartySymbolIcon, PoliticianPortrait } from './PartyVisuals';

interface PartyManagementModalProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState, toast?: string) => void;
  onClose: () => void;
}

const APPOINTABLE_POSITIONS: PartyPosition[] = [
  'State President',
  'State Vice President',
  'Chief Spokesperson',
  'General Secretary',
  'Campaign Chief',
  'Legislative Whip',
  'District President',
  'City President',
  'Youth Wing Leader',
  'Spokesperson',
  'Senior Leader',
  'MLA',
  'MP',
  'Corporator',
  'Party Worker',
];

export const PartyManagementModal: React.FC<PartyManagementModalProps> = ({
  state,
  onUpdateState,
  onClose,
}) => {
  const [tab, setTab] = useState<'roster' | 'hierarchy' | 'offices' | 'creator'>('roster');
  const [partyFilter, setPartyFilter] = useState<string>(state.playerPartyId);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Creator / Editor Form State
  const [fullName, setFullName] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [partyId, setPartyId] = useState(state.playerPartyId);
  const [position, setPosition] = useState<PartyPosition>('District President');
  const [district, setDistrict] = useState('Mumbai City');
  const [constituencyId, setConstituencyId] = useState(state.constituencies.vidhan_sabha[0]?.id || '');
  const [popularity, setPopularity] = useState(72);
  const [experience, setExperience] = useState(65);
  const [leadership, setLeadership] = useState(70);
  const [publicImage, setPublicImage] = useState(74);
  const [campaignStrength, setCampaignStrength] = useState(72);

  // Cross-Party Mega Offer Modal State
  const [offerTargetId, setOfferTargetId] = useState<string | null>(null);
  const [offerFundsCr, setOfferFundsCr] = useState<number>(10);
  const [offerPosition, setOfferPosition] = useState<PartyPosition>('State Vice President');
  const [offerCabinet, setOfferCabinet] = useState<boolean>(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const playerParty = state.parties[state.playerPartyId];

  const filteredPoliticians = useMemo(() => {
    return Object.values(state.politicians)
      .filter((p) => (partyFilter === 'all' ? true : p.partyId === partyFilter))
      .filter((p) =>
        search.trim()
          ? p.fullName.toLowerCase().includes(search.toLowerCase()) ||
            p.district.toLowerCase().includes(search.toLowerCase()) ||
            p.position.toLowerCase().includes(search.toLowerCase())
          : true
      )
      .sort((a, b) => b.popularity - a.popularity);
  }, [state.politicians, partyFilter, search]);

  const playerLeaders = useMemo(
    () =>
      Object.values(state.politicians)
        .filter((p) => p.partyId === state.playerPartyId && p.status === 'active')
        .sort((a, b) => b.leadership - a.leadership),
    [state.politicians, state.playerPartyId]
  );

  const startEdit = (p: Politician) => {
    setEditingId(p.id);
    setFullName(p.fullName);
    setPhotoDataUrl(p.photoDataUrl || '');
    setPartyId(p.partyId);
    setPosition(p.position);
    setDistrict(p.district);
    setConstituencyId(p.constituencyId);
    setPopularity(p.popularity);
    setExperience(p.experience);
    setLeadership(p.leadership);
    setPublicImage(p.publicImage);
    setCampaignStrength(p.campaignStrength);
    setTab('creator');
  };

  const resetForm = () => {
    setEditingId(null);
    setFullName('');
    setPhotoDataUrl('');
    setPartyId(state.playerPartyId);
    setPosition('District President');
    setDistrict('Mumbai City');
    setPopularity(72);
    setExperience(65);
    setLeadership(70);
    setPublicImage(74);
    setCampaignStrength(72);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSavePolitician = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const id = editingId || `pol_custom_${Date.now()}`;

    onUpdateState((prev) => {
      const next = structuredClone(prev);
      const existing = next.politicians[id];
      next.politicians[id] = {
        id,
        fullName: fullName.trim(),
        photoDataUrl: photoDataUrl || undefined,
        avatarBg: existing?.avatarBg || '#1E293B',
        avatarSkin: existing?.avatarSkin || '#D4A373',
        avatarAttire: existing?.avatarAttire || 'kurta_jacket',
        hasGlasses: existing?.hasGlasses,
        hasCap: existing?.hasCap,
        partyId,
        position,
        district,
        constituencyId,
        popularity,
        experience,
        leadership,
        publicImage,
        campaignStrength,
        loyalty: existing?.loyalty ?? 82,
        localInfluence: Math.round((popularity + campaignStrength) / 2),
        cabinetExperience: existing?.cabinetExperience ?? Math.round(experience * 0.7),
        relationshipWithPlayer: existing?.relationshipWithPlayer ?? 75,
        status: existing?.status ?? 'active',
        isCustom: true,
        previousWins: existing?.previousWins ?? 1,
        bio: existing?.bio || `${position} representing ${district} in ${next.parties[partyId]?.shortName || 'Party'}.`,
      };
      return next;
    }, editingId ? `Updated profile for ${fullName}` : `Added ${fullName} to ${state.parties[partyId]?.shortName}`);

    resetForm();
    setTab('roster');
  };

  const handleDeletePolitician = (id: string) => {
    if (id === 'pol_player_president') return;
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      delete next.politicians[id];
      return next;
    }, 'Removed politician from database.');
  };

  const handleAppointPosition = (polId: string, newPos: PartyPosition) => {
    const res = appointLeaderToPartyPost(state, polId, newPos);
    setActionNotice(res.summary);
    onUpdateState(() => res.nextState, res.summary);
  };

  const openCrossPartyOffer = (polId: string) => {
    const prev = previewRivalLeaderOffer(state, polId, 2);
    setOfferTargetId(polId);
    setOfferPosition('State Vice President');
    setOfferCabinet(true);
    setOfferFundsCr(prev?.recommendedFundsCr || 10);
  };

  const handleSubmitCrossPartyOffer = () => {
    if (!offerTargetId) return;
    const res = offerRivalLeaderToJoin(state, {
      targetPoliticianId: offerTargetId,
      offeredFundsCr: offerFundsCr,
      offeredPosition: offerPosition,
      promiseCabinetPost: offerCabinet,
    });
    if (res.error) {
      setActionNotice(res.error);
      return;
    }
    setActionNotice(res.summary);
    onUpdateState(() => res.nextState, res.summary);
    if (res.accepted) {
      setOfferTargetId(null);
    }
  };

  const handleRecruitPolitician = (polId: string) => {
    const pol = state.politicians[polId];
    if (!pol) return;
    if (pol.partyId !== 'ind') {
      openCrossPartyOffer(polId);
      return;
    }
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      const p = next.politicians[polId];
      if (p) {
        p.partyId = next.playerPartyId;
        p.loyalty = 64;
        p.relationshipWithPlayer = 70;
        p.status = 'active';
        next.news.unshift({
          id: `news_rec_${Date.now()}`,
          day: next.day,
          category: 'PARTY',
          headline: `${p.fullName} joins ${next.parties[next.playerPartyId].shortName}`,
          summary: `${p.district} leader inducted by Party President at Mumbai HQ. (Fictional Simulation)`,
          isFictionalDisclaimer: true,
        });
      }
      return next;
    }, `${state.politicians[polId]?.fullName} inducted into ${playerParty.shortName}!`);
  };

  const handleOpenOffice = (districtName: string) => {
    if (playerParty.treasuryCr < 2.5) return;
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      const p = next.parties[next.playerPartyId];
      if (!p.officesDistricts.includes(districtName) && p.treasuryCr >= 2.5) {
        p.treasuryCr = Number((p.treasuryCr - 2.5).toFixed(1));
        p.officesDistricts.push(districtName);
        p.workersCount += 1800;
        p.volunteersCount += 750;
        // Boost constituencies in this district
        for (const c of next.constituencies.vidhan_sabha) {
          if (c.district === districtName) {
            c.partyStrengths[next.playerPartyId] = (c.partyStrengths[next.playerPartyId] || 15) + 4;
          }
        }
      }
      return next;
    }, `Opened new ${playerParty.shortName} district office in ${districtName} (+1,800 workers).`);
  };

  const handleInternalMeeting = (meetingType: string) => {
    onUpdateState((prev) => {
      const next = structuredClone(prev);
      const p = next.parties[next.playerPartyId];
      p.publicTrust = Math.min(99, Number((p.publicTrust + 1.5).toFixed(1)));
      p.volunteersCount += 500;
      next.day += 1;
      for (const pol of Object.values(next.politicians)) {
        if (pol.partyId === next.playerPartyId) {
          pol.loyalty = Math.min(100, pol.loyalty + 4);
          pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 5);
        }
      }
      next.news.unshift({
        id: `news_meet_${Date.now()}`,
        day: next.day,
        category: 'PARTY',
        headline: `${p.shortName} concludes ${meetingType} at Party HQ`,
        summary: `Office-bearers align on booth organization and Maharashtra outreach. (Fictional Simulation)`,
        isFictionalDisclaimer: true,
      });
      return next;
    }, `Conducted ${meetingType} — leader loyalty & volunteers boosted.`);
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/88 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-6xl h-[94dvh] sm:h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <PartySymbolIcon symbolId={playerParty.symbolId} color={playerParty.primaryColor} size={36} />
            <div>
              <h2 className="text-lg font-bold text-white">{playerParty.name} — Central Party Headquarters</h2>
              <p className="text-xs text-slate-400 tabular-nums">
                Workers {playerParty.workersCount.toLocaleString()} · Volunteers {playerParty.volunteersCount.toLocaleString()} · Offices in {playerParty.officesDistricts.length}/36 Districts · Treasury ₹{playerParty.treasuryCr} Cr
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0 bg-slate-900/50">
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 overflow-x-auto max-w-full">
            {[
              { id: 'roster', label: 'Politician Database', icon: Users },
              { id: 'hierarchy', label: 'Party Appointments & Meetings', icon: UserCheck },
              { id: 'offices', label: 'District Party Offices (36)', icon: Building2 },
              { id: 'creator', label: editingId ? 'Edit Politician' : 'Add Custom Politician', icon: UserPlus },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    tab === item.id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => {
              resetForm();
              setTab('creator');
            }}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Politician / Candidate
          </button>
        </div>

        {/* Body */}
        {actionNotice && (
          <div className="px-4 sm:px-6 py-2 bg-amber-500/15 border-b border-amber-500/30 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{actionNotice}</span>
            <button onClick={() => setActionNotice(null)} className="text-amber-400 hover:text-white cursor-pointer">
              Dismiss
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'roster' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search politician name, district, or position..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <select
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-amber-500"
                >
                  <option value={state.playerPartyId}>My Party ({playerParty.shortName})</option>
                  <option value="all">All Maharashtra Parties</option>
                  {Object.values(state.parties).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPoliticians.slice(0, 60).map((pol) => {
                  const pParty = state.parties[pol.partyId];
                  const isMine = pol.partyId === state.playerPartyId;
                  return (
                    <div
                      key={pol.id}
                      className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <PoliticianPortrait politician={pol} partyColor={pParty?.primaryColor} size={52} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-white truncate">{pol.fullName}</h3>
                            <span
                              className="text-[11px] font-semibold shrink-0"
                              style={{ color: pParty?.primaryColor || '#94A3B8' }}
                            >
                              {pParty?.shortName}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {pol.position} · {pol.district}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            Pop {pol.popularity} · Lead {pol.leadership} · Exp {pol.experience} · Loy {pol.loyalty}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                        <span className="text-slate-400 capitalize">{pol.status}</span>
                        <div className="flex items-center gap-1.5">
                          {!isMine && (() => {
                            const allyCheck = isPartyAlliedAntiPoaching(state, pol.partyId);
                            if (pol.partyId === 'ind') {
                              return (
                                <button
                                  onClick={() => handleRecruitPolitician(pol.id)}
                                  className="px-2.5 py-1 rounded bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 cursor-pointer"
                                >
                                  Induct Ind
                                </button>
                              );
                            }
                            return (
                              <button
                                onClick={() => openCrossPartyOffer(pol.id)}
                                className={`px-2.5 py-1 rounded border cursor-pointer font-semibold ${
                                  allyCheck.blocked
                                    ? 'bg-rose-950/50 text-rose-300 border-rose-500/40 hover:bg-rose-900/60'
                                    : 'bg-sky-600/25 hover:bg-sky-600/45 text-sky-200 border-sky-500/40'
                                }`}
                                title={
                                  allyCheck.blocked
                                    ? `Protected by Alliance Anti-Poaching Pact (${allyCheck.alliance?.name})`
                                    : 'Offer Funds + Party Post to bring leader & their MPs/MLAs into your party'
                                }
                              >
                                {allyCheck.blocked ? 'Ally Protected' : 'Offer +MP/MLA'}
                              </button>
                            );
                          })()}
                          <button
                            onClick={() => startEdit(pol)}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                            title="Edit Politician"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {pol.id !== 'pol_player_president' && (
                            <button
                              onClick={() => handleDeletePolitician(pol.id)}
                              className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-300 hover:text-rose-300 cursor-pointer"
                              title="Delete Politician"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'hierarchy' && (
            <div className="space-y-6">
              {/* Internal Party Meetings */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Convene Internal Party Meetings (Mumbai HQ)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Boost cadre morale, reconcile regional wings, and recruit fresh volunteers (+1 day).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'State Executive Committee',
                    'District Presidents Conclave',
                    'Youth Wing Strategy Meet',
                    'Spokespersons Media Workshop',
                  ].map((m) => (
                    <button
                      key={m}
                      onClick={() => handleInternalMeeting(m)}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Appoint Key Positions */}
              <div>
                <h3 className="text-sm font-bold text-white mb-3">
                  Key Party Office-Bearers ({playerLeaders.length} Active Leaders)
                </h3>
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4">Leader</th>
                        <th className="py-2.5 px-4">District</th>
                        <th className="py-2.5 px-4">Popularity / Leadership</th>
                        <th className="py-2.5 px-4">Loyalty</th>
                        <th className="py-2.5 px-4">Assigned Party Post</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {playerLeaders.map((pol) => {
                        const hasOpenGrievance = (state.candidateMessages || []).some(
                          (m) => m.politicianId === pol.id && m.status === 'unread' && m.messageType !== 'appreciation'
                        );
                        const isUnhappyOrDenied =
                          Boolean(pol.deniedTicketAtDay) ||
                          Boolean(pol.deniedTicketConstituency) ||
                          hasOpenGrievance ||
                          pol.loyalty < 65 ||
                          pol.relationshipWithPlayer < 25;
                        return (
                        <tr key={pol.id} className={`hover:bg-slate-900/50 ${isUnhappyOrDenied ? 'bg-amber-950/15' : ''}`}>
                          <td className="py-2.5 px-4 font-medium text-white">
                            <div className="flex items-center gap-2.5">
                              <PoliticianPortrait politician={pol} partyColor={playerParty.primaryColor} size={32} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span>{pol.fullName}</span>
                                  {isUnhappyOrDenied && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-semibold">
                                      {pol.deniedTicketConstituency ? `Ticket Denied (${pol.deniedTicketConstituency})` : 'Unhappy · Needs Big Post'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-300">{pol.district}</td>
                          <td className="py-2.5 px-4 tabular-nums text-slate-300">
                            {pol.popularity} / {pol.leadership}
                          </td>
                          <td className={`py-2.5 px-4 tabular-nums ${pol.loyalty < 65 ? 'text-amber-400 font-bold' : 'text-emerald-400'}`}>
                            {pol.loyalty}%
                          </td>
                          <td className="py-2.5 px-4">
                            {pol.id === 'pol_player_president' ? (
                              <span className="font-semibold text-amber-400">Party President (You)</span>
                            ) : (
                              <select
                                value={pol.position}
                                onChange={(e) => handleAppointPosition(pol.id, e.target.value as PartyPosition)}
                                className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                              >
                                {APPOINTABLE_POSITIONS.map((pos) => (
                                  <option key={pos} value={pos}>
                                    {BIG_PARTY_POSTS.includes(pos) ? `${pos} ★ (Big Post)` : pos}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'offices' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Maharashtra District Party Offices</h3>
                  <p className="text-xs text-slate-400">
                    Open a district HQ (₹2.5 Cr) to expand booth workers and boost all Assembly seats in that district.
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-amber-400">
                  Treasury: ₹{playerParty.treasuryCr} Cr
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {MAHARASHTRA_DISTRICTS.map((d) => {
                  const hasOffice = playerParty.officesDistricts.includes(d.name);
                  return (
                    <div
                      key={d.name}
                      className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{d.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {d.region} · {d.assemblySeats} MLA seats
                        </div>
                      </div>
                      {hasOffice ? (
                        <span className="text-xs font-semibold text-emerald-400">Active HQ</span>
                      ) : (
                        <button
                          onClick={() => handleOpenOffice(d.name)}
                          disabled={playerParty.treasuryCr < 2.5}
                          className="px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                        >
                          Open (₹2.5 Cr)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'creator' && (
            <form onSubmit={handleSavePolitician} className="max-w-3xl mx-auto space-y-5 bg-slate-900/70 p-6 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-base font-bold text-white">
                  {editingId ? 'Edit Politician Profile' : 'Manual Politician & Candidate Creation'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g.Vikramaditya Rao Sawant"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Photograph (Optional File Upload)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Party Affiliation</label>
                  <select
                    value={partyId}
                    onChange={(e) => setPartyId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {Object.values(state.parties).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortName} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Political Position</label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value as PartyPosition)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {APPOINTABLE_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">District</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {MAHARASHTRA_DISTRICTS.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Primary Assembly Constituency</label>
                  <select
                    value={constituencyId}
                    onChange={(e) => setConstituencyId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    {state.constituencies.vidhan_sabha.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.district})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2">
                {[
                  { label: 'Popularity', val: popularity, set: setPopularity },
                  { label: 'Experience', val: experience, set: setExperience },
                  { label: 'Leadership', val: leadership, set: setLeadership },
                  { label: 'Public Image', val: publicImage, set: setPublicImage },
                  { label: 'Campaign', val: campaignStrength, set: setCampaignStrength },
                ].map((stat) => (
                  <div key={stat.label} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">{stat.label}</span>
                      <span className="font-mono-tabular font-bold text-amber-400">{stat.val}</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={99}
                      value={stat.val}
                      onChange={(e) => stat.set(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  {editingId ? 'Save Politician Changes' : 'Add Politician to Game'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Cross-Party Mega Offer Modal */}
        {offerTargetId && (() => {
          const isBigPost = BIG_PARTY_POSTS.includes(offerPosition);
          const extraStrength = (isBigPost ? 1 : 0) + (offerCabinet ? 2 : 0) + (offerFundsCr >= 12 ? 1 : 0);
          const preview = previewRivalLeaderOffer(state, offerTargetId, extraStrength);
          if (!preview) return null;
          return (
            <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-3">
              <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl">
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PoliticianPortrait
                      politician={preview.target}
                      partyColor={preview.party.primaryColor}
                      size={48}
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">
                        Cross-Party Mega Offer to {preview.target.fullName}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        Currently {preview.target.position} in {preview.party.shortName} · {preview.target.district}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setOfferTargetId(null)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {preview.blockedByAlliance ? (
                  <div className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/50 flex items-start gap-2.5 text-xs text-rose-200">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-white">Alliance Anti-Poaching Pact Active</div>
                      <p className="mt-0.5">
                        {preview.party.shortName} is bound under &ldquo;{preview.allianceName}&rdquo;. Strong Coalition Dharma blocks poaching allied leaders, MLAs, or MPs. Dissolve the alliance first if you wish to break the pact.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-500/40 space-y-1.5 text-xs">
                      <div className="font-bold text-sky-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Expected Cross-Over Entourage ({preview.entourageIds.length} Leaders)
                      </div>
                      <div className="text-slate-200 tabular-nums">
                        Will defect with loyal colleagues including{' '}
                        <span className="font-bold text-amber-300">{preview.mpCount} MPs</span>,{' '}
                        <span className="font-bold text-emerald-300">{preview.mlaCount} MLAs</span> &amp;{' '}
                        <span className="font-bold text-pink-300">{preview.corporatorCount} Corporators</span>!
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        Bloc includes:{' '}
                        {preview.entourageIds
                          .slice(0, 4)
                          .map((id) => state.politicians[id]?.fullName)
                          .filter(Boolean)
                          .join(', ')}
                        {preview.entourageIds.length > 4 ? ` +${preview.entourageIds.length - 4} more` : ''}
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-300 font-medium mb-1">
                          Offered Party Post in {playerParty.shortName}
                        </label>
                        <select
                          value={offerPosition}
                          onChange={(e) => setOfferPosition(e.target.value as PartyPosition)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                        >
                          {APPOINTABLE_POSITIONS.map((pos) => (
                            <option key={pos} value={pos}>
                              {BIG_PARTY_POSTS.includes(pos) ? `${pos} ★ (Big Post)` : pos}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-slate-300 font-medium">
                            Package / Mobilization Funds (Rec: ₹{preview.recommendedFundsCr} Cr)
                          </span>
                          <span className="font-bold text-emerald-400 tabular-nums">
                            ₹{offerFundsCr} Cr (Treasury ₹{playerParty.treasuryCr} Cr)
                          </span>
                        </div>
                        <input
                          type="range"
                          min={2}
                          max={35}
                          step={0.5}
                          value={offerFundsCr}
                          onChange={(e) => setOfferFundsCr(Number(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </div>

                      <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer">
                        <span className="text-slate-200 font-medium flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                          Assure Ministerial / Cabinet Berth (+Extra MLAs/MPs)
                        </span>
                        <input
                          type="checkbox"
                          checked={offerCabinet}
                          onChange={(e) => setOfferCabinet(e.target.checked)}
                          className="accent-amber-500"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => setOfferTargetId(null)}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSubmitCrossPartyOffer}
                        disabled={playerParty.treasuryCr < offerFundsCr}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Send Offer (₹{offerFundsCr} Cr)
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
