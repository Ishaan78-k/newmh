import { generateMunicipalCorpWards, generateMunicipalCouncilWards } from '../data/maharashtraData';
import {
  createDefaultDissatisfiedMeeting,
  createDefaultOppositionMode,
  createInitialCorruptionCases,
} from './politicalCrisis';
import { createDefaultSecurityTelemetry } from './securitySimulation';
import { createDefaultElectionSchedule, createDefaultInfrastructureProjects } from './simulation';
import { ElectionType, GameState, HouseWinnerRecord, SaveSlotMetadata } from '../types/game';

const DB_NAME = 'maharashtra_rajniti_3d_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const META_KEY = 'maharashtra_rajniti_save_meta_v1';
const AUTOSAVE_SLOT_ID = 'autosave';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function getMetadataList(): SaveSlotMetadata[] {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SaveSlotMetadata[];
  } catch {
    return [];
  }
}

function setMetadataList(list: SaveSlotMetadata[]): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export async function listSaveSlots(): Promise<SaveSlotMetadata[]> {
  const list = getMetadataList();
  return [...list].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

export async function saveGameToSlot(
  slotId: string,
  slotName: string,
  state: GameState,
  isAutosave = false
): Promise<SaveSlotMetadata> {
  const party = state.parties[state.playerPartyId];
  const meta: SaveSlotMetadata = {
    slotId,
    slotName,
    partyName: party?.name || 'Custom Party',
    partyColor: party?.primaryColor || '#F97316',
    cycleYear: state.cycleYear,
    day: state.day,
    phase: state.phase,
    savedAt: new Date().toISOString(),
    isAutosave,
  };

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      const store = tx.objectStore(STORE_SAVES);
      store.put({ slotId, meta, state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage if IndexedDB fails
    try {
      localStorage.setItem(`mr3d_save_${slotId}`, JSON.stringify(state));
    } catch {
      // Ignore
    }
  }

  const existing = getMetadataList().filter((m) => m.slotId !== slotId);
  existing.push(meta);
  setMetadataList(existing);
  return meta;
}

export async function autosaveGame(state: GameState): Promise<void> {
  await saveGameToSlot(AUTOSAVE_SLOT_ID, 'Autosave', state, true);
}

function hydrateGameState(raw: GameState): GameState {
  const partyIds = Object.keys(raw.parties || {});
  const constituencies = {
    ...raw.constituencies,
    municipal_corp:
      Array.isArray(raw.constituencies?.municipal_corp) && raw.constituencies.municipal_corp.length > 0
        ? raw.constituencies.municipal_corp
        : generateMunicipalCorpWards(partyIds, 120),
    municipal_council:
      Array.isArray(raw.constituencies?.municipal_council) && raw.constituencies.municipal_council.length > 0
        ? raw.constituencies.municipal_council
        : generateMunicipalCouncilWards(partyIds, 45),
  };
  const tickets = {
    ...raw.tickets,
    municipal_corp: raw.tickets?.municipal_corp || {},
    municipal_council: raw.tickets?.municipal_council || {},
  };
  const allPartyTickets = {
    ...raw.allPartyTickets,
    municipal_corp: raw.allPartyTickets?.municipal_corp || {},
    municipal_council: raw.allPartyTickets?.municipal_council || {},
  };

  const hydrated: GameState = {
    ...raw,
    constituencies,
    tickets,
    allPartyTickets,
    electionSchedule:
      raw.electionSchedule || createDefaultElectionSchedule(raw.activeElectionType || 'vidhan_sabha', raw.day || 1),
    protest: raw.protest ?? null,
    security: raw.security ? { ...createDefaultSecurityTelemetry(), ...raw.security } : createDefaultSecurityTelemetry(),
    corruptionCases: Array.isArray(raw.corruptionCases) ? raw.corruptionCases : [],
    dissatisfiedMeeting: raw.dissatisfiedMeeting || createDefaultDissatisfiedMeeting(),
    oppositionMode: raw.oppositionMode || createDefaultOppositionMode(),
    graphicsQuality: raw.graphicsQuality || 'medium',
    nextElectionSwingPenalty: raw.nextElectionSwingPenalty ?? 0,
    publicOrderHistory: Array.isArray(raw.publicOrderHistory) ? raw.publicOrderHistory : [],
    candidateMessages: Array.isArray(raw.candidateMessages) ? raw.candidateMessages : [],
    socialFeed: Array.isArray(raw.socialFeed) ? raw.socialFeed : [],
    criminalCase: raw.criminalCase ?? null,
    criminalHistory: Array.isArray(raw.criminalHistory) ? raw.criminalHistory : [],
    partySplits: Array.isArray(raw.partySplits) ? raw.partySplits : [],
    visitingLeader: raw.visitingLeader ?? null,
    infrastructureProjects:
      Array.isArray(raw.infrastructureProjects) && raw.infrastructureProjects.length > 0
        ? raw.infrastructureProjects
        : createDefaultInfrastructureProjects(),
    poachedWinners: Array.isArray(raw.poachedWinners) ? raw.poachedWinners : [],
    houseWinners: raw.houseWinners ? { ...raw.houseWinners } : {},
    alliances: Array.isArray(raw.alliances)
      ? raw.alliances.map((a) => ({
          ...a,
          cohesion: a.cohesion ?? a.stability ?? 82,
          breachesCount: a.breachesCount ?? 0,
          antiPoachingPact: a.antiPoachingPact ?? true,
          seatDisciplineStrict: a.seatDisciplineStrict ?? true,
          jointManifestoLocked: a.jointManifestoLocked ?? true,
          promisedPostHonored: a.promisedPostHonored ?? true,
        }))
      : [],
    loans: Array.isArray(raw.loans) ? raw.loans : [],
    internalVoteHistory: Array.isArray(raw.internalVoteHistory) ? raw.internalVoteHistory : [],
  };
  if (
    hydrated.liveElection?.completed &&
    (!hydrated.houseWinners?.[hydrated.liveElection.electionType] ||
      hydrated.houseWinners[hydrated.liveElection.electionType]!.length === 0)
  ) {
    const et = hydrated.liveElection.electionType;
    const role: 'MLA' | 'MP' | 'Corporator' = et === 'lok_sabha' ? 'MP' : et === 'vidhan_sabha' ? 'MLA' : 'Corporator';
    const recs: HouseWinnerRecord[] = Object.values(hydrated.liveElection.constituencies)
      .map((c) => {
        const w = c.candidates[0];
        if (!w || !c.declaredWinnerPartyId) return null;
        return {
          constituencyId: c.constituencyId,
          constituencyName: c.name,
          district: c.district,
          region: c.region,
          electionType: et,
          houseRole: role,
          politicianId: w.candidateId,
          politicianName: w.candidateName,
          originalPartyId: c.declaredWinnerPartyId,
          currentPartyId: c.declaredWinnerPartyId,
          votes: w.cumulativeVotes,
          votePct: w.votePct,
          margin: c.margin,
          electedDay: hydrated.day,
          electedYear: hydrated.cycleYear,
        } as HouseWinnerRecord;
      })
      .filter((x): x is HouseWinnerRecord => x !== null);
    if (!hydrated.houseWinners) hydrated.houseWinners = {};
    hydrated.houseWinners[et] = recs;
  }
  if (hydrated.corruptionCases.length === 0) {
    hydrated.corruptionCases = createInitialCorruptionCases(hydrated);
  }
  return hydrated;
}

export async function loadGameFromSlot(slotId: string): Promise<GameState | null> {
  try {
    const db = await openDB();
    const record = await new Promise<{ state: GameState } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const store = tx.objectStore(STORE_SAVES);
      const req = store.get(slotId);
      req.onsuccess = () => resolve(req.result as { state: GameState } | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record?.state) return hydrateGameState(record.state);
  } catch {
    // Fallback below
  }

  try {
    const raw = localStorage.getItem(`mr3d_save_${slotId}`);
    if (raw) return hydrateGameState(JSON.parse(raw) as GameState);
  } catch {
    // Ignore
  }
  return null;
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(`mr3d_save_${slotId}`);
  } catch {
    // Ignore
  }
  const existing = getMetadataList().filter((m) => m.slotId !== slotId);
  setMetadataList(existing);
}

export function exportSaveAsJson(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `maharashtra-rajniti-3d-day-${state.day}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
