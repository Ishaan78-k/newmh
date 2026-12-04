import {
  ActiveProtestState,
  CrowdPersonality,
  GameState,
  PerimeterSizeM,
  PoliceResponseLevel,
  ProtestLocationId,
  SecurityTelemetryState,
} from '../types/game';

export const EXTENDED_PROTEST_LOCATION_LABELS: Record<ProtestLocationId, string> = {
  vidhan_bhavan: 'Vidhan Bhavan',
  mantralaya: 'Mantralaya Secretariat',
  bmc: 'BMC Headquarters',
  party_hq: 'Party Headquarters',
  residence: 'Chief Minister / Leader Residence',
  mla_office: 'MLA / MP Constituency Office',
  rally_ground: 'Azad Maidan Rally Ground',
  opposition_hq: 'Opposition Party HQ',
};

export function createDefaultSecurityTelemetry(): SecurityTelemetryState {
  return {
    crowdPressure: 100,
    policeStrength: 86,
    securityPerimeterM: 100,
    militaryAuthorized: false,
    militaryActive: false,
    militarySoldiersDeployed: 0,
    militaryFatigue: 0,
    vehicleHealth: 100,
    playerHealth: 100,
    injuredCivilians: 0,
    injuredPolice: 0,
    injuredMilitary: 0,
    arrestedProtesters: 0,
    humanRightsInquiries: 0,
    courtCasesCount: 0,
    mediaCriticism: 12,
    oppositionProtestsCount: 0,
    residenceGatesClosed: true,
    hqGatesClosed: true,
    cctvActive: true,
    safeRoomActive: false,
    residenceBreached: false,
    evacuationRequested: false,
    securityCollapseGameOver: false,
  };
}

export function getCrowdPressureStageLabel(pressure: number): string {
  if (pressure >= 85) return 'Police Successfully Controlling Crowd';
  if (pressure >= 65) return 'Crowd Pushing Against Barricades';
  if (pressure >= 45) return 'Police Struggling to Hold Line';
  if (pressure >= 25) return 'Protesters Breaking Through Barricades';
  if (pressure >= 12) return 'Police Losing Control of Sectors';
  if (pressure > 0) return 'Critical Security Emergency';
  return 'CONTAINMENT COLLAPSED';
}

export function computeRecommendedPerimeter(crowdPressure: number): PerimeterSizeM {
  if (crowdPressure >= 82) return 100;
  if (crowdPressure >= 65) return 80;
  if (crowdPressure >= 48) return 60;
  if (crowdPressure >= 30) return 40;
  if (crowdPressure >= 15) return 20;
  return 10;
}

export function spawnDynamicProtest(
  state: GameState,
  params: {
    location: ProtestLocationId;
    title: string;
    reason: string;
    crowdCount?: number;
    personality?: CrowdPersonality;
    aggressionLevel?: number;
    armedLathiCount?: number;
    surroundCar?: boolean;
    againstPlayer?: boolean;
  }
): GameState {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  if (!next.news) next.news = [];
  if (!next.socialFeed) next.socialFeed = [];

  const crowdCount = Math.max(12, Math.min(120, params.crowdCount ?? (params.surroundCar ? 100 : 38)));
  const personality: CrowdPersonality =
    params.personality ?? (params.surroundCar ? 'aggressive' : 'angry');
  const aggressionLevel =
    params.aggressionLevel ??
    (personality === 'violent'
      ? 86
      : personality === 'aggressive'
      ? 68
      : personality === 'organised'
      ? 56
      : personality === 'angry'
      ? 48
      : 22);
  const armedLathiCount =
    params.armedLathiCount ??
    (personality === 'violent'
      ? Math.round(crowdCount * 0.4)
      : personality === 'aggressive'
      ? Math.round(crowdCount * 0.22)
      : 0);

  next.protest = {
    active: true,
    location: params.location,
    title: params.title,
    reason: params.reason,
    crowdCount,
    personality,
    aggressionLevel,
    armedLathiCount,
    policeCalled: true,
    policeOfficersDeployed: params.surroundCar ? 14 : 12,
    policeExitingVehicle: true,
    responseLevel: 'low',
    currentOrder: 'cordon',
    startedDay: next.day,
    durationSec: 0,
    againstPlayer: params.againstPlayer,
    surroundCar: params.surroundCar,
    militaryCalled: false,
    barricadesBreached: false,
    journalistsCount: 3,
    lastTacticalAction: params.surroundCar
      ? 'Protesters charging your convoy! Escort police exited vehicles to intercept and hold protective ring.'
      : 'Aggressive demonstrators rushing perimeter! Police squad deployed immediately to control crowd.',
  };

  // Initial pressure dips realistically on sudden large mobilization
  next.security.crowdPressure = Math.max(
    35,
    Math.min(88, Math.round(92 - crowdCount * 0.28 - aggressionLevel * 0.18))
  );
  next.security.securityPerimeterM = computeRecommendedPerimeter(next.security.crowdPressure);

  const locName = EXTENDED_PROTEST_LOCATION_LABELS[params.location];
  next.news.unshift({
    id: `news_dynprot_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `${crowdCount} Protesters Mobilize Outside ${locName}: ${params.title}`,
    summary: `${params.reason} Crowd mood: ${personality.toUpperCase()}. Live Crowd Pressure: ${next.security.crowdPressure}/100. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  return next;
}

/**
 * Periodic live simulation step (every 1.5s from React loop while in city) updating:
 * - 100-Point Crowd Pressure Meter
 * - Dynamic crowd growth & personality escalation
 * - Police Strength & Military fatigue
 * - Containment collapse (pressure === 0) vehicle/player health consequences & residence breach check
 */
export function stepSecurityAndCrowdPressure(state: GameState, dtSeconds = 1.5): GameState {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  const sec = next.security;

  if (!next.protest || !next.protest.active) {
    // Calm recovery outside active protests
    sec.crowdPressure = Math.min(100, Number((sec.crowdPressure + 4.5).toFixed(1)));
    sec.policeStrength = Math.min(100, Number((sec.policeStrength + 1.8).toFixed(1)));
    sec.militaryFatigue = Math.max(0, Number((sec.militaryFatigue - 3).toFixed(1)));
    sec.securityPerimeterM = 100;
    return next;
  }

  const protest = next.protest;
  protest.durationSec = (protest.durationSec || 0) + dtSeconds;
  if (protest.policeExitingVehicle && protest.durationSec >= 3) {
    protest.policeExitingVehicle = false;
  }

  const party = next.parties[next.playerPartyId];
  const trustPenaltyFactor = party ? Math.max(0, (60 - party.publicTrust) / 25) : 0.4;

  // Dynamic crowd growth if unaddressed
  if (
    protest.currentOrder === 'none' &&
    protest.crowdCount < 115 &&
    protest.durationSec % 6 < dtSeconds
  ) {
    protest.crowdCount = Math.min(120, protest.crowdCount + 3);
    if (protest.aggressionLevel > 62) {
      protest.armedLathiCount = Math.min(protest.crowdCount, protest.armedLathiCount + 1);
    }
  }

  // Upward pressure (pushing meter DOWN toward 0)
  const crowdStrain =
    (protest.crowdCount / 100) * 1.45 +
    (protest.aggressionLevel / 100) * 1.65 +
    (protest.armedLathiCount / 40) * 0.9 +
    trustPenaltyFactor * 0.65;

  // Police + Military control power (pulling meter UP toward 100)
  let controlPower = 0;
  if (protest.policeCalled) {
    const respMult =
      protest.responseLevel === 'high' ? 1.55 : protest.responseLevel === 'medium' ? 1.22 : 0.85;
    controlPower +=
      (sec.policeStrength / 100) *
      (0.95 + Math.min(24, protest.policeOfficersDeployed) / 20) *
      respMult;
  }
  if (sec.militaryActive && protest.militaryCalled) {
    const milEfficiency = Math.max(0.35, 1 - sec.militaryFatigue / 130);
    controlPower += (1.85 + sec.militarySoldiersDeployed / 14) * milEfficiency;
    sec.militaryFatigue = Math.min(100, Number((sec.militaryFatigue + 1.4).toFixed(1)));
  }
  if (protest.currentOrder === 'dialogue') {
    controlPower += 2.6;
    protest.aggressionLevel = Math.max(10, protest.aggressionLevel - 5);
  }
  if (sec.safeRoomActive && (protest.location === 'residence' || protest.location === 'party_hq')) {
    controlPower += 0.6;
  }

  const netDelta = (controlPower - crowdStrain) * (dtSeconds * 1.15);
  sec.crowdPressure = Math.max(0, Math.min(100, Number((sec.crowdPressure + netDelta).toFixed(1))));

  // If Police / Water Cannon / Military restored full 100/100 Crowd Pressure, transition to calm dispersal
  if (!protest.againstPlayer && sec.crowdPressure >= 100 && protest.durationSec >= 4.5) {
    if (protest.currentOrder !== 'dialogue' && protest.currentOrder !== 'lathi_charge') {
      protest.currentOrder = 'dialogue';
      protest.dispersalProgressSec = 0;
      protest.lastTacticalAction =
        'Crowd Pressure reached 100/100 — Security forces restored order; protesters dispersing peacefully!';
      if (!next.publicOrderHistory) next.publicOrderHistory = [];
      next.publicOrderHistory.unshift({
        id: `poh_ctrl_${Date.now()}`,
        day: next.day,
        title: protest.title,
        decision: protest.militaryCalled ? 'military_protection' : 'cordon',
        nextElectionImpact: 0.5,
        trustDelta: 1.0,
        summary: `Security perimeter stabilized Crowd Pressure at 100/100 and dispersed demonstrators peacefully.`,
      });
    }
  }

  // Fallback dispersal completion so solved protests ALWAYS clear protesters even while paused or indoors
  if (
    !protest.againstPlayer &&
    (protest.currentOrder === 'dialogue' || protest.currentOrder === 'lathi_charge')
  ) {
    protest.dispersalProgressSec = (protest.dispersalProgressSec || 0) + dtSeconds;
    if (protest.dispersalProgressSec >= 5.5) {
      next.protest = null;
      sec.militaryActive = false;
      sec.militarySoldiersDeployed = 0;
      sec.residenceBreached = false;
      return next;
    }
  }

  // Police strength wears down slightly during aggressive standoffs
  if (protest.policeCalled && protest.aggressionLevel > 50) {
    sec.policeStrength = Math.max(12, Number((sec.policeStrength - 0.55).toFixed(1)));
  }

  // Escalate crowd personality organically if pressure falls
  if (sec.crowdPressure <= 35 && protest.personality === 'angry') {
    protest.personality = 'aggressive';
    protest.aggressionLevel = Math.min(92, protest.aggressionLevel + 8);
  } else if (sec.crowdPressure <= 18 && protest.personality === 'aggressive') {
    protest.personality = 'violent';
    protest.aggressionLevel = Math.min(98, protest.aggressionLevel + 10);
    protest.barricadesBreached = true;
  }

  // Auto-adjust perimeter tightening during intense pressure unless military holds wide cordon
  const targetPerim = computeRecommendedPerimeter(sec.crowdPressure);
  if (targetPerim < sec.securityPerimeterM || (sec.militaryActive && sec.crowdPressure > 75)) {
    sec.securityPerimeterM = targetPerim;
  }

  // Residence breach risk when protesting outside residence/HQ
  if (
    (protest.location === 'residence' || protest.location === 'party_hq') &&
    sec.crowdPressure <= 20
  ) {
    const gateClosed =
      protest.location === 'residence' ? sec.residenceGatesClosed : sec.hqGatesClosed;
    if (!gateClosed || sec.crowdPressure <= 8) {
      sec.residenceBreached = true;
    }
  }

  // High response / violent clash causes non-graphic injury tally & arrests
  if (protest.responseLevel === 'high' && protest.crowdCount > 15 && protest.aggressionLevel > 55) {
    if (Math.random() < 0.35) sec.injuredCivilians += 1;
    if (Math.random() < 0.22) sec.injuredPolice += 1;
  } else if (protest.responseLevel === 'medium' && protest.policeCalled && Math.random() < 0.3) {
    sec.arrestedProtesters += 1;
    protest.crowdCount = Math.max(8, protest.crowdCount - 1);
  }

  if (sec.militaryActive && protest.personality === 'violent' && Math.random() < 0.12) {
    sec.injuredMilitary += 1;
  }

  // Attacking protesters breaching low-pressure cordon cause real danger to VIP / vehicle
  if (sec.crowdPressure > 0 && sec.crowdPressure < 40 && !sec.militaryActive && protest.aggressionLevel >= 55) {
    if (protest.surroundCar && Math.random() < 0.45) {
      sec.vehicleHealth = Math.max(10, sec.vehicleHealth - 2);
    } else if (!sec.safeRoomActive && Math.random() < 0.35) {
      sec.playerHealth = Math.max(10, sec.playerHealth - 1);
    }
  }

  // Containment collapse when Crowd Pressure reaches 0
  if (sec.crowdPressure <= 0) {
    sec.vehicleHealth = Math.max(0, sec.vehicleHealth - 12);
    if (!sec.safeRoomActive) {
      sec.playerHealth = Math.max(0, sec.playerHealth - (protest.surroundCar ? 10 : 8));
    }
    if (sec.vehicleHealth <= 0 || sec.playerHealth <= 0) {
      sec.securityCollapseGameOver = true;
      sec.securityCollapseReason =
        sec.playerHealth <= 0
          ? 'Police containment collapsed at 0/100 Crowd Pressure during violent unrest. Emergency medical evacuation triggered.'
          : 'VIP armored vehicle disabled after perimeter collapsed at 0/100 Crowd Pressure.';
    }
  }

  return next;
}

export function setPoliceResponseLevel(
  state: GameState,
  level: PoliceResponseLevel
): { nextState: GameState; summary: string } {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  if (!next.protest || !next.protest.active) {
    return { nextState: state, summary: 'No active street protest requires police crowd control.' };
  }

  const protest = next.protest;
  const sec = next.security;
  const party = next.parties[next.playerPartyId];

  protest.policeCalled = true;
  protest.responseLevel = level;
  protest.policeExitingVehicle = true;

  if (level === 'low') {
    protest.currentOrder = 'cordon';
    protest.policeOfficersDeployed = Math.max(8, protest.policeOfficersDeployed);
    protest.aggressionLevel = Math.max(15, protest.aggressionLevel - 10);
    sec.crowdPressure = Math.min(100, sec.crowdPressure + 8);
    protest.lastTacticalAction =
      'LOW RESPONSE: Loudspeaker warnings, public announcements, and dialogue line established.';
    return {
      nextState: next,
      summary: 'Police switched to LOW RESPONSE (warnings, announcements & crowd negotiation).',
    };
  }

  if (level === 'medium') {
    protest.currentOrder = 'cordon';
    protest.policeOfficersDeployed = Math.max(14, protest.policeOfficersDeployed + 4);
    protest.aggressionLevel = Math.max(20, protest.aggressionLevel - 14);
    sec.arrestedProtesters += Math.min(6, Math.max(2, Math.floor(protest.crowdCount * 0.08)));
    sec.crowdPressure = Math.min(100, sec.crowdPressure + 18);
    sec.securityPerimeterM = computeRecommendedPerimeter(sec.crowdPressure);
    protest.lastTacticalAction =
      'MEDIUM RESPONSE: Riot shields raised, extra steel barricades deployed, violent agitators arrested.';
    if (party) party.publicTrust = Math.max(8, Number((party.publicTrust - 1.2).toFixed(1)));
    return {
      nextState: next,
      summary:
        'Police switched to MEDIUM RESPONSE (riot shields, controlled dispersal & arrests of violent elements).',
    };
  }

  // HIGH RESPONSE: Emergency crowd-control operation, controlled lathi charge, stronger deployment, medical aid
  if (protest.againstPlayer) {
    return {
      nextState: next,
      summary:
        'Warning: High-force lathi charge against anti-corruption protesters triggers immediate constitutional crisis!',
    };
  }

  protest.currentOrder = 'lathi_charge';
  protest.policeOfficersDeployed = Math.max(20, protest.policeOfficersDeployed + 8);
  sec.crowdPressure = Math.min(100, sec.crowdPressure + 28);
  sec.securityPerimeterM = computeRecommendedPerimeter(sec.crowdPressure);
  sec.injuredCivilians += Math.max(2, Math.round(protest.crowdCount * 0.06));
  sec.injuredPolice += 1;
  sec.arrestedProtesters += Math.max(4, Math.round(protest.crowdCount * 0.1));
  sec.humanRightsInquiries += 1;
  sec.courtCasesCount += 1;
  sec.mediaCriticism = Math.min(100, sec.mediaCriticism + 22);
  sec.oppositionProtestsCount += 1;

  if (party) {
    party.publicTrust = Math.max(8, Number((party.publicTrust - 9.5).toFixed(1)));
  }
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 6.5).toFixed(1));
  protest.lastTacticalAction =
    'HIGH RESPONSE: Emergency controlled lathi charge & medical aid teams active. Human Rights & Court scrutiny triggered.';

  next.news.unshift({
    id: `news_highresp_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `High-Level Police Lathi Charge Outside ${EXTENDED_PROTEST_LOCATION_LABELS[protest.location]} Sparks Inquiries`,
    summary: `Emergency crowd-control cleared barricades, but civilian & police injuries triggered Media Criticism, Human Rights inquiry #${sec.humanRightsInquiries}, and Court scrutiny (-6.5 Next Poll).`,
    isFictionalDisclaimer: true,
  });

  return {
    nextState: next,
    summary:
      'HIGH RESPONSE active: Controlled lathi charge & medical aid deployed. Human Rights inquiry & media backlash recorded!',
  };
}

export type ConvoyTacticalOptionId =
  | 'additional_police'
  | 'convoy_protection'
  | 'military_assistance'
  | 'negotiate'
  | 'alternative_exit'
  | 'wait_controlled';

export function executeConvoyTacticalOption(
  state: GameState,
  option: ConvoyTacticalOptionId
): { nextState: GameState; authorized: boolean; summary: string } {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  if (!next.protest || !next.protest.active) {
    return { nextState: state, authorized: true, summary: 'No active blockade around convoy.' };
  }

  const sec = next.security;
  const protest = next.protest;
  const party = next.parties[next.playerPartyId];

  switch (option) {
    case 'additional_police': {
      protest.policeCalled = true;
      protest.policeExitingVehicle = true;
      protest.policeOfficersDeployed = Math.min(28, protest.policeOfficersDeployed + 8);
      sec.policeStrength = Math.min(100, sec.policeStrength + 12);
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 16);
      protest.currentOrder = 'cordon';
      protest.lastTacticalAction =
        'Option A: Backup police vans arrived — doors opened, officers exited and reinforced shield ring.';
      return {
        nextState: next,
        authorized: true,
        summary: 'Additional police reinforcements deployed from backup vans around your convoy.',
      };
    }

    case 'convoy_protection': {
      protest.policeCalled = true;
      protest.policeExitingVehicle = true;
      protest.policeOfficersDeployed = Math.max(16, protest.policeOfficersDeployed + 6);
      protest.currentOrder = 'cordon';
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 18);
      sec.vehicleHealth = Math.min(100, sec.vehicleHealth + 8);
      protest.lastTacticalAction =
        'Option B: Escort SUV doors swung open; VIP Close Protection Team formed armored shield box around your SUV.';
      return {
        nextState: next,
        authorized: true,
        summary: 'Emergency Convoy Protection activated — escort officers exited SUVs to guard your vehicle!',
      };
    }

    case 'military_assistance': {
      // Strict exceptional emergency + legal/government authorization gate!
      const isExceptionalEmergency =
        sec.crowdPressure <= 58 ||
        protest.crowdCount >= 65 ||
        protest.personality === 'violent' ||
        sec.vehicleHealth <= 80 ||
        sec.residenceBreached;

      if (!isExceptionalEmergency) {
        return {
          nextState: next,
          authorized: false,
          summary:
            'Authorization Denied: Military assistance requires an exceptional emergency (Crowd Pressure ≤58, violent crowd, 65+ blockade, or breach). Use Police first.',
        };
      }
      if (protest.againstPlayer) {
        return {
          nextState: next,
          authorized: false,
          summary:
            'Legal Refusal: Courts & Governor prohibit military deployment against citizens protesting a criminal/corruption allegation against leadership.',
        };
      }

      sec.militaryAuthorized = true;
      sec.militaryActive = true;
      sec.militarySoldiersDeployed = 12;
      protest.policeCalled = true;
      protest.militaryCalled = true;
      protest.policeExitingVehicle = true;
      protest.currentOrder = 'military_protection';
      protest.militaryAuthorizationNote =
        'Section-144 Exceptional Emergency & State Home Dept Authorization Granted.';
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 32);
      sec.securityPerimeterM = computeRecommendedPerimeter(sec.crowdPressure);
      sec.mediaCriticism = Math.min(100, sec.mediaCriticism + 10);
      if (party) party.publicTrust = Math.max(10, Number((party.publicTrust - 2.5).toFixed(1)));
      protest.lastTacticalAction =
        'Option C: Military vehicles arrived, soldiers exited & formed adjustable Protective Square holding protesters outside perimeter.';

      next.news.unshift({
        id: `news_milauth_${Date.now()}`,
        day: next.day,
        category: 'GOVERNMENT',
        headline: `Emergency Military Protective Square (${sec.securityPerimeterM}m) Holding Crowd Outside VIP Perimeter`,
        summary: `Following Home Dept emergency authorization, Army escort trucks arrived, soldiers exited vehicles, and locked down the Protective Square while protesters push outside the cordon.`,
        isFictionalDisclaimer: true,
      });

      return {
        nextState: next,
        authorized: true,
        summary: `Military Assistance Authorized (${sec.securityPerimeterM}m Protective Square holding crowd back)!`,
      };
    }

    case 'negotiate': {
      const cost = party && party.treasuryCr >= 4 ? 4 : 0;
      if (party && cost > 0) party.treasuryCr = Number((party.treasuryCr - cost).toFixed(1));
      if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 3.5).toFixed(1)));
      next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 2.0).toFixed(1));
      protest.currentOrder = 'dialogue';
      protest.aggressionLevel = Math.max(10, protest.aggressionLevel - 28);
      protest.crowdCount = Math.max(10, Math.round(protest.crowdCount * 0.55));
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 26);
      protest.lastTacticalAction =
        'Option D: Direct negotiation & relief package calming crowd aggression.';
      return {
        nextState: next,
        authorized: true,
        summary: `Negotiated with protest delegation (₹${cost} Cr relief) — crowd calming & +3.5% Public Trust!`,
      };
    }

    case 'alternative_exit': {
      if (sec.crowdPressure < 22 && !sec.militaryActive) {
        return {
          nextState: next,
          authorized: false,
          summary:
            'Exit Blocked: Crowd Pressure is too critical (<22) without Military/Police corridor. Deploy Military or reinforce police first!',
        };
      }
      next.protest = null;
      sec.militaryActive = false;
      sec.militarySoldiersDeployed = 0;
      sec.residenceBreached = false;
      sec.evacuationRequested = true;
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 25);
      next.publicOrderHistory.unshift({
        id: `poh_exit_${Date.now()}`,
        day: next.day,
        title: protest.title,
        decision: 'evacuation',
        nextElectionImpact: -0.5,
        trustDelta: -1,
        summary: 'Convoy slipped through secured alternative side-lane corridor under escort.',
      });
      return {
        nextState: next,
        authorized: true,
        summary: 'Alternative Emergency Exit Route cleared — VIP convoy evacuated safely!',
      };
    }

    case 'wait_controlled': {
      protest.policeCalled = true;
      protest.currentOrder = 'cordon';
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 14);
      protest.aggressionLevel = Math.max(15, protest.aggressionLevel - 10);
      protest.lastTacticalAction =
        'Option F: Holding inside armored SUV while police/military steadily restore 100/100 containment.';
      return {
        nextState: next,
        authorized: true,
        summary: 'Holding position inside armored SUV while security perimeter stabilizes crowd.',
      };
    }
  }
}

export function adjustSecurityPerimeter(state: GameState, targetM: PerimeterSizeM): GameState {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  next.security.securityPerimeterM = targetM;
  return next;
}

export function performResidenceOrHqSecurityAction(
  state: GameState,
  action:
    | 'toggle_residence_gates'
    | 'toggle_hq_gates'
    | 'toggle_cctv'
    | 'toggle_safe_room'
    | 'reinforce_guards'
    | 'emergency_evacuate'
): { nextState: GameState; summary: string } {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  const sec = next.security;

  switch (action) {
    case 'toggle_residence_gates':
      sec.residenceGatesClosed = !sec.residenceGatesClosed;
      return {
        nextState: next,
        summary: sec.residenceGatesClosed
          ? 'Living Bungalow compound iron gates LOCKED with armed guard post.'
          : 'Living Bungalow compound gates opened for authorized vehicles.',
      };
    case 'toggle_hq_gates':
      sec.hqGatesClosed = !sec.hqGatesClosed;
      return {
        nextState: next,
        summary: sec.hqGatesClosed
          ? 'Party HQ compound perimeter gates LOCKED.'
          : 'Party HQ gates opened.',
      };
    case 'toggle_cctv':
      sec.cctvActive = !sec.cctvActive;
      return {
        nextState: next,
        summary: sec.cctvActive
          ? 'Perimeter CCTV surveillance grid ONLINE (gate & street monitoring).'
          : 'Perimeter CCTV placed on standby.',
      };
    case 'toggle_safe_room':
      sec.safeRoomActive = !sec.safeRoomActive;
      if (sec.safeRoomActive) {
        next.worldZone = 'living_bungalow_interior';
      }
      return {
        nextState: next,
        summary: sec.safeRoomActive
          ? 'Secured inside reinforced Living Bungalow Safe Room — protected from street breach!'
          : 'Exited Safe Room lockdown.',
      };
    case 'reinforce_guards':
      sec.policeStrength = Math.min(100, sec.policeStrength + 15);
      sec.crowdPressure = Math.min(100, sec.crowdPressure + 20);
      sec.residenceBreached = false;
      if (next.protest?.active) {
        next.protest.policeCalled = true;
        next.protest.policeOfficersDeployed = Math.min(28, next.protest.policeOfficersDeployed + 8);
      }
      return {
        nextState: next,
        summary: 'Reinforced residence & HQ perimeter guards — Crowd Pressure improved (+20).',
      };
    case 'emergency_evacuate':
      sec.evacuationRequested = true;
      sec.safeRoomActive = false;
      sec.residenceBreached = false;
      if (next.protest?.active && (next.protest.location === 'residence' || next.protest.location === 'party_hq')) {
        next.protest = null;
        sec.militaryActive = false;
        sec.militarySoldiersDeployed = 0;
      }
      sec.crowdPressure = 90;
      next.worldZone = 'mumbai_city';
      return {
        nextState: next,
        summary: 'Emergency Armed Helicopter/Convoy Evacuation completed safely to Mumbai Civic Command!',
      };
  }
}

export function recoverFromSecurityCollapse(state: GameState): GameState {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  if (party) party.publicTrust = Math.max(12, Number((party.publicTrust - 12).toFixed(1)));
  next.security = {
    ...createDefaultSecurityTelemetry(),
    crowdPressure: 75,
    policeStrength: 65,
    vehicleHealth: 85,
    playerHealth: 80,
    securityCollapseGameOver: false,
    securityCollapseReason: undefined,
  };
  if (next.protest) next.protest.active = false;
  next.worldZone = 'living_bungalow_interior';
  return next;
}
