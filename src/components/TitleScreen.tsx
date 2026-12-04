import React, { useState } from 'react';
import { Building2, FolderOpen, Play, PlusCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { INITIAL_PARTIES, MAHARASHTRA_DISTRICTS } from '../data/maharashtraData';
import { NewCampaignConfig } from '../engine/simulation';
import { ElectionType, IdeologyType, PartySymbolId, SaveSlotMetadata } from '../types/game';
import { ALL_PARTY_SYMBOLS, PartySymbolIcon } from './PartyVisuals';

interface TitleScreenProps {
  saveSlots: SaveSlotMetadata[];
  onStartNewCampaign: (config: NewCampaignConfig) => void;
  onLoadSlot: (slotId: string) => void;
  onDeleteSlot: (slotId: string) => void;
}

const IDEOLOGIES: IdeologyType[] = [
  'Pro-Development & Infrastructure',
  'Regional Pride',
  'Cultural Nationalism',
  'Secular Progressive',
  'Agrarian & Cooperative',
  'Social Justice & Welfare',
];

const COLOR_SWATCHES = ['#F97316', '#0EA5E9', '#DC2626', '#2563EB', '#10B981', '#D97706', '#7C3AED', '#DB2777'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  onStartNewCampaign,
  onLoadSlot,
  onDeleteSlot,
}) => {
  const [setupOpen, setSetupOpen] = useState(false);
  const [mode, setMode] = useState<'existing' | 'custom'>('existing');
  const [existingPartyId, setExistingPartyId] = useState<string>('bjp');
  const [customPartyName, setCustomPartyName] = useState('Maharashtra Vikas Aghadi Party');
  const [customShortName, setCustomShortName] = useState('MVAP');
  const [customSymbolId, setCustomSymbolId] = useState<PartySymbolId>('sun_wheel');
  const [customPrimaryColor, setCustomPrimaryColor] = useState('#F59E0B');
  const [customIdeology, setCustomIdeology] = useState<IdeologyType>('Pro-Development & Infrastructure');
  const [presidentName, setPresidentName] = useState('Aarav Deshmukh');
  const [homeDistrict, setHomeDistrict] = useState('Mumbai City');
  const [bmcWardCount, setBmcWardCount] = useState(227);
  const [initialElectionType, setInitialElectionType] = useState<ElectionType>('vidhan_sabha');
  const [startAsChiefMinister, setStartAsChiefMinister] = useState(false);

  const playableExistingParties = INITIAL_PARTIES.filter((p) => !p.isIndependentGroup);
  const latestSave = saveSlots[0];

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNewCampaign({
      mode,
      existingPartyId,
      customPartyName,
      customShortName,
      customSymbolId,
      customPrimaryColor,
      customSecondaryColor: '#0F172A',
      customIdeology,
      presidentName,
      homeDistrict,
      bmcWardCount,
      initialElectionType,
      startAsChiefMinister,
    });
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
      {/* Contrast gradient scrim on left side while keeping 3D Mumbai skyline panoramic on right */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/65 to-slate-950/20 pointer-events-none" />

      {/* Top minimal disclaimer bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-8 pt-4 sm:pt-6 text-[11px] sm:text-xs text-slate-300">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Fictional Maharashtra Political Party Simulator · Vidhan Sabha · Lok Sabha · BMC</span>
        </div>
        <span className="hidden sm:inline font-mono-tabular text-slate-400">3D WebGL Simulation</span>
      </div>

      {/* Center Stage: Title Lockup OR Campaign Setup */}
      <div className="relative z-10 px-4 sm:px-8 lg:px-14 my-auto max-w-6xl w-full pointer-events-auto overflow-y-auto max-h-[84dvh] py-2">
        {!setupOpen ? (
          <div className="max-w-xl space-y-6">
            {/* Bespoke SVG Architectural Crest + Title Lockup */}
            <div className="space-y-3">
              <svg width="56" height="44" viewBox="0 0 56 44" fill="none" aria-hidden="true">
                <path d="M8 38H48M12 38V22H44V38M16 22C16 13 21 8 28 8C35 8 40 13 40 22" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="28" y1="3" x2="28" y2="8" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="20" y1="22" x2="20" y2="38" stroke="#E2E8F0" strokeWidth="1.8" />
                <line x1="28" y1="22" x2="28" y2="38" stroke="#E2E8F0" strokeWidth="1.8" />
                <line x1="36" y1="22" x2="36" y2="38" stroke="#E2E8F0" strokeWidth="1.8" />
              </svg>
              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-none text-balance">
                MAHARASHTRA <span className="text-amber-400">RAJNITI 3D</span>
              </h1>
              <p className="text-base text-slate-300 leading-relaxed max-w-lg">
                Command your political party as Party President across a 3D Mumbai civic district. Negotiate pre-election alliances, distribute tickets across 288 Assembly seats, 48 Lok Sabha seats, and BMC wards, watch 20-round live counting, appoint the Chief Minister, and govern Mantralaya.
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {latestSave && (
                <button
                  onClick={() => onLoadSlot(latestSave.slotId)}
                  className="px-6 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Continue: {latestSave.partyName} (Day {latestSave.day})
                </button>
              )}
              <button
                onClick={() => setSetupOpen(true)}
                className={`px-6 py-3.5 rounded-lg font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  latestSave
                    ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                Start New Party Campaign
              </button>
            </div>

            {/* Saved Campaigns List if any */}
            {saveSlots.length > 0 && (
              <div className="pt-4 border-t border-slate-800/80 space-y-2 max-w-md">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  Saved Campaigns ({saveSlots.length})
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {saveSlots.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs"
                    >
                      <button
                        onClick={() => onLoadSlot(slot.slotId)}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer hover:text-amber-300"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: slot.partyColor }}
                        />
                        <span className="font-medium text-slate-100 truncate">{slot.slotName}</span>
                        <span className="text-slate-400 shrink-0 tabular-nums">
                          Day {slot.day} · {slot.cycleYear}
                        </span>
                      </button>
                      <button
                        onClick={() => onDeleteSlot(slot.slotId)}
                        className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                        title="Delete Save"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleLaunch}
            className="bg-slate-950/95 border border-slate-800 rounded-xl p-4 sm:p-6 max-w-4xl shadow-2xl space-y-5 max-h-[82dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-white">Campaign Setup — Party President</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Lead an established Maharashtra political party or found a new party from scratch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSetupOpen(false)}
                className="px-3 py-1.5 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Back
              </button>
            </div>

            {/* Mode Switch */}
            <div className="flex items-center gap-2 p-1 bg-slate-900 rounded-lg w-fit border border-slate-800">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'existing' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Lead Real Maharashtra Party
              </button>
              <button
                type="button"
                onClick={() => setMode('custom')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'custom' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Create New Political Party
              </button>
            </div>

            {mode === 'existing' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {playableExistingParties.map((p) => {
                  const selected = existingPartyId === p.id;
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setExistingPartyId(p.id)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 border-amber-500 text-white'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 mb-1.5">
                        <PartySymbolIcon symbolId={p.symbolId} color={p.primaryColor} size={28} />
                        <span className="font-bold text-sm">{p.shortName}</span>
                      </div>
                      <div className="text-xs font-medium line-clamp-1">{p.name}</div>
                      <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                        Base Share {p.baseVoteShare}% · ₹{p.treasuryCr} Cr
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Party Full Name</label>
                    <input
                      type="text"
                      required
                      value={customPartyName}
                      onChange={(e) => setCustomPartyName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Short Code</label>
                      <input
                        type="text"
                        required
                        maxLength={8}
                        value={customShortName}
                        onChange={(e) => setCustomShortName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white uppercase focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Party Ideology</label>
                      <select
                        value={customIdeology}
                        onChange={(e) => setCustomIdeology(e.target.value as IdeologyType)}
                        className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                      >
                        {IDEOLOGIES.map((id) => (
                          <option key={id} value={id}>
                            {id}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Party Primary Color</label>
                    <div className="flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((col) => (
                        <button
                          type="button"
                          key={col}
                          onClick={() => setCustomPrimaryColor(col)}
                          className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                            customPrimaryColor === col ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Election Symbol</label>
                  <div className="grid grid-cols-4 gap-2">
                    {ALL_PARTY_SYMBOLS.map((sym) => (
                      <button
                        type="button"
                        key={sym.id}
                        onClick={() => setCustomSymbolId(sym.id)}
                        className={`p-2 rounded-lg border flex flex-col items-center gap-1 text-[11px] cursor-pointer ${
                          customSymbolId === sym.id
                            ? 'bg-slate-800 border-amber-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <PartySymbolIcon symbolId={sym.id} color={customPrimaryColor} size={24} />
                        <span className="truncate w-full text-center">{sym.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Common Leader & Election Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Party President Name</label>
                <input
                  type="text"
                  required
                  value={presidentName}
                  onChange={(e) => setPresidentName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Home District</label>
                <select
                  value={homeDistrict}
                  onChange={(e) => setHomeDistrict(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                >
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">First Election Cycle</label>
                <select
                  value={initialElectionType}
                  onChange={(e) => setInitialElectionType(e.target.value as ElectionType)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="vidhan_sabha">Maharashtra Vidhan Sabha (288)</option>
                  <option value="lok_sabha">Maharashtra Lok Sabha (48)</option>
                  <option value="bmc">BMC Municipal Wards ({bmcWardCount})</option>
                  <option value="municipal_corp">Municipal Corporations (120)</option>
                  <option value="municipal_council">Municipal Councils (45)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">BMC Ward Dataset Size</label>
                <input
                  type="number"
                  min={60}
                  max={250}
                  value={bmcWardCount}
                  onChange={(e) => setBmcWardCount(Number(e.target.value) || 227)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={startAsChiefMinister}
                onChange={(e) => setStartAsChiefMinister(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <div>
                <div className="font-bold text-amber-300">
                  Start as Sworn-In Chief Minister (Instant Crisis &amp; Governance Simulation)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Begin Day 1 inside a sworn-in 288-MLA Mantralaya Cabinet with 22 dissatisfied representatives, active corruption dossiers, and Z+ security enabled immediately.
                </div>
              </div>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                Enter Mumbai & Take Party Charge
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 px-8 pb-5 text-xs text-slate-300 flex items-center justify-between">
        <span>WASD / Arrows Move · Mouse Drag Orbit · Scroll Zoom · E Interact · F VIP Car & Escort · Esc Pause</span>
        <span className="text-slate-400">Fictional simulation — real names used strictly for gameplay</span>
      </div>
    </div>
  );
};
