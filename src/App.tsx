import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AllianceModal } from './components/AllianceModal';
import { CandidateCampaignModal } from './components/CandidateCampaignModal';
import { ForcedResignationModal } from './components/ForcedResignationModal';
import { ActivePanelId, GameHUD } from './components/GameHUD';
import { GovernmentCabinetModal } from './components/GovernmentCabinetModal';
import { LiveCountingBroadcast } from './components/LiveCountingBroadcast';
import { ManifestoNewsHistoryModal } from './components/ManifestoNewsHistoryModal';
import { PartyManagementModal } from './components/PartyManagementModal';
import { PauseSaveModal } from './components/PauseSaveModal';
import { SocialAndMessagesModal } from './components/SocialAndMessagesModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './engine/audio';
import {
  acceptForcedResignationAndAppointCaretaker,
  callPoliceForProtest,
  clearResolvedProtest,
  createInitialGameState,
  enactControversialExecutiveOrder,
  executeForcedResignation,
  issuePoliceOrder,
  NewCampaignConfig,
  reportPlayerCriminalOffense,
} from './engine/simulation';
import {
  autosaveGame,
  deleteSaveSlot,
  listSaveSlots,
  loadGameFromSlot,
  saveGameToSlot,
} from './engine/storage';
import { MumbaiWorldEngine } from './three/WorldScene';
import {
  CriminalOffenseType,
  GameState,
  InteractiveTargetInfo,
  ProtestLocationId,
  SaveSlotMetadata,
} from './types/game';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

class GameErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMsg: error?.message || 'Unexpected UI error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md bg-slate-900 border border-rose-500/60 rounded-2xl p-6 space-y-4 text-center">
            <div className="text-sm font-bold text-rose-400">Display Recovery Notice</div>
            <p className="text-xs text-slate-300">{this.state.errorMsg}</p>
            <button
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Recover Game Screen
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<MumbaiWorldEngine | null>(null);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [saveSlots, setSaveSlots] = useState<SaveSlotMetadata[]>([]);
  const [activePanel, setActivePanel] = useState<ActivePanelId>(null);
  const [commsTab, setCommsTab] = useState<'messages' | 'social'>('messages');
  const [govInitialMode, setGovInitialMode] = useState<'state' | 'bmc'>('state');
  const [nearestTarget, setNearestTarget] = useState<InteractiveTargetInfo | null>(null);
  const [muted, setMuted] = useState(false);
  const [inVehicle, setInVehicle] = useState(false);
  const [vehicleTransitioning, setVehicleTransitioning] = useState<'entering' | 'exiting' | null>(null);
  const [convoyActive, setConvoyActive] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const prevGovSecurityRef = useRef<{ cm: boolean; mayor: boolean }>({ cm: false, mayor: false });

  const gameStateRef = useRef<GameState | null>(null);
  gameStateRef.current = gameState;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const refreshSaveSlots = useCallback(async () => {
    const slots = await listSaveSlots();
    setSaveSlots(slots);
  }, []);

  useEffect(() => {
    refreshSaveSlots();
  }, [refreshSaveSlots]);

  const handleInteractionTrigger = useCallback((target: InteractiveTargetInfo) => {
    soundEngine.playClick();
    switch (target.actionType) {
      case 'enter_hq':
        worldRef.current?.setWorldZone('party_hq_interior');
        setGameState((prev) => (prev ? { ...prev, worldZone: 'party_hq_interior' } : prev));
        showToast('Entered Party Headquarters 3D Interior');
        break;
      case 'exit_hq':
        worldRef.current?.setWorldZone('mumbai_city');
        setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
        showToast('Stepped out to Mumbai Civic District');
        break;
      case 'open_party':
        setActivePanel('party');
        break;
      case 'open_alliance':
        setActivePanel('alliance');
        break;
      case 'open_campaign':
        setActivePanel('campaign');
        break;
      case 'open_counting':
        setActivePanel('counting');
        break;
      case 'open_government':
        setGovInitialMode('state');
        setActivePanel('government');
        break;
      case 'open_bmc':
        setGovInitialMode('bmc');
        setActivePanel('government');
        break;
      case 'open_manifesto':
        setActivePanel('manifesto');
        break;
      case 'open_comms':
        setCommsTab('messages');
        setActivePanel('comms');
        break;
      case 'toggle_vehicle':
        worldRef.current?.toggleVehicleMode();
        setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
        break;
      default:
        setActivePanel('party');
        break;
    }
  }, [showToast]);

  // Mount Three.js World Engine once on initial load
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new MumbaiWorldEngine(mount, {
      onNearestTargetChange: (target) => setNearestTarget(target),
      onTriggerInteraction: handleInteractionTrigger,
      onVehicleStateChange: (veh, conv, transitionMode) => {
        setInVehicle(veh);
        setConvoyActive(conv);
        setVehicleTransitioning(transitionMode ?? null);
      },
      onProtestDispersed: () => {
        setGameState((prev) => (prev ? clearResolvedProtest(prev) : prev));
        showToast('Street cleared — public order impact recorded for the next election.');
      },
      onCriminalOffense: (
        offenseType: CriminalOffenseType,
        title: string,
        description: string,
        location: ProtestLocationId
      ) => {
        soundEngine.playImpactThud();
        window.setTimeout(() => soundEngine.playWhistle(), 240);
        setGameState((prev) =>
          prev ? reportPlayerCriminalOffense(prev, offenseType, title, description, location) : prev
        );
        showToast(`CRIME CASE REGISTERED: ${title} — Citizens protesting against you!`);
      },
      onCriminalProtestEscalated: () => {
        soundEngine.playGavel();
        setGameState((prev) => (prev ? executeForcedResignation(prev) : prev));
        showToast('Citizens surrounded civic HQ demanding resignation — FORCED TO RESIGN!');
      },
      onWebGLContextError: (msg) => setWebglError(msg),
    });
    worldRef.current = engine;

    return () => {
      engine.dispose();
      worldRef.current = null;
    };
  }, [handleInteractionTrigger, showToast]);

  // Sync Three.js camera pan & pause state without recreating canvas
  useEffect(() => {
    const engine = worldRef.current;
    if (!engine) return;
    engine.setTitlePanMode(!gameState);
    engine.setPaused(Boolean(activePanel) || Boolean(gameState?.criminalCase?.forcedResigned));
  }, [gameState, activePanel]);

  // Sync party colors & HQ banner when player party changes
  useEffect(() => {
    const engine = worldRef.current;
    if (!engine || !gameState) return;
    const p = gameState.parties[gameState.playerPartyId];
    if (p) {
      engine.updatePartyBranding(p.shortName, p.name, p.primaryColor, p.secondaryColor);
    }
  }, [gameState?.playerPartyId, gameState?.parties]);

  // Automatically deploy Z+ 12-car Police Escort Convoy & Officer Guard Ring when becoming CM or Mayor
  useEffect(() => {
    const cmFormed = Boolean(gameState?.stateGovernment.formed);
    const mayorFormed = Boolean(gameState?.municipalGovernment.formed);
    const prev = prevGovSecurityRef.current;
    if ((cmFormed && !prev.cm) || (mayorFormed && !prev.mayor)) {
      worldRef.current?.setConvoyActive(true);
      showToast(
        cmFormed
          ? 'CM Z+ Security Protocol Active: 12 Police Escort Cars & Guard Squad deployed!'
          : 'Mayor Protocol Active: 12 Police Escort Cars & BMC Guard Detail deployed!'
      );
    }
    prevGovSecurityRef.current = { cm: cmFormed, mayor: mayorFormed };
  }, [gameState?.stateGovernment.formed, gameState?.municipalGovernment.formed, showToast]);

  // Sync active 3D street protests & police riot control state with Three.js engine
  useEffect(() => {
    worldRef.current?.syncProtestState(gameState?.protest ?? null);
  }, [gameState?.protest]);

  // Global Esc shortcut for closing panels / toggling pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && gameStateRef.current) {
        setActivePanel((cur) => (cur ? null : 'pause'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const updateGameState = useCallback(
    (updater: (prev: GameState) => GameState, toast?: string) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        // Background autosave on meaningful mutations (skip high-frequency counting ticks until completed)
        if (!next.liveElection || next.liveElection.completed || next.phase !== 'counting') {
          autosaveGame(next).then(refreshSaveSlots).catch(() => {});
        }
        return next;
      });
      if (toast) showToast(toast);
    },
    [refreshSaveSlots, showToast]
  );

  const handleStartNewCampaign = async (config: NewCampaignConfig) => {
    soundEngine.playVictoryFanfare();
    const initial = createInitialGameState(config);
    setGameState(initial);
    setActivePanel(null);
    worldRef.current?.setWorldZone('mumbai_city');
    await autosaveGame(initial);
    await refreshSaveSlots();
    showToast(`Campaign started as President of ${initial.parties[initial.playerPartyId].shortName}!`);
  };

  const handleLoadSlot = async (slotId: string) => {
    const loaded = await loadGameFromSlot(slotId);
    if (!loaded) {
      showToast('Could not load save slot.');
      return;
    }
    soundEngine.playClick();
    setGameState(loaded);
    setActivePanel(null);
    worldRef.current?.setWorldZone(loaded.worldZone || 'mumbai_city');
    showToast(`Loaded campaign (Day ${loaded.day}).`);
  };

  const handleSaveSlot = async (slotId: string, slotName: string) => {
    if (!gameState) return;
    soundEngine.playStamp();
    await saveGameToSlot(slotId, slotName, gameState, false);
    await refreshSaveSlots();
    showToast(`Saved "${slotName}".`);
  };

  const handleDeleteSlot = async (slotId: string) => {
    await deleteSaveSlot(slotId);
    await refreshSaveSlots();
  };

  const handleQuickSave = async () => {
    if (!gameState) return;
    soundEngine.playStamp();
    await autosaveGame(gameState);
    await refreshSaveSlots();
    showToast('Progress autosaved.');
  };

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  const handleToggleWorldZone = () => {
    if (!gameState) return;
    soundEngine.playClick();
    const nextZone = gameState.worldZone === 'mumbai_city' ? 'party_hq_interior' : 'mumbai_city';
    worldRef.current?.setWorldZone(nextZone);
    setGameState((prev) => (prev ? { ...prev, worldZone: nextZone } : prev));
  };

  const handleTeleportLandmark = (zoneId: string) => {
    soundEngine.playClick();
    worldRef.current?.teleportToLandmark(zoneId);
    setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
  };

  const handleToggleVehicle = () => {
    soundEngine.playClick();
    const wasInVehicle = inVehicle;
    worldRef.current?.toggleVehicleMode();
    setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
    showToast(
      wasInVehicle
        ? 'Stepping out of VIP SUV — Police Officers gathering around you!'
        : 'Boarding VIP SUV with 4 Police Officers inside — WASD/Arrows to drive!'
    );
  };

  const handleToggleConvoy = () => {
    soundEngine.playClick();
    const next = !convoyActive;
    worldRef.current?.setConvoyActive(next);
    showToast(next ? '12-Car Mumbai Police Convoy Active (6 Ahead + 6 Behind)' : 'Police Escort Convoy Standing By');
  };

  const handleFocusProtest = useCallback(
    (location: ProtestLocationId) => {
      soundEngine.playClick();
      worldRef.current?.focusOnProtest(location);
      setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
    },
    []
  );

  const handleCallPolice = useCallback(() => {
    if (!gameStateRef.current?.protest) return;
    const loc = gameStateRef.current.protest.location;
    soundEngine.playWhistle();
    if (gameStateRef.current.worldZone !== 'mumbai_city') {
      worldRef.current?.focusOnProtest(loc);
    }
    updateGameState(
      (prev) => ({
        ...callPoliceForProtest(prev),
        worldZone: 'mumbai_city',
      }),
      'Mumbai Police Riot Squad deployed outside! Issue your command.'
    );
  }, [updateGameState]);

  const handlePoliceOrder = useCallback(
    (order: 'cordon' | 'dialogue' | 'lathi_charge') => {
      if (!gameStateRef.current?.protest) return;
      const loc = gameStateRef.current.protest.location;
      soundEngine.playWhistle();
      if (order === 'lathi_charge') {
        window.setTimeout(() => soundEngine.playImpactThud(), 320);
        window.setTimeout(() => soundEngine.playImpactThud(), 920);
        window.setTimeout(() => soundEngine.playImpactThud(), 1650);
      }
      worldRef.current?.focusOnProtest(loc);
      const toastText =
        order === 'lathi_charge'
          ? 'Police executing Lathi Charge! -11% Trust & -7.5 Next-Election Swing Penalty!'
          : order === 'dialogue'
          ? 'Peaceful talks accepted! Protesters dispersing (+4% Trust, +2.5 Next-Election Boost).'
          : 'Police forming non-violent barricade line.';
      updateGameState(
        (prev) => ({
          ...issuePoliceOrder(prev, order),
          worldZone: 'mumbai_city',
        }),
        toastText
      );
    },
    [updateGameState]
  );

  const handleTriggerControversialOrder = useCallback(() => {
    soundEngine.playGavel();
    const scenarios: Array<{
      loc: ProtestLocationId;
      title: string;
      gainCr: number;
      reason: string;
    }> = [
      {
        loc: 'vidhan_bhavan',
        title: 'State Transport & Fuel Surcharge Hike',
        gainCr: 18,
        reason: 'Commuters and citizen groups gather outside Vidhan Bhavan opposing the steep surcharge.',
      },
      {
        loc: 'bmc',
        title: 'Mumbai Property & Water Tariff Revision',
        gainCr: 15,
        reason: 'Resident associations march outside BMC Headquarters demanding rollback.',
      },
      {
        loc: 'mantralaya',
        title: 'Emergency Industrial Zoning Clearance',
        gainCr: 22,
        reason: 'Local residents stage noisy sit-in outside Mantralaya Secretariat.',
      },
      {
        loc: 'party_hq',
        title: 'Unilateral Candidate & Ward Fee Mandate',
        gainCr: 12,
        reason: 'Disgruntled local workers assemble outside Party Headquarters.',
      },
    ];
    const picked = scenarios[(gameStateRef.current?.day || 0) % scenarios.length];
    worldRef.current?.focusOnProtest(picked.loc);
    updateGameState(
      (prev) => ({
        ...enactControversialExecutiveOrder(prev, picked.loc, picked.title, picked.gainCr, picked.reason),
        worldZone: 'mumbai_city',
      }),
      `Passed "${picked.title}" (+₹${picked.gainCr} Cr) — Angry protesters outside! Call Police to respond.`
    );
  }, [updateGameState]);

  const handleTriggerFight = useCallback(() => {
    soundEngine.playClick();
    worldRef.current?.triggerPlayerFightStrike();
  }, []);

  const handleSubmitResignation = useCallback(() => {
    soundEngine.playGavel();
    updateGameState(
      (prev) =>
        executeForcedResignation(
          prev,
          'Submitted immediate resignation amid massive street protests over criminal conduct.'
        ),
      'Resignation submitted amid public protests.'
    );
  }, [updateGameState]);

  const handleAppointCaretaker = useCallback(() => {
    soundEngine.playClick();
    updateGameState(
      (prev) => acceptForcedResignationAndAppointCaretaker(prev),
      'Acting President took charge of the party. Rebuild public trust carefully.'
    );
  }, [updateGameState]);

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      {/* Isolated 3D WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-rose-950 border border-rose-600 text-rose-100 px-4 py-2 rounded-lg text-xs">
          {webglError}
        </div>
      )}

      {!gameState ? (
        <TitleScreen
          saveSlots={saveSlots}
          onStartNewCampaign={handleStartNewCampaign}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
        />
      ) : (
        <>
          <GameHUD
            state={gameState}
            nearestTarget={nearestTarget}
            activePanel={activePanel}
            muted={muted}
            inVehicle={inVehicle}
            vehicleTransitioning={vehicleTransitioning}
            convoyActive={convoyActive}
            onOpenPanel={(panel, nextCommsTab) => {
              soundEngine.playClick();
              if (panel === 'government') {
                setGovInitialMode(gameState.activeElectionType === 'bmc' ? 'bmc' : 'state');
              }
              if (panel === 'comms' && nextCommsTab) {
                setCommsTab(nextCommsTab);
              }
              setActivePanel(panel);
            }}
            onToggleMute={handleToggleMute}
            onQuickSave={handleQuickSave}
            onToggleWorldZone={handleToggleWorldZone}
            onToggleVehicle={handleToggleVehicle}
            onToggleConvoy={handleToggleConvoy}
            onTeleportLandmark={handleTeleportLandmark}
            onInteractTarget={handleInteractionTrigger}
            onCallPolice={handleCallPolice}
            onPoliceOrder={handlePoliceOrder}
            onFocusProtest={handleFocusProtest}
            onTriggerControversialOrder={handleTriggerControversialOrder}
            onTriggerFight={handleTriggerFight}
            onSubmitResignation={handleSubmitResignation}
            toastMessage={toastMessage}
          />

          {activePanel === 'party' && (
            <PartyManagementModal
              state={gameState}
              onUpdateState={updateGameState}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'alliance' && (
            <AllianceModal
              state={gameState}
              onUpdateState={updateGameState}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'campaign' && (
            <CandidateCampaignModal
              state={gameState}
              onUpdateState={updateGameState}
              onStartCountingView={() => setActivePanel('counting')}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'counting' && (
            <LiveCountingBroadcast
              state={gameState}
              onUpdateState={updateGameState}
              onProceedToGovernance={() => {
                setGovInitialMode(gameState.liveElection?.electionType === 'bmc' ? 'bmc' : 'state');
                setActivePanel('government');
              }}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'government' && (
            <GovernmentCabinetModal
              state={gameState}
              initialMode={govInitialMode}
              onUpdateState={updateGameState}
              onFocusProtest={handleFocusProtest}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'manifesto' && (
            <ManifestoNewsHistoryModal
              state={gameState}
              onUpdateState={updateGameState}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'comms' && (
            <SocialAndMessagesModal
              state={gameState}
              initialTab={commsTab}
              onUpdateState={updateGameState}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'pause' && (
            <PauseSaveModal
              state={gameState}
              saveSlots={saveSlots}
              onSaveSlot={handleSaveSlot}
              onLoadSlot={handleLoadSlot}
              onDeleteSlot={handleDeleteSlot}
              onReturnToTitle={() => {
                setActivePanel(null);
                setGameState(null);
              }}
              onClose={() => setActivePanel(null)}
            />
          )}

          {gameState.criminalCase?.forcedResigned && (
            <ForcedResignationModal
              state={gameState}
              onAppointCaretaker={handleAppointCaretaker}
              onReturnToTitle={() => {
                setActivePanel(null);
                setGameState(null);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <AppContent />
    </GameErrorBoundary>
  );
}
