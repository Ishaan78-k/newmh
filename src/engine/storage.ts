import { createDefaultInfrastructureProjects } from './simulation';
import { GameState, SaveSlotMetadata } from '../types/game';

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
  return {
    ...raw,
    protest: raw.protest ?? null,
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
    loans: Array.isArray(raw.loans) ? raw.loans : [],
    internalVoteHistory: Array.isArray(raw.internalVoteHistory) ? raw.internalVoteHistory : [],
  };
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
