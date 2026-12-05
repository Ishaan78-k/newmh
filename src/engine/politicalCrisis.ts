import {
  CorruptionAllegationType,
  CorruptionCase,
  DissatisfiedMeetingState,
  ElectionType,
  GameState,
  OppositionModeState,
  Politician,
} from '../types/game';
import {
  createDefaultSecurityTelemetry,
  spawnDynamicProtest,
} from './securitySimulation';

export function createDefaultDissatisfiedMeeting(): DissatisfiedMeetingState {
  return {
    lastMeetingDay: 0,
    meetingLocation: 'residence',
    crisisUnlocked: false,
    activeMeetingOpen: false,
    attendeeIds: [],
    keyDemands: [],
  };
}

export function createDefaultOppositionMode(): OppositionModeState {
  return {
    active: false,
    electionTypeLost: 'vidhan_sabha',
    rulingPartyName: 'Opposition Coalition',
    leaderOfOppositionName: 'Leader of Opposition',
    shadowCabinetReadiness: 40,
    questionsAsked: 0,
    protestsOrganized: 0,
    pressConferencesHeld: 0,
    constituencyIssuesRaised: 0,
    membersRecruited: 0,
    coalitionAlliesBuilt: 0,
    momentumScore: 35,
  };
}

export function getDissatisfiedRepresentatives(state: GameState): Politician[] {
  return Object.values(state.politicians).filter((p) => {
    if (p.partyId !== state.playerPartyId || p.id === 'pol_player_president' || p.status !== 'active') {
      return false;
    }
    const sat = p.satisfaction ?? 70;
    const trust = p.trust ?? 70;
    return sat < 54 || p.loyalty < 54 || trust < 52;
  });
}

export function getDissatisfactionThresholdTier(count: number): {
  level: 'calm' | 'tension' | 'disagreements' | 'serious_warning' | 'party_crisis';
  label: string;
  crisisUnlocked: boolean;
} {
  if (count >= 20) {
    return {
      level: 'party_crisis',
      label: `${count} Dissatisfied — PARTY CRISIS (Emergency Meeting Unlocked!)`,
      crisisUnlocked: true,
    };
  }
  if (count >= 15) {
    return {
      level: 'serious_warning',
      label: `${count} Dissatisfied — Serious Revolt Warning`,
      crisisUnlocked: false,
    };
  }
  if (count >= 10) {
    return {
      level: 'disagreements',
      label: `${count} Dissatisfied — Major Policy Disagreements`,
      crisisUnlocked: false,
    };
  }
  if (count >= 5) {
    return {
      level: 'tension',
      label: `${count} Dissatisfied — Growing Internal Tension`,
      crisisUnlocked: false,
    };
  }
  return {
    level: 'calm',
    label: `${count} Dissatisfied — Party Discipline Stable`,
    crisisUnlocked: false,
  };
}

export function seedDissatisfiedMembers(state: GameState, targetCount = 22): GameState {
  const next = structuredClone(state);
  const candidates = Object.values(next.politicians)
    .filter(
      (p) =>
        p.partyId === next.playerPartyId &&
        p.id !== 'pol_player_president' &&
        p.status === 'active'
    )
    .sort((a, b) => (a.loyalty ?? 70) - (b.loyalty ?? 70));

  const ministryNames = next.stateGovernment.ministries.map((m) => m.name);
  let updated = 0;
  for (const pol of candidates) {
    if (updated >= targetCount) break;
    pol.satisfaction = Math.max(24, Math.min(44, (pol.satisfaction ?? 70) - 34));
    pol.loyalty = Math.max(30, Math.min(49, pol.loyalty - 26));
    pol.trust = Math.max(28, Math.min(48, (pol.trust ?? 70) - 24));
    pol.ambition = Math.min(95, (pol.ambition ?? 62) + 18);
    pol.defectionProbability = Math.min(82, (pol.defectionProbability ?? 12) + 32);
    pol.demandsMinistry = ministryNames[updated % Math.max(1, ministryNames.length)] || 'Urban Development';
    updated++;
  }

  const dis = getDissatisfiedRepresentatives(next);
  next.dissatisfiedMeeting = {
    ...(next.dissatisfiedMeeting || createDefaultDissatisfiedMeeting()),
    crisisUnlocked: dis.length >= 20,
    attendeeIds: dis.slice(0, 26).map((p) => p.id),
    keyDemands: [
      'Cabinet & MoS portfolio reshuffle for sidelined MLAs/MPs',
      '₹14 Cr immediate constituency development fund release',
      'Rollback of sudden tax hike & unilateral executive directives',
    ],
  };

  return next;
}

export function openEmergencyPartyMeeting(
  state: GameState,
  location: 'residence' | 'party_hq'
): GameState {
  const next = structuredClone(state);
  const dis = getDissatisfiedRepresentatives(next);
  next.worldZone = location === 'residence' ? 'living_bungalow_interior' : 'party_hq_interior';
  next.dissatisfiedMeeting = {
    ...(next.dissatisfiedMeeting || createDefaultDissatisfiedMeeting()),
    meetingLocation: location,
    crisisUnlocked: dis.length >= 20,
    activeMeetingOpen: true,
    attendeeIds: dis.slice(0, 28).map((p) => p.id),
    keyDemands: [
      'Immediate ministry allocation or committee chairmanship',
      'Constituency works & local irrigation/road grants',
      'Consultative voice before policy & ticket decisions',
    ],
  };
  return next;
}

export type EmergencyMeetingChoiceId =
  | 'compromise'
  | 'reshuffle_ministries'
  | 'increase_funds'
  | 'promise_leadership'
  | 'reject_demands'
  | 'private_discussion';

export function resolveEmergencyPartyMeeting(
  state: GameState,
  choice: EmergencyMeetingChoiceId
): { nextState: GameState; summary: string; defectionsCount: number; noConfidenceTriggered: boolean } {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  const attendees = (next.dissatisfiedMeeting?.attendeeIds || [])
    .map((id) => next.politicians[id])
    .filter(Boolean);
  const targetPool =
    attendees.length > 0 ? attendees : getDissatisfiedRepresentatives(next);

  let summary = '';
  let defectionsCount = 0;
  let noConfidenceTriggered = false;

  if (choice === 'compromise') {
    for (const pol of targetPool) {
      pol.satisfaction = Math.min(88, (pol.satisfaction ?? 45) + 22);
      pol.loyalty = Math.min(88, pol.loyalty + 15);
      pol.trust = Math.min(86, (pol.trust ?? 48) + 14);
      pol.defectionProbability = Math.max(5, (pol.defectionProbability ?? 35) - 22);
    }
    if (next.stateGovernment.formed) {
      next.stateGovernment.stability = Math.min(100, next.stateGovernment.stability + 8);
    }
    summary = `Agreed to policy compromise with ${targetPool.length} dissatisfied MLAs/MPs — rebellion cooled!`;
  } else if (choice === 'reshuffle_ministries') {
    const sortedSeekers = [...targetPool].sort(
      (a, b) => (b.ambition ?? 60) + b.leadership - ((a.ambition ?? 60) + a.leadership)
    );
    const openOrSwap = next.stateGovernment.ministries.slice(-4);
    sortedSeekers.slice(0, openOrSwap.length).forEach((seeker, idx) => {
      openOrSwap[idx].ministerId = seeker.id;
      seeker.satisfaction = Math.min(94, (seeker.satisfaction ?? 40) + 34);
      seeker.loyalty = Math.min(92, seeker.loyalty + 24);
      seeker.defectionProbability = 6;
    });
    for (const pol of sortedSeekers.slice(openOrSwap.length)) {
      pol.satisfaction = Math.min(82, (pol.satisfaction ?? 45) + 16);
      pol.loyalty = Math.min(84, pol.loyalty + 10);
      pol.defectionProbability = Math.max(8, (pol.defectionProbability ?? 35) - 14);
    }
    summary = `Executed Cabinet & MoS Reshuffle for senior dissidents (${Math.min(openOrSwap.length, sortedSeekers.length)} portfolios reassigned).`;
  } else if (choice === 'increase_funds') {
    const cost = party && party.treasuryCr >= 14 ? 14 : Math.min(party?.treasuryCr || 0, 6);
    if (party) party.treasuryCr = Number((party.treasuryCr - cost).toFixed(1));
    for (const pol of targetPool) {
      pol.satisfaction = Math.min(90, (pol.satisfaction ?? 45) + 24);
      pol.loyalty = Math.min(88, pol.loyalty + 16);
      pol.defectionProbability = Math.max(6, (pol.defectionProbability ?? 35) - 20);
    }
    summary = `Released ₹${cost} Cr constituency development grants across ${targetPool.length} members' segments.`;
  } else if (choice === 'promise_leadership') {
    for (const pol of targetPool) {
      pol.satisfaction = Math.min(88, (pol.satisfaction ?? 45) + 20);
      pol.loyalty = Math.min(86, pol.loyalty + 14);
      pol.trust = Math.min(84, (pol.trust ?? 48) + 10);
      pol.defectionProbability = Math.max(8, (pol.defectionProbability ?? 35) - 18);
    }
    summary = `Promised whip, board chairmanship & DyCM panel consideration to rebel MLAs/MPs.`;
  } else if (choice === 'private_discussion') {
    for (const pol of targetPool) {
      pol.satisfaction = Math.min(85, (pol.satisfaction ?? 45) + 18);
      pol.loyalty = Math.min(84, pol.loyalty + 14);
      pol.trust = Math.min(85, (pol.trust ?? 48) + 16);
      pol.relationshipWithPlayer = Math.min(95, pol.relationshipWithPlayer + 14);
      pol.defectionProbability = Math.max(8, (pol.defectionProbability ?? 35) - 18);
    }
    summary = `Closed-door 1-on-1 talks calmed ${targetPool.length} representatives cleanly.`;
  } else {
    // REJECT DEMANDS -> Real resignations, defections & potential government collapse!
    const rivalParties = Object.values(next.parties).filter(
      (p) => p.id !== next.playerPartyId && !p.isIndependentGroup
    );
    const toDefect = targetPool.slice(0, Math.min(targetPool.length, 10));
    toDefect.forEach((pol, idx) => {
      const targetParty = rivalParties[idx % Math.max(1, rivalParties.length)];
      if (targetParty) {
        pol.partyId = targetParty.id;
        pol.status = 'active';
        pol.satisfaction = 76;
        pol.loyalty = 82;
        defectionsCount += 1;
        if (next.houseWinners) {
          for (const list of Object.values(next.houseWinners)) {
            if (!Array.isArray(list)) continue;
            for (const rec of list) {
              if (rec.politicianId === pol.id) {
                rec.currentPartyId = targetParty.id;
                rec.switchedOrSplitAtDay = next.day;
                rec.statusNote = `Defected to ${targetParty.shortName}`;
              }
            }
          }
        }
        if (next.liveElection?.completed) {
          for (const cState of Object.values(next.liveElection.constituencies)) {
            if (cState.candidates[0]?.candidateId === pol.id && cState.declaredWinnerPartyId !== targetParty.id) {
              const oldPid = cState.declaredWinnerPartyId;
              if (oldPid && next.liveElection.seatTally[oldPid]) {
                next.liveElection.seatTally[oldPid].won = Math.max(0, next.liveElection.seatTally[oldPid].won - 1);
              }
              if (!next.liveElection.seatTally[targetParty.id]) {
                next.liveElection.seatTally[targetParty.id] = { leading: 0, won: 0 };
              }
              next.liveElection.seatTally[targetParty.id].won += 1;
              cState.candidates[0].partyId = targetParty.id;
              cState.declaredWinnerPartyId = targetParty.id;
              cState.leadingPartyId = targetParty.id;
            }
          }
        }
      } else {
        pol.status = 'resigned';
        defectionsCount += 1;
      }
    });
    if (next.stateGovernment.formed) {
      next.stateGovernment.stability = Math.max(15, next.stateGovernment.stability - 28);
      next.stateGovernment.noConfidenceActive = true;
      next.stateGovernment.noConfidenceReason = `${defectionsCount} dissatisfied MLAs resigned & defected after demands were rejected in Emergency Party Meeting!`;
      noConfidenceTriggered = true;
    }
    if (party) party.publicTrust = Math.max(10, Number((party.publicTrust - 6).toFixed(1)));
    summary = `Demands rejected! ${defectionsCount} MLAs/MPs resigned & joined opposition — No-Confidence threat active!`;
  }

  const remainingDis = getDissatisfiedRepresentatives(next);
  next.dissatisfiedMeeting = {
    ...(next.dissatisfiedMeeting || createDefaultDissatisfiedMeeting()),
    lastMeetingDay: next.day,
    activeMeetingOpen: false,
    crisisUnlocked: remainingDis.length >= 20,
    attendeeIds: remainingDis.map((p) => p.id),
    lastOutcome: summary,
  };

  next.news.unshift({
    id: `news_emgmeet_${Date.now()}`,
    day: next.day,
    category: defectionsCount > 0 ? 'BREAKING' : 'PARTY',
    headline: defectionsCount > 0 ? `SPLIT ALERT: ${defectionsCount} Lawmakers Quit After Tense Party Summit` : `Emergency Party Summit Stabilizes Dissident Lawmakers`,
    summary,
    isFictionalDisclaimer: true,
  });

  if (
    choice !== 'reject_demands' &&
    next.protest?.active &&
    next.protest.location === 'party_hq' &&
    !next.protest.againstPlayer
  ) {
    next.protest.currentOrder = 'dialogue';
    next.protest.dispersalProgressSec = 0;
    next.protest.lastTacticalAction = 'Party summit calmed dissidents — HQ protest dispersing!';
  }

  return { nextState: next, summary, defectionsCount, noConfidenceTriggered };
}

export function createInitialCorruptionCases(state: GameState): CorruptionCase[] {
  const playerPols = Object.values(state.politicians).filter(
    (p) => p.partyId === state.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active'
  );
  const allPols = Object.values(state.politicians).filter(
    (p) => p.id !== 'pol_player_president' && p.status === 'active'
  );
  const pick1 = playerPols[2] || allPols[0];
  const pick2 = playerPols[5] || allPols[1];
  const pick3 = allPols.find((p) => p.partyId !== state.playerPartyId) || allPols[2];

  const cases: CorruptionCase[] = [];
  if (pick1) {
    cases.push({
      id: `corr_${pick1.id}_bribe`,
      politicianId: pick1.id,
      politicianName: pick1.fullName,
      partyId: pick1.partyId,
      houseRole: pick1.houseRole || 'MLA',
      district: pick1.district,
      constituencyName: pick1.district + ' Central',
      allegationType: 'illegal_contract',
      title: 'Municipal Road Tender Kickback & Substandard Material Scandal',
      description: `Whistleblower files allege ₹42 Cr kickbacks routed through shell sub-contractors approved by ${pick1.fullName}'s office.`,
      amountCr: 42,
      evidenceLevel: 44, // Below 65 arrest threshold -> requires lawful investigation first!
      legalThresholdMet: false,
      status: 'reported',
      commissionerCalled: false,
      lawfulInvestigationOrdered: false,
      immediateInvestigationRequested: false,
      reportRequested: false,
      interferedByPlayer: false,
      playerUnderInvestigation: false,
      leakOccurred: false,
      visitedSceneIn3D: false,
      dayReported: state.day,
    });
  }
  if (pick2) {
    cases.push({
      id: `corr_${pick2.id}_land`,
      politicianId: pick2.id,
      politicianName: pick2.fullName,
      partyId: pick2.partyId,
      houseRole: pick2.houseRole || 'MP',
      district: pick2.district,
      constituencyName: pick2.district + ' Development Zone',
      allegationType: 'land_irregularity',
      title: 'Reserved Civic Plot Conversion & Fund Misuse Inquiry',
      description: `Audit papers highlight irregular MIDC/civic land allotment and ₹68 Cr diversion under ${pick2.fullName}'s recommendation.`,
      amountCr: 68,
      evidenceLevel: 68, // Meets legal threshold >= 65
      legalThresholdMet: true,
      status: 'investigating',
      commissionerCalled: false,
      lawfulInvestigationOrdered: true,
      immediateInvestigationRequested: false,
      reportRequested: false,
      interferedByPlayer: false,
      playerUnderInvestigation: false,
      leakOccurred: false,
      visitedSceneIn3D: false,
      dayReported: state.day,
    });
  }
  if (pick3) {
    cases.push({
      id: `corr_${pick3.id}_abuse`,
      politicianId: pick3.id,
      politicianName: pick3.fullName,
      partyId: pick3.partyId,
      houseRole: pick3.houseRole || 'MLA',
      district: pick3.district,
      constituencyName: pick3.district + ' North',
      allegationType: 'bribery',
      title: 'Irrigation Contractor Bribery & Extortion Complaint',
      description: `Local farmers and engineers accuse ${pick3.fullName} of demanding ₹19 Cr commission to clear dam canal bills.`,
      amountCr: 19,
      evidenceLevel: 38,
      legalThresholdMet: false,
      status: 'reported',
      commissionerCalled: false,
      lawfulInvestigationOrdered: false,
      immediateInvestigationRequested: false,
      reportRequested: false,
      interferedByPlayer: false,
      playerUnderInvestigation: false,
      leakOccurred: false,
      visitedSceneIn3D: false,
      dayReported: state.day,
    });
  }
  return cases;
}

export function triggerFreshCorruptionCase(state: GameState): GameState {
  const next = structuredClone(state);
  if (!next.corruptionCases) next.corruptionCases = [];
  const existingIds = new Set(next.corruptionCases.map((c) => c.politicianId));
  const pool = Object.values(next.politicians).filter(
    (p) =>
      p.partyId === next.playerPartyId &&
      p.id !== 'pol_player_president' &&
      p.status === 'active' &&
      !existingIds.has(p.id)
  );
  const target = pool[0] || Object.values(next.politicians).find((p) => p.id !== 'pol_player_president' && !existingIds.has(p.id));
  if (!target) return state;

  const types: CorruptionAllegationType[] = ['bribery', 'fund_misuse', 'land_irregularity', 'illegal_contract', 'abuse_of_power'];
  const algType = types[next.corruptionCases.length % types.length];
  const amount = 25 + ((next.day * 13) % 70);

  next.corruptionCases.unshift({
    id: `corr_${target.id}_${Date.now()}`,
    politicianId: target.id,
    politicianName: target.fullName,
    partyId: target.partyId,
    houseRole: target.houseRole || 'MLA',
    district: target.district,
    constituencyName: `${target.district} Constituency`,
    allegationType: algType,
    title: `${algType.replace('_', ' ').toUpperCase()} Dossier Against ${target.fullName}`,
    description: `Anti-Corruption Bureau received documentary complaint alleging ₹${amount} Cr ${algType.replace('_', ' ')} in ${target.district}.`,
    amountCr: amount,
    evidenceLevel: 46,
    legalThresholdMet: false,
    status: 'reported',
    commissionerCalled: false,
    lawfulInvestigationOrdered: false,
    immediateInvestigationRequested: false,
    reportRequested: false,
    interferedByPlayer: false,
    playerUnderInvestigation: false,
    leakOccurred: false,
    visitedSceneIn3D: false,
    dayReported: next.day,
  });
  return next;
}

export function markVisitedCorruptionScene(state: GameState, caseId: string): { nextState: GameState; summary: string } {
  const next = structuredClone(state);
  const c = (next.corruptionCases || []).find((x) => x.id === caseId);
  if (!c) return { nextState: state, summary: 'Case not found.' };
  if (!c.visitedSceneIn3D) {
    c.visitedSceneIn3D = true;
    c.evidenceLevel = Math.min(100, c.evidenceLevel + 14);
    c.legalThresholdMet = c.evidenceLevel >= 65;
  }
  c.lastActionNote = `Visited ${c.constituencyName} in 3D: met investigators, citizens & journalists on site (+14% verified evidence).`;
  return {
    nextState: next,
    summary: `Arrived at ${c.politicianName}'s office in 3D! Investigators, citizens & camera crews present (Evidence: ${c.evidenceLevel}/100).`,
  };
}

export function executePoliceCommissionerCommand(
  state: GameState,
  caseId: string,
  command:
    | 'call_commissioner'
    | 'order_lawful_investigation'
    | 'request_immediate_investigation'
    | 'request_arrest'
    | 'request_report'
): { nextState: GameState; allowed: boolean; summary: string } {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  const c = (next.corruptionCases || []).find((x) => x.id === caseId);
  if (!c) return { nextState: state, allowed: false, summary: 'Corruption dossier not found.' };
  const party = next.parties[next.playerPartyId];

  if (command === 'call_commissioner') {
    c.commissionerCalled = true;
    c.lastActionNote = 'Police Commissioner briefed on legal file & local law-and-order posture.';
    return {
      nextState: next,
      allowed: true,
      summary: `Mumbai Police Commissioner on secure line regarding ${c.politicianName}.`,
    };
  }

  if (command === 'order_lawful_investigation') {
    c.commissionerCalled = true;
    c.lawfulInvestigationOrdered = true;
    if (c.status === 'reported' || c.status === 'shielded') c.status = 'investigating';
    c.evidenceLevel = Math.min(100, c.evidenceLevel + 25);
    c.legalThresholdMet = c.evidenceLevel >= 65;
    if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 2.0).toFixed(1)));
    c.lastActionNote = `Lawful ACB/Police investigation active (Evidence: ${c.evidenceLevel}/100).`;
    return {
      nextState: next,
      allowed: true,
      summary: `Lawful Investigation Ordered against ${c.politicianName} — Evidence stands at ${c.evidenceLevel}/100.`,
    };
  }

  if (command === 'request_immediate_investigation') {
    c.commissionerCalled = true;
    c.lawfulInvestigationOrdered = true;
    c.immediateInvestigationRequested = true;
    if (c.status === 'reported' || c.status === 'shielded') c.status = 'investigating';
    c.evidenceLevel = Math.min(100, c.evidenceLevel + 34);
    c.legalThresholdMet = c.evidenceLevel >= 65;
    c.lastActionNote = `Fast-track forensic audit launched (Evidence: ${c.evidenceLevel}/100).`;
    return {
      nextState: next,
      allowed: true,
      summary: `Immediate Investigation launched — Forensic team gathered evidence (${c.evidenceLevel}/100).`,
    };
  }

  if (command === 'request_report') {
    c.commissionerCalled = true;
    c.reportRequested = true;
    if (c.status === 'reported') c.status = 'investigating';
    c.evidenceLevel = Math.min(100, c.evidenceLevel + 18);
    c.legalThresholdMet = c.evidenceLevel >= 65;
    if (c.legalThresholdMet && c.status !== 'arrested') c.status = 'report_ready';
    c.reportSummary = `Forensic Report (${c.politicianName}): Audit confirms ₹${c.amountCr} Cr discrepancy trail. Admissible evidence ${c.evidenceLevel}/100 — ${
      c.legalThresholdMet
        ? 'LEGAL THRESHOLD MET FOR ARREST WARRANT.'
        : 'Needs additional investigation before arrest.'
    }`;
    c.lastActionNote = c.reportSummary;
    return {
      nextState: next,
      allowed: true,
      summary: c.reportSummary,
    };
  }

  // STRICT LEGAL RULE FOR ARREST: Requires evidenceLevel >= 65 && legalThresholdMet!
  if (!c.legalThresholdMet || c.evidenceLevel < 65) {
    next.security.mediaCriticism = Math.min(100, next.security.mediaCriticism + 8);
    c.lastActionNote = `ARREST DENIED BY COMMISSIONER: Evidence (${c.evidenceLevel}/100) is below the 65/100 legal threshold. Order lawful investigation or request report first!`;
    return {
      nextState: next,
      allowed: false,
      summary: `Illegal Arrest Blocked: Commissioner requires ≥65/100 verified evidence (currently ${c.evidenceLevel}/100). Order investigation first!`,
    };
  }

  c.status = 'arrested';
  const accusedPol = next.politicians[c.politicianId];
  if (accusedPol) {
    accusedPol.status = 'suspended';
    accusedPol.loyalty = 15;
  }
  if (party) {
    party.publicTrust = Math.min(99, Number((party.publicTrust + 4.5).toFixed(1)));
  }
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 2.0).toFixed(1));
  c.lastActionNote = `Lawfully arrested on strong evidence (${c.evidenceLevel}/100). Supporters rallying outside constituency office!`;

  // Section 9: Accused politician's loyalists protest outside MLA/MP office!
  const withProtest = spawnDynamicProtest(next, {
    location: 'mla_office',
    title: `${c.politicianName} Supporters Protest Arrest`,
    reason: `Supporters of ${c.politicianName} block the MLA/MP Constituency Office following court-backed corruption arrest, while civic groups welcome the crackdown.`,
    crowdCount: 46,
    personality: 'angry',
    aggressionLevel: 58,
    againstPlayer: false,
  });

  withProtest.news.unshift({
    id: `news_arrest_${Date.now()}`,
    day: withProtest.day,
    category: 'BREAKING',
    headline: `ARRESTED ON SOLID EVIDENCE: ${c.politicianName} Detained Over ₹${c.amountCr} Cr Case`,
    summary: `Police Commissioner executed court-authorized arrest after investigation reached ${c.evidenceLevel}/100 evidence. Public praises zero-tolerance action, though accused's loyalists stage protests.`,
    isFictionalDisclaimer: true,
  });

  return {
    nextState: withProtest,
    allowed: true,
    summary: `Lawful Arrest Executed for ${c.politicianName} (${c.evidenceLevel}/100 evidence)! Public trust rose +4.5%.`,
  };
}

export function handleCorruptionPoliticalStance(
  state: GameState,
  caseId: string,
  stance: 'protect_politician' | 'support_independent_inquiry'
): { nextState: GameState; summary: string } {
  let next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  const c = (next.corruptionCases || []).find((x) => x.id === caseId);
  if (!c) return { nextState: state, summary: 'Case not found.' };
  const party = next.parties[next.playerPartyId];

  if (stance === 'protect_politician') {
    c.interferedByPlayer = true;
    c.status = 'shielded';
    c.leakOccurred = true;
    c.playerUnderInvestigation = c.evidenceLevel >= 55;
    next.security.mediaCriticism = Math.min(100, next.security.mediaCriticism + 24);
    next.security.courtCasesCount += c.playerUnderInvestigation ? 1 : 0;
    next.security.oppositionProtestsCount += 1;

    if (party) party.publicTrust = Math.max(8, Number((party.publicTrust - 8.5).toFixed(1)));
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 5.0).toFixed(1));

    // Party workers/MLAs feel dissatisfied at shielding corruption
    let hitCount = 0;
    for (const pol of Object.values(next.politicians)) {
      if (pol.partyId === next.playerPartyId && pol.id !== c.politicianId && pol.id !== 'pol_player_president' && hitCount < 8) {
        pol.satisfaction = Math.max(25, (pol.satisfaction ?? 70) - 18);
        pol.trust = Math.max(25, (pol.trust ?? 70) - 16);
        hitCount++;
      }
    }

    const accused = next.politicians[c.politicianId];
    if (accused) {
      accused.loyalty = Math.min(100, accused.loyalty + 20);
      accused.satisfaction = 92;
    }

    c.lastActionNote = c.playerUnderInvestigation
      ? 'WHISTLEBLOWER LEAK: Your interference exposed — Inquiry opened into leadership & massive protests outside Residence!'
      : 'Interfered to shield accused — Media leak sparked outrage & protests outside Residence!';

    // Section 9: Protecting corrupt MLA causes public & opposition protests outside Player Residence!
    next = spawnDynamicProtest(next, {
      location: 'residence',
      title: `Public & Opposition Protest Outside Residence Over Corruption Shielding`,
      reason: `Citizens and opposition workers surround CM/Leader Residence demanding removal of ${c.politicianName} and an end to political interference!`,
      crowdCount: 68,
      personality: 'aggressive',
      aggressionLevel: 72,
      againstPlayer: true,
    });

    return {
      nextState: next,
      summary: `Shielded ${c.politicianName} — Media leak & citizen protests erupted outside your Residence! (-8.5% Trust)`,
    };
  }

  // SUPPORT INDEPENDENT INQUIRY
  c.interferedByPlayer = false;
  c.lawfulInvestigationOrdered = true;
  if (c.status === 'reported') c.status = 'investigating';
  c.evidenceLevel = Math.min(100, c.evidenceLevel + 20);
  c.legalThresholdMet = c.evidenceLevel >= 65;
  if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 4.0).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 2.5).toFixed(1));

  const accused = next.politicians[c.politicianId];
  if (accused) {
    accused.loyalty = Math.max(15, accused.loyalty - 25);
    accused.satisfaction = 22;
  }

  c.lastActionNote = 'Leadership backed independent inquiry — citizens welcome clean governance while accused faction protests.';
  next = spawnDynamicProtest(next, {
    location: 'mla_office',
    title: `Accused MLA Loyalist Protest Over Independent Probe`,
    reason: `Loyalists of ${c.politicianName} stage dharna outside constituency office after leadership refused to shield the case.`,
    crowdCount: 34,
    personality: 'organised',
    aggressionLevel: 44,
    againstPlayer: false,
  });

  return {
    nextState: next,
    summary: `Supported Independent Inquiry into ${c.politicianName} (+4% Public Trust, +2.5 Poll Swing)!`,
  };
}

export function enterOppositionMode(
  state: GameState,
  electionTypeLost: ElectionType,
  rulingPartyName: string
): GameState {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  const playerPol = next.politicians['pol_player_president'];

  next.phase = 'opposition';
  next.stateGovernment.formed = false;
  next.oppositionMode = {
    active: true,
    electionTypeLost,
    rulingPartyName,
    leaderOfOppositionName: playerPol?.fullName || `${party?.shortName || 'Party'} Chief`,
    shadowCabinetReadiness: 48,
    questionsAsked: 0,
    protestsOrganized: 0,
    pressConferencesHeld: 0,
    constituencyIssuesRaised: 0,
    membersRecruited: 0,
    coalitionAlliesBuilt: next.alliances.filter((a) => a.active).length,
    momentumScore: Math.max(25, Math.min(65, Math.round(party?.publicTrust || 45))),
    lastActionSummary: `Entered Opposition Mode after ${electionTypeLost.replace('_', ' ')} setback against ${rulingPartyName}.`,
  };

  next.news.unshift({
    id: `news_opp_${Date.now()}`,
    day: next.day,
    category: 'GOVERNMENT',
    headline: `${party?.shortName} Moves to Opposition Benches — Rebuild & Fight Next Mandate!`,
    summary: `Though defeated in ${electionTypeLost.replace('_', ' ')}, ${party?.name} takes charge of the Opposition HQ, Shadow Cabinet, Press Room, and Assembly Question Hour to prepare a comeback.`,
    isFictionalDisclaimer: true,
  });

  return next;
}

export type OppositionActionId =
  | 'question_government'
  | 'attend_session'
  | 'organize_protest'
  | 'press_conference'
  | 'criticize_policy'
  | 'raise_constituency_issue'
  | 'recruit_member'
  | 'build_coalition';

export function performOppositionAction(
  state: GameState,
  action: OppositionActionId
): { nextState: GameState; summary: string } {
  let next = structuredClone(state);
  if (!next.oppositionMode) next.oppositionMode = createDefaultOppositionMode();
  const opp = next.oppositionMode;
  opp.active = true;
  const party = next.parties[next.playerPartyId];
  next.day += 1;

  let summary = '';
  switch (action) {
    case 'question_government':
      opp.questionsAsked += 1;
      opp.momentumScore = Math.min(100, opp.momentumScore + 5);
      if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 1.5).toFixed(1)));
      summary = 'Questioned Treasury Benches on inflation & pending tenders during Assembly Question Hour (+5 Momentum).';
      break;
    case 'attend_session':
      opp.shadowCabinetReadiness = Math.min(100, opp.shadowCabinetReadiness + 8);
      opp.momentumScore = Math.min(100, opp.momentumScore + 4);
      summary = 'Led full Opposition bench debate in Vidhan Bhavan legislative session (+8 Shadow Readiness).';
      break;
    case 'organize_protest':
      opp.protestsOrganized += 1;
      opp.momentumScore = Math.min(100, opp.momentumScore + 8);
      next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 1.5).toFixed(1));
      summary = 'Staged peaceful statewide Jan Aakrosh Morcha at Azad Maidan (+8 Momentum, +1.5 Next Election Swing)!';
      next = spawnDynamicProtest(next, {
        location: 'rally_ground',
        title: `${party?.shortName || 'Opposition'} Peaceful Jan Aakrosh Morcha`,
        reason: `Opposition mobilization led by ${opp.leaderOfOppositionName} criticizing ruling policies peacefully at Azad Maidan.`,
        crowdCount: 55,
        personality: 'peaceful',
        aggressionLevel: 24,
        againstPlayer: false,
      });
      break;
    case 'press_conference':
      opp.pressConferencesHeld += 1;
      opp.momentumScore = Math.min(100, opp.momentumScore + 6);
      if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 2.0).toFixed(1)));
      summary = 'Addressed live Mumbai Press Room briefing exposing ruling coalition gaps (+2% Public Trust).';
      break;
    case 'criticize_policy':
      opp.momentumScore = Math.min(100, opp.momentumScore + 5);
      next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 1.2).toFixed(1));
      summary = 'Published Shadow Cabinet white paper critiquing tariff & governance failures (+1.2 Next Poll Swing).';
      break;
    case 'raise_constituency_issue':
      opp.constituencyIssuesRaised += 1;
      if (party) party.publicTrust = Math.min(99, Number((party.publicTrust + 1.8).toFixed(1)));
      summary = 'Raised district drinking water, crop dues & civic drainage motions for MLAs/MPs (+1.8% Trust).';
      break;
    case 'recruit_member': {
      const rival = Object.values(next.politicians).find(
        (p) => p.partyId !== next.playerPartyId && p.partyId !== 'ind' && p.status === 'active'
      );
      if (rival) {
        rival.partyId = next.playerPartyId;
        rival.loyalty = 78;
        rival.satisfaction = 82;
        opp.membersRecruited += 1;
        opp.momentumScore = Math.min(100, opp.momentumScore + 7);
        summary = `Recruited ${rival.fullName} (${rival.district}) into ${party?.shortName} Opposition Front!`;
      } else {
        opp.membersRecruited += 1;
        summary = 'Inducted new district youth & civic volunteers into party ranks.';
      }
      break;
    }
    case 'build_coalition':
      opp.coalitionAlliesBuilt += 1;
      opp.shadowCabinetReadiness = Math.min(100, opp.shadowCabinetReadiness + 10);
      opp.momentumScore = Math.min(100, opp.momentumScore + 7);
      next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 1.8).toFixed(1));
      summary = 'Strengthened United Opposition Seat-Sharing Coordination Committee (+7 Momentum, +1.8 Next Poll Swing)!';
      break;
  }

  opp.lastActionSummary = summary;
  return { nextState: next, summary };
}

export function resolveNoConfidenceVote(state: GameState): {
  nextState: GameState;
  survived: boolean;
  votesFor: number;
  votesAgainst: number;
  summary: string;
} {
  const next = structuredClone(state);
  const vsSeats = next.constituencies.vidhan_sabha.length;
  const majority = Math.floor(vsSeats / 2) + 1;

  // Count active MLAs belonging to ruling bloc vs opposition
  const rulingSet = new Set([
    ...next.stateGovernment.rulingCoalitionPartyIds,
    ...next.stateGovernment.outsideSupportPartyIds,
  ]);

  const liveTally = next.liveElection?.electionType === 'vidhan_sabha' ? next.liveElection.seatTally : null;
  let votesFor = 0;
  if (liveTally) {
    for (const pid of rulingSet) {
      votesFor += liveTally[pid]?.won || 0;
    }
  } else {
    votesFor = next.stateGovernment.floorTestVotesFor || 152;
  }

  // Subtract net dissatisfied defections if demands were rejected
  const resignedCount = Object.values(next.politicians).filter(
    (p) => p.partyId !== next.playerPartyId && p.status === 'resigned'
  ).length;
  votesFor = Math.max(0, votesFor - resignedCount);
  const votesAgainst = Math.max(0, vsSeats - votesFor);
  const survived = votesFor >= majority;

  next.stateGovernment.noConfidenceActive = false;
  next.stateGovernment.floorTestVotesFor = votesFor;
  next.stateGovernment.floorTestVotesAgainst = votesAgainst;

  if (survived) {
    next.stateGovernment.stability = Math.min(90, next.stateGovernment.stability + 14);
    const summary = `Government SURVIVED No-Confidence Motion (${votesFor}–${votesAgainst}, majority ${majority})!`;
    return { nextState: next, survived: true, votesFor, votesAgainst, summary };
  }

  const topRival = Object.values(next.parties).find((p) => p.id !== next.playerPartyId && !p.isIndependentGroup);
  const oppState = enterOppositionMode(next, 'vidhan_sabha', topRival?.name || 'Opposition Front');
  const summary = `Government FELL in No-Confidence Vote (${votesFor}–${votesAgainst}, needed ${majority})! Transitioned to Opposition Politics Mode.`;
  return { nextState: oppState, survived: false, votesFor, votesAgainst, summary };
}
