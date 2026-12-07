import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AllianceModal } from './components/AllianceModal';
import { CandidateCampaignModal } from './components/CandidateCampaignModal';
import { CorruptionInvestigationModal } from './components/CorruptionInvestigationModal';
import { EmergencyPartyMeetingModal } from './components/EmergencyPartyMeetingModal';
import { ForcedResignationModal } from './components/ForcedResignationModal';
import { ActivePanelId, GameHUD } from './components/GameHUD';
import { GovernmentCabinetModal, GovModalMode } from './components/GovernmentCabinetModal';
import { LeaderVisitModal } from './components/LeaderVisitModal';
import { LiveCountingBroadcast } from './components/LiveCountingBroadcast';
import { ManifestoNewsHistoryModal } from './components/ManifestoNewsHistoryModal';
import { OppositionHqModal } from './components/OppositionHqModal';
import { PartyManagementModal } from './components/PartyManagementModal';
import { PauseSaveModal } from './components/PauseSaveModal';
import { SecurityPoliticalDashboardModal } from './components/SecurityPoliticalDashboardModal';
import { SocialAndMessagesModal } from './components/SocialAndMessagesModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './engine/audio';
import {
  markVisitedCorruptionScene,
  openEmergencyPartyMeeting,
  resolveNoConfidenceVote,
} from './engine/politicalCrisis';
import {
  ConvoyTacticalOptionId,
  createDefaultSecurityTelemetry,
  executeConvoyTacticalOption,
  recoverFromSecurityCollapse,
  setPoliceResponseLevel,
  stepSecurityAndCrowdPressure,
} from './engine/securitySimulation';
import {
  acceptForcedResignationAndAppointCaretaker,
  callMilitaryProtection,
  callPoliceForProtest,
  clearResolvedProtest,
  createInitialGameState,
  enactControversialExecutiveOrder,
  executeForcedResignation,
  issuePoliceOrder,
  NewCampaignConfig,
  reportPlayerCriminalOffense,
  resolveLeaderConversation,
  startNewElectionCycle,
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
  ElectionType,
  GameState,
  InteractiveTargetInfo,
  PoliceResponseLevel,
  Politician,
  ProtestLocationId,
  SaveSlotMetadata,
  TimeOfDayMode,
  VipVehicleType,
  WorldMapSnapshot,
} from './types/game';

const EMPTY_MAP_SNAPSHOT: WorldMapSnapshot = {
  playerX: -30,
  playerZ: 14,
  vipX: -34,
  vipZ: 14,
  inVehicle: false,
  protestActive: false,
  protestCenterX: -17,
  protestCenterZ: -4.8,
  policePositions: [],
  militaryPositions: [],
  protesterPositions: [],
  perimeterRadiusM: 100,
  trafficPositions: [],
  speedKmh: 0,
  vipVehicleType: 'vip_suv',
  timeOfDay: 'day',
  sirenActive: false,
  roadshowActive: false,
  aerialCamActive: false,
  playerArmed: false,
};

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
  const [govInitialMode, setGovInitialMode] = useState<GovModalMode>('state');
  const [nearestTarget, setNearestTarget] = useState<InteractiveTargetInfo | null>(null);
  const [muted, setMuted] = useState(false);
  const [inVehicle, setInVehicle] = useState(false);
  const [vehicleTransitioning, setVehicleTransitioning] = useState<'entering' | 'exiting' | null>(null);
  const [convoyActive, setConvoyActive] = useState(true);
  const [vipVehicleType, setVipVehicleType] = useState<VipVehicleType>('vip_suv');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('day');
  const [sirenActive, setSirenActive] = useState(false);
  const [roadshowActive, setRoadshowActive] = useState(false);
  const [aerialCamActive, setAerialCamActive] = useState(false);
  const [playerArmed, setPlayerArmed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [worldMapSnapshot, setWorldMapSnapshot] = useState<WorldMapSnapshot>(EMPTY_MAP_SNAPSHOT);
  const [arrestSequenceInfo, setArrestSequenceInfo] = useState<{
    active: boolean;
    politicianName: string;
    houseRole: string;
    amountCr: number;
    stageLabel: string;
  } | null>(null);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      'ontouchstart' in window ||
      (navigator.maxTouchPoints ?? 0) > 0
    );
  });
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
        setGameState((prev) => (prev ? { ...prev, worldZone: 'party_hq_interior', visitingLeader: null } : prev));
        showToast('Entered Party Headquarters 3D Interior');
        break;
      case 'exit_hq':
        worldRef.current?.setWorldZone('mumbai_city');
        setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city', visitingLeader: null } : prev));
        showToast('Stepped out to Mumbai Civic District');
        break;
      case 'enter_bungalow':
        worldRef.current?.setWorldZone('living_bungalow_interior');
        setGameState((prev) => (prev ? { ...prev, worldZone: 'living_bungalow_interior', visitingLeader: null } : prev));
        showToast('Entered Official Sea-View Living Bungalow');
        break;
      case 'exit_bungalow':
        worldRef.current?.setWorldZone('mumbai_city');
        setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city', visitingLeader: null } : prev));
        showToast('Stepped out to Living Bungalow Driveway');
        break;
      case 'talk_visiting_leader':
        setActivePanel('leader_call');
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
      case 'open_security_dashboard':
        setActivePanel('security_dashboard');
        break;
      case 'open_emergency_meeting':
        setGameState((prev) => (prev ? openEmergencyPartyMeeting(prev, 'residence') : prev));
        setActivePanel('emergency_meeting');
        break;
      case 'open_corruption_console':
        setActivePanel('corruption_console');
        break;
      case 'open_opposition_hq':
        setActivePanel('opposition_hq');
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
      onFleetStateChange: (info) => {
        setVipVehicleType(info.vipVehicleType);
        setTimeOfDay(info.timeOfDay);
        setSirenActive(info.sirenActive);
        setRoadshowActive(info.roadshowActive);
        setAerialCamActive(info.aerialCamActive);
      },
      onHornTriggered: (heavy) => {
        soundEngine.playHorn(heavy);
      },
      onRoadshowMilestone: (landmarkLabel) => {
        soundEngine.playRallyCheer();
        setGameState((prev) => {
          if (!prev) return prev;
          const party = prev.parties[prev.playerPartyId];
          if (!party) return prev;
          return {
            ...prev,
            parties: {
              ...prev.parties,
              [prev.playerPartyId]: {
                ...party,
                publicTrust: Math.min(100, party.publicTrust + 1),
              },
            },
          };
        });
        showToast(`Roadshow Rally Cheer at ${landmarkLabel}! +1% Public Trust`);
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
      onSummonedLeaderArrived: (leaderName) => {
        soundEngine.playClick();
        setGameState((prev) =>
          prev && prev.visitingLeader
            ? { ...prev, visitingLeader: { ...prev.visitingLeader, status: 'arrived' } }
            : prev
        );
        showToast(`${leaderName} arrived in their car! Press E or tap Talk Now to meet.`);
      },
      onArrestSequenceStateChange: (info) => {
        setArrestSequenceInfo(info);
      },
      onVehicleCrash: (heavy) => {
        soundEngine.playImpactThud();
        if (heavy) {
          showToast('Vehicle collision! Slow down around Mumbai traffic & patrol cars.');
        }
      },
      onWeaponStateChange: (armed) => {
        setPlayerArmed(armed);
        soundEngine.playWeaponCock();
      },
      onWeaponFired: ({ by, hitCivilian, hitNpcName, suppressedProtesters, location }) => {
        soundEngine.playGunshot(by === 'military');
        if (by !== 'player') return;

        if (hitCivilian || hitNpcName) {
          const targetDesc = hitNpcName ? `${hitNpcName}` : 'a Mumbai citizen';
          setGameState((prev) =>
            prev
              ? reportPlayerCriminalOffense(
                  prev,
                  'excessive_force',
                  `Fired Sidearm at ${targetDesc}!`,
                  `You discharged your licensed VIP firearm hitting ${targetDesc} in public. Police & courts registered an excessive force case.`,
                  location
                )
              : prev
          );
          showToast(`CRIMINAL PROBE: Fired weapon hitting ${targetDesc}!`);
        } else if (suppressedProtesters > 0) {
          setGameState((prev) => {
            if (!prev) return prev;
            const p = prev.parties[prev.playerPartyId];
            return {
              ...prev,
              parties: p
                ? {
                    ...prev.parties,
                    [prev.playerPartyId]: {
                      ...p,
                      publicTrust: Math.max(0, p.publicTrust - 2),
                    },
                  }
                : prev.parties,
              protest: prev.protest?.active
                ? {
                    ...prev.protest,
                    crowdCount: Math.max(4, prev.protest.crowdCount - suppressedProtesters),
                  }
                : prev.protest,
            };
          });
          showToast(
            `Shots fired: ${suppressedProtesters} aggressive protester${suppressedProtesters > 1 ? 's' : ''} pushed back (-2% Public Trust)`
          );
        } else {
          showToast('Sidearm fired — Escort Police drew weapons on high alert!');
        }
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
    engine.setPaused(
      Boolean(activePanel) ||
        Boolean(gameState?.criminalCase?.forcedResigned) ||
        Boolean(gameState?.security?.securityCollapseGameOver)
    );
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

  // Sync 3D Security Telemetry (Perimeter Square, Gate Locks, Military Ring, Graphics Quality & Dissident Meeting Sitters)
  useEffect(() => {
    if (!gameState) return;
    worldRef.current?.syncSecurityTelemetry(
      gameState.security || createDefaultSecurityTelemetry(),
      gameState.graphicsQuality || 'high',
      Boolean(gameState.dissatisfiedMeeting?.activeMeetingOpen) || activePanel === 'emergency_meeting'
    );
  }, [
    gameState?.security,
    gameState?.graphicsQuality,
    gameState?.dissatisfiedMeeting?.activeMeetingOpen,
    activePanel,
  ]);

  // Live 1.5s Crowd Pressure & Security Simulation Loop
  useEffect(() => {
    if (!gameState || activePanel || gameState.criminalCase?.forcedResigned || gameState.security?.securityCollapseGameOver) {
      return;
    }
    const timer = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        const sec = prev.security || createDefaultSecurityTelemetry();
        const needsTick =
          Boolean(prev.protest?.active) ||
          sec.crowdPressure < 100 ||
          sec.policeStrength < 100 ||
          sec.militaryFatigue > 0;
        if (!needsTick) return prev;
        return stepSecurityAndCrowdPressure(prev, 1.5);
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, [Boolean(gameState), activePanel, gameState?.criminalCase?.forcedResigned, gameState?.security?.securityCollapseGameOver]);

  // Periodic 400ms 2D Tactical Minimap Snapshot Polling from Three.js engine
  useEffect(() => {
    if (!gameState) return;
    const snapTimer = window.setInterval(() => {
      const snap = worldRef.current?.getWorldMapSnapshot();
      if (snap) setWorldMapSnapshot(snap);
    }, 400);
    return () => window.clearInterval(snapTimer);
  }, [Boolean(gameState)]);

  // Sync 3D Infrastructure Projects (Metro, Coastal Road, Sea Link, Hospital, Solar Grid, IT Hub)
  useEffect(() => {
    worldRef.current?.syncInfrastructureProjects(gameState?.infrastructureProjects);
  }, [gameState?.infrastructureProjects]);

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
    worldRef.current?.setVipVehicleType(initial.vipVehicleType || 'vip_suv');
    worldRef.current?.setTimeOfDay(initial.timeOfDay || 'day');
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
    worldRef.current?.setVipVehicleType(loaded.vipVehicleType || 'vip_suv');
    worldRef.current?.setTimeOfDay(loaded.timeOfDay || 'day');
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
    const nextZone = gameState.worldZone === 'party_hq_interior' ? 'mumbai_city' : 'party_hq_interior';
    worldRef.current?.setWorldZone(nextZone);
    setGameState((prev) => (prev ? { ...prev, worldZone: nextZone, visitingLeader: null } : prev));
  };

  const handleEnterBungalow = () => {
    if (!gameState) return;
    soundEngine.playClick();
    const nextZone =
      gameState.worldZone === 'living_bungalow_interior' ? 'mumbai_city' : 'living_bungalow_interior';
    worldRef.current?.setWorldZone(nextZone);
    setGameState((prev) => (prev ? { ...prev, worldZone: nextZone, visitingLeader: null } : prev));
    showToast(
      nextZone === 'living_bungalow_interior'
        ? 'Entered Official Sea-View Living Bungalow Interior'
        : 'Stepped out to Living Bungalow Driveway'
    );
  };

  const handleTeleportLandmark = (zoneId: string) => {
    soundEngine.playClick();
    worldRef.current?.teleportToLandmark(zoneId);
    setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city', visitingLeader: null } : prev));
  };

  const handleToggleVehicle = () => {
    if (
      inVehicle &&
      gameStateRef.current?.protest?.active &&
      gameStateRef.current.protest.surroundCar
    ) {
      soundEngine.playClick();
      showToast('100 protesters are blocking your car! Stay seated inside and Call Military or command Police.');
      return;
    }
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

  const handleSelectVipVehicle = (variant: VipVehicleType) => {
    soundEngine.playClick();
    worldRef.current?.setVipVehicleType(variant);
    setGameState((prev) => (prev ? { ...prev, vipVehicleType: variant } : prev));
    const names: Record<VipVehicleType, string> = {
      vip_suv: 'VIP Flagship Thar SUV',
      cm_limo: 'CM Armored Luxury Sedan',
      campaign_rath: 'Maharally Open-Top Campaign Rath',
      armored_apc: 'Z+ Bulletproof Command APC',
    };
    showToast(`VIP Garage switched to ${names[variant]}`);
  };

  const handleCycleTimeOfDay = () => {
    soundEngine.playClick();
    const next = worldRef.current?.cycleTimeOfDay() || 'day';
    setGameState((prev) => (prev ? { ...prev, timeOfDay: next } : prev));
    showToast(
      next === 'night'
        ? 'Mumbai Night Mode — Streetlamps & Skyline Lights Active'
        : next === 'sunset'
        ? 'Mumbai Golden Sunset over Marine Drive'
        : 'Mumbai Bright Daylight Mode'
    );
  };

  const handleTriggerHorn = () => {
    worldRef.current?.triggerHorn();
  };

  const handleToggleSiren = () => {
    const next = worldRef.current?.toggleSiren() ?? false;
    if (next) soundEngine.playSirenBurst();
    else soundEngine.playClick();
    showToast(next ? 'Escort Police Sirens & Flashers Activated' : 'Escort Sirens Off');
  };

  const handleToggleRoadshow = () => {
    const next = worldRef.current?.toggleRoadshow() ?? false;
    if (next) soundEngine.playRallyCheer();
    else soundEngine.playClick();
    showToast(
      next
        ? 'Mobile Roadshow Active — Drive past Mumbai landmarks to earn Public Trust!'
        : 'Roadshow Rally Paused'
    );
  };

  const handleToggleAerialCam = () => {
    soundEngine.playClick();
    const next = worldRef.current?.toggleAerialCam() ?? false;
    showToast(next ? 'VIP Helicopter Aerial Camera Enabled (C to return)' : 'Third-Person Ground Camera');
  };

  const handleFocusProtest = useCallback(
    (location: ProtestLocationId, surroundCar?: boolean) => {
      soundEngine.playClick();
      if (surroundCar || gameStateRef.current?.protest?.surroundCar) {
        worldRef.current?.focusOnCarProtest();
      } else {
        worldRef.current?.focusOnProtest(location);
      }
      setGameState((prev) => (prev ? { ...prev, worldZone: 'mumbai_city' } : prev));
    },
    []
  );

  const handleCallPolice = useCallback(() => {
    if (!gameStateRef.current?.protest) return;
    const loc = gameStateRef.current.protest.location;
    soundEngine.playWhistle();
    if (gameStateRef.current.worldZone !== 'mumbai_city') {
      if (gameStateRef.current.protest.surroundCar) {
        worldRef.current?.focusOnCarProtest();
      } else {
        worldRef.current?.focusOnProtest(loc);
      }
    }
    updateGameState(
      (prev) => ({
        ...callPoliceForProtest(prev),
        worldZone: 'mumbai_city',
      }),
      'Mumbai Police Riot Squad deployed! Issue your command.'
    );
  }, [updateGameState]);

  const handleCallMilitary = useCallback(() => {
    if (!gameStateRef.current?.protest) return;
    soundEngine.playWhistle();
    if (gameStateRef.current.protest.surroundCar) {
      worldRef.current?.focusOnCarProtest();
    } else {
      worldRef.current?.focusOnProtest(gameStateRef.current.protest.location);
    }
    updateGameState(
      (prev) => ({
        ...callMilitaryProtection(prev),
        worldZone: 'mumbai_city',
      }),
      'Military Convoy & Soldiers deployed! Protective Square holding the crowd back safely outside the perimeter.'
    );
  }, [updateGameState]);

  const handlePoliceOrder = useCallback(
    (order: 'cordon' | 'dialogue' | 'lathi_charge') => {
      if (!gameStateRef.current?.protest) return;
      const loc = gameStateRef.current.protest.location;
      const isCarSurround = Boolean(gameStateRef.current.protest.surroundCar);
      soundEngine.playWhistle();
      if (order === 'lathi_charge') {
        window.setTimeout(() => soundEngine.playImpactThud(), 320);
        window.setTimeout(() => soundEngine.playImpactThud(), 920);
        window.setTimeout(() => soundEngine.playImpactThud(), 1650);
      }
      if (isCarSurround) {
        worldRef.current?.focusOnCarProtest();
      } else {
        worldRef.current?.focusOnProtest(loc);
      }
      const toastText =
        order === 'lathi_charge'
          ? 'Police executing Lathi Charge on your order! -11% Trust & -7.5 Next-Election Swing Penalty!'
          : order === 'dialogue'
          ? 'Peaceful talks accepted! Protesters dispersing (+4% Trust, +2.5 Next-Election Boost).'
          : 'Police forming non-violent lathi barricade line without hitting anyone.';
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
        title: 'State Transport & Fuel Tax Hike',
        gainCr: 18,
        reason: '100 commuters and citizen protesters swarm around your VIP SUV opposing the tax & fuel surcharge.',
      },
      {
        loc: 'bmc',
        title: 'Mumbai Property & Water Tariff Hike',
        gainCr: 15,
        reason: '100 residents and shopkeepers surround your VIP SUV demanding immediate tax rollback.',
      },
      {
        loc: 'mantralaya',
        title: 'State GST & Toll Price Increase',
        gainCr: 22,
        reason: '100 citizens block your VIP SUV on the boulevard demanding tax relief.',
      },
      {
        loc: 'party_hq',
        title: 'Utility & Electricity Duty Hike',
        gainCr: 12,
        reason: '100 local citizens gather tightly around your VIP SUV protesting rising utility rates.',
      },
    ];
    const picked = scenarios[(gameStateRef.current?.day || 0) % scenarios.length];
    worldRef.current?.focusOnCarProtest();
    updateGameState(
      (prev) => ({
        ...enactControversialExecutiveOrder(prev, picked.loc, picked.title, picked.gainCr, picked.reason),
        worldZone: 'mumbai_city',
      }),
      `Passed "${picked.title}" (+₹${picked.gainCr} Cr)! 100 protesters surrounded your car — police stepped out to protect you!`
    );
  }, [updateGameState]);

  const handleTriggerFight = useCallback(() => {
    soundEngine.playClick();
    worldRef.current?.triggerPlayerFightStrike();
  }, []);

  const handleToggleWeapon = useCallback(() => {
    const armed = worldRef.current?.togglePlayerWeapon() ?? false;
    showToast(armed ? 'VIP Service Sidearm Drawn (V to Fire, X to Holster)' : 'Sidearm Holstered');
  }, [showToast]);

  const handleFireWeapon = useCallback(() => {
    worldRef.current?.firePlayerWeapon();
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

  const handleSummonLeader = useCallback(
    (pol: Politician) => {
      if (!gameStateRef.current) return;
      const party = gameStateRef.current.parties[gameStateRef.current.playerPartyId];
      soundEngine.playClick();
      setActivePanel(null);
      setGameState((prev) =>
        prev
          ? {
              ...prev,
              visitingLeader: {
                politicianId: pol.id,
                status: 'arriving',
                topic:
                  pol.loyalty < 45
                    ? 'Urgent Faction & Loyalty Talks'
                    : 'District Strategy Consultation',
              },
            }
          : prev
      );
      worldRef.current?.summonPartyLeader(pol.fullName, party?.primaryColor || '#F97316');
      showToast(`Called ${pol.fullName} — their vehicle is arriving now!`);
    },
    [showToast]
  );

  const handleResolveLeaderConversation = useCallback(
    (
      politicianId: string,
      choiceId: 'grant_support' | 'assure_post' | 'tea_consultation' | 'reprimand'
    ) => {
      soundEngine.playClick();
      let summaryMsg = '';
      let splitHappened = false;
      updateGameState((prev) => {
        const res = resolveLeaderConversation(prev, politicianId, choiceId);
        summaryMsg = res.summary;
        splitHappened = Boolean(res.splitRecord);
        return res.nextState;
      });
      worldRef.current?.dismissSummonedLeader();
      setActivePanel(null);
      if (splitHappened) {
        soundEngine.playGavel();
      }
      if (summaryMsg) {
        showToast(summaryMsg);
      }
    },
    [updateGameState, showToast]
  );

  const handleDismissVisitor = useCallback(() => {
    soundEngine.playClick();
    worldRef.current?.dismissSummonedLeader();
    setGameState((prev) => (prev ? { ...prev, visitingLeader: null } : prev));
    setActivePanel(null);
    showToast('Visitor departed in their vehicle.');
  }, [showToast]);

  const handlePoliceResponseLevel = useCallback(
    (level: PoliceResponseLevel) => {
      const cur = gameStateRef.current;
      if (!cur) return;
      if (level === 'medium' || level === 'high') {
        soundEngine.playSirenBurst();
      } else {
        soundEngine.playWhistle();
      }
      const check = setPoliceResponseLevel(cur, level);
      updateGameState(
        (prev) => ({ ...setPoliceResponseLevel(prev, level).nextState, worldZone: 'mumbai_city' }),
        check.summary
      );
    },
    [updateGameState]
  );

  const handleConvoyOption = useCallback(
    (option: ConvoyTacticalOptionId) => {
      const cur = gameStateRef.current;
      if (!cur) return;
      soundEngine.playWhistle();
      const check = executeConvoyTacticalOption(cur, option);
      updateGameState((prev) => executeConvoyTacticalOption(prev, option).nextState, check.summary);
      if (option === 'alternative_exit' && check.authorized) {
        worldRef.current?.escapeAlternativeRoute();
      } else if (option === 'military_assistance' && check.authorized) {
        worldRef.current?.focusOnCarProtest();
      }
    },
    [updateGameState]
  );

  const handleRecoverSecurityCollapse = useCallback(() => {
    soundEngine.playClick();
    updateGameState(
      (prev) => recoverFromSecurityCollapse(prev),
      'VIP evacuated to Living Bungalow medical suite — security ring rebuilt.'
    );
    worldRef.current?.setWorldZone('living_bungalow_interior');
  }, [updateGameState]);

  const handleVisitCorruptionScene3D = useCallback(
    (caseId: string) => {
      soundEngine.playClick();
      setActivePanel(null);
      let summaryMsg = '';
      updateGameState((prev) => {
        const res = markVisitedCorruptionScene(prev, caseId);
        summaryMsg = res.summary;
        return { ...res.nextState, worldZone: 'mumbai_city' };
      });
      worldRef.current?.setWorldZone('mumbai_city');
      worldRef.current?.teleportToLandmark('zone_mla_office');
      if (summaryMsg) showToast(summaryMsg);
    },
    [updateGameState, showToast]
  );

  const handleResolveNoConfidenceFromMeeting = useCallback(() => {
    soundEngine.playGavel();
    let survived = true;
    let summaryMsg = '';
    updateGameState((prev) => {
      const res = resolveNoConfidenceVote(prev);
      survived = res.survived;
      summaryMsg = res.summary;
      return res.nextState;
    });
    if (!survived) {
      setActivePanel('opposition_hq');
    } else {
      setActivePanel(null);
    }
    if (summaryMsg) showToast(summaryMsg);
  }, [updateGameState, showToast]);

  const handleLaunchComebackElection = useCallback(
    (electionType: ElectionType) => {
      soundEngine.playBroadcastChime();
      updateGameState(
        (prev) => startNewElectionCycle(prev, electionType),
        `Fresh ${electionType.replace('_', ' ').toUpperCase()} schedule announced — prepare alliance & tickets!`
      );
      setActivePanel('campaign');
    },
    [updateGameState]
  );

  const handleTouchMove = useCallback((x: number, y: number, sprint = false) => {
    worldRef.current?.setTouchMoveInput(x, y, sprint);
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      {/* Isolated 3D WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full touch-none" />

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
            mapSnapshot={worldMapSnapshot}
            nearestTarget={nearestTarget}
            activePanel={activePanel}
            muted={muted}
            inVehicle={inVehicle}
            vehicleTransitioning={vehicleTransitioning}
            convoyActive={convoyActive}
            vipVehicleType={vipVehicleType}
            timeOfDay={timeOfDay}
            sirenActive={sirenActive}
            roadshowActive={roadshowActive}
            aerialCamActive={aerialCamActive}
            touchControlsEnabled={touchControlsEnabled}
            onToggleTouchControls={() => setTouchControlsEnabled((v) => !v)}
            onTouchMove={handleTouchMove}
            onEnterBungalow={handleEnterBungalow}
            onOpenPanel={(panel, nextCommsTab) => {
              soundEngine.playClick();
              if (panel === 'government') {
                const isCivic =
                  gameState.activeElectionType === 'bmc' ||
                  gameState.activeElectionType === 'municipal_corp' ||
                  gameState.activeElectionType === 'municipal_council';
                setGovInitialMode(isCivic ? 'bmc' : 'state');
              }
              if (panel === 'comms' && nextCommsTab) {
                setCommsTab(nextCommsTab);
              }
              if (panel === 'emergency_meeting') {
                setGameState((prev) =>
                  prev
                    ? openEmergencyPartyMeeting(
                        prev,
                        prev.worldZone === 'party_hq_interior' ? 'party_hq' : 'residence'
                      )
                    : prev
                );
              }
              setActivePanel(panel);
            }}
            onOpenGovMode={(nextMode) => {
              soundEngine.playClick();
              setGovInitialMode(nextMode);
              setActivePanel('government');
            }}
            onToggleMute={handleToggleMute}
            onQuickSave={handleQuickSave}
            onToggleWorldZone={handleToggleWorldZone}
            onToggleVehicle={handleToggleVehicle}
            onToggleConvoy={handleToggleConvoy}
            onSelectVipVehicle={handleSelectVipVehicle}
            onCycleTimeOfDay={handleCycleTimeOfDay}
            onTriggerHorn={handleTriggerHorn}
            onToggleSiren={handleToggleSiren}
            onToggleRoadshow={handleToggleRoadshow}
            onToggleAerialCam={handleToggleAerialCam}
            onTeleportLandmark={handleTeleportLandmark}
            onInteractTarget={handleInteractionTrigger}
            onCallPolice={handleCallPolice}
            onCallMilitary={handleCallMilitary}
            onPoliceOrder={handlePoliceOrder}
            onPoliceResponseLevel={handlePoliceResponseLevel}
            onConvoyOption={handleConvoyOption}
            onRecoverSecurityCollapse={handleRecoverSecurityCollapse}
            onFocusProtest={handleFocusProtest}
            onTriggerControversialOrder={handleTriggerControversialOrder}
            onTriggerFight={handleTriggerFight}
            playerArmed={playerArmed}
            onToggleWeapon={handleToggleWeapon}
            onFireWeapon={handleFireWeapon}
            onSubmitResignation={handleSubmitResignation}
            arrestSequenceInfo={arrestSequenceInfo}
            onSkipArrestSequence={() => worldRef.current?.skipArrestCutscene()}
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
                const et = gameState.liveElection?.electionType;
                const isCivic = et === 'bmc' || et === 'municipal_corp' || et === 'municipal_council';
                setGovInitialMode(isCivic ? 'bmc' : 'state');
                setActivePanel('government');
              }}
              onProceedToPoach={() => {
                setGovInitialMode('poach');
                setActivePanel('government');
              }}
              onProceedToInternalVote={() => {
                setGovInitialMode('voting');
                setActivePanel('government');
              }}
              onProceedToOpposition={() => setActivePanel('opposition_hq')}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'government' && (
            <GovernmentCabinetModal
              state={gameState}
              initialMode={govInitialMode}
              onUpdateState={updateGameState}
              onFocusProtest={handleFocusProtest}
              onOpenOppositionHq={() => setActivePanel('opposition_hq')}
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

          {activePanel === 'leader_call' && (
            <LeaderVisitModal
              state={gameState}
              onSummonLeader={handleSummonLeader}
              onResolveConversation={handleResolveLeaderConversation}
              onDismissVisitor={handleDismissVisitor}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'security_dashboard' && (
            <SecurityPoliticalDashboardModal
              state={gameState}
              snapshot={worldMapSnapshot}
              onUpdateState={updateGameState}
              onOpenEmergencyMeeting={() => {
                setGameState((prev) => (prev ? openEmergencyPartyMeeting(prev, 'residence') : prev));
                setActivePanel('emergency_meeting');
              }}
              onOpenCorruptionConsole={() => setActivePanel('corruption_console')}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'emergency_meeting' && (
            <EmergencyPartyMeetingModal
              state={gameState}
              onUpdateState={updateGameState}
              onResolveNoConfidence={handleResolveNoConfidenceFromMeeting}
              onClose={() => {
                setGameState((prev) =>
                  prev && prev.dissatisfiedMeeting
                    ? { ...prev, dissatisfiedMeeting: { ...prev.dissatisfiedMeeting, activeMeetingOpen: false } }
                    : prev
                );
                setActivePanel(null);
              }}
            />
          )}

          {activePanel === 'corruption_console' && (
            <CorruptionInvestigationModal
              state={gameState}
              onUpdateState={updateGameState}
              onVisitScene3D={handleVisitCorruptionScene3D}
              onExecuteArrest3D={(c) => {
                setActivePanel(null);
                soundEngine.playSirenBurst();
                worldRef.current?.startCorruptionArrestScene(
                  c.politicianName,
                  c.houseRole,
                  c.amountCr
                );
                showToast(
                  `LIVE ACB ARREST: Police arresting ${c.houseRole} ${c.politicianName} outside Constituency Office!`
                );
              }}
              onClose={() => setActivePanel(null)}
            />
          )}

          {activePanel === 'opposition_hq' && (
            <OppositionHqModal
              state={gameState}
              onUpdateState={updateGameState}
              onLaunchComebackElection={handleLaunchComebackElection}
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
