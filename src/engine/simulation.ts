import {
  createUniquePoliticianName,
  generateBMCWards,
  generateLokSabhaConstituencies,
  generateProceduralPoliticiansForRoster,
  generateVidhanSabhaConstituencies,
  INITIAL_PARTIES,
  INITIAL_POLITICIANS,
  MAHARASHTRA_MINISTRIES,
  seededRandom,
  slugifyId,
} from '../data/maharashtraData';
import {
  AllianceAgreement,
  AllianceNegotiationState,
  AssemblyEvent,
  CampaignActionType,
  CampaignLogEntry,
  CandidateCountingRecord,
  CandidateGrievanceMessage,
  CivicIssue,
  Constituency,
  ConstituencyCountingState,
  CriminalCaseState,
  CriminalOffenseType,
  ElectionHistoryEntry,
  ElectionType,
  GameState,
  IdeologyType,
  LiveElectionState,
  MaharashtraRegion,
  NewsItem,
  Party,
  PartyEvent,
  PartySplitRecord,
  PartySymbolId,
  Politician,
  ProtestLocationId,
  SocialAuthorType,
  SocialPost,
  TicketDecisionResult,
} from '../types/game';

export interface NewCampaignConfig {
  mode: 'existing' | 'custom';
  existingPartyId?: string;
  customPartyName?: string;
  customShortName?: string;
  customSymbolId?: PartySymbolId;
  customPrimaryColor?: string;
  customSecondaryColor?: string;
  customIdeology?: IdeologyType;
  presidentName?: string;
  homeDistrict?: string;
  bmcWardCount?: number;
  initialElectionType?: ElectionType;
}

export function getMajorityMark(totalSeats: number): number {
  return Math.floor(totalSeats / 2) + 1;
}

export function createInitialGameState(config: NewCampaignConfig): GameState {
  const bmcWardCount = Math.max(50, Math.min(250, config.bmcWardCount || 227));
  const partiesMap: Record<string, Party> = {};

  for (const p of INITIAL_PARTIES) {
    partiesMap[p.id] = { ...p, strongRegions: [...p.strongRegions], officesDistricts: [...p.officesDistricts] };
  }

  let playerPartyId = config.existingPartyId || 'bjp';
  const presidentName = (config.presidentName || 'Aarav Deshmukh').trim();
  const homeDistrict = config.homeDistrict || 'Mumbai City';

  if (config.mode === 'custom') {
    playerPartyId = 'player_party';
    const shortName = (config.customShortName || 'MJP').toUpperCase().slice(0, 8);
    partiesMap[playerPartyId] = {
      id: playerPartyId,
      name: config.customPartyName?.trim() || 'Maharashtra Janashakti Party',
      shortName,
      symbolId: config.customSymbolId || 'sun_wheel',
      primaryColor: config.customPrimaryColor || '#F59E0B',
      secondaryColor: config.customSecondaryColor || '#0F172A',
      ideology: config.customIdeology || 'Pro-Development & Infrastructure',
      baseVoteShare: 11.5,
      strongRegions: ['Mumbai', 'Konkan', 'Western Maharashtra'],
      treasuryCr: 110,
      workersCount: 22000,
      volunteersCount: 10500,
      publicTrust: 58,
      isPlayerParty: true,
      officesDistricts: [homeDistrict, 'Mumbai City', 'Pune'],
      description: 'Player-founded Maharashtra political party competing across Assembly, Lok Sabha, and BMC.',
    };
  } else if (partiesMap[playerPartyId]) {
    partiesMap[playerPartyId] = {
      ...partiesMap[playerPartyId],
      isPlayerParty: true,
    };
  }

  const partyIds = Object.keys(partiesMap);
  const vsSeats = generateVidhanSabhaConstituencies(partyIds);
  const lsSeats = generateLokSabhaConstituencies(partyIds);
  const bmcWards = generateBMCWards(bmcWardCount, partyIds);

  // Give custom party realistic base strength if custom
  if (config.mode === 'custom') {
    for (const list of [vsSeats, lsSeats, bmcWards]) {
      for (const c of list) {
        const isHome = c.district === homeDistrict || c.region === 'Mumbai';
        c.partyStrengths[playerPartyId] = isHome ? 34 : 22;
      }
    }
  }

  const politicians = generateProceduralPoliticiansForRoster(partiesMap, INITIAL_POLITICIANS);

  // Add player avatar politician as Party President
  const playerPolId = 'pol_player_president';
  politicians[playerPolId] = {
    id: playerPolId,
    fullName: presidentName,
    avatarBg: '#1E293B',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    partyId: playerPartyId,
    position: 'Party President',
    district: homeDistrict,
    constituencyId: vsSeats.find((s) => s.district === homeDistrict)?.id || vsSeats[0].id,
    popularity: 78,
    experience: 70,
    leadership: 85,
    publicImage: 78,
    campaignStrength: 82,
    loyalty: 100,
    localInfluence: 78,
    cabinetExperience: 50,
    relationshipWithPlayer: 100,
    status: 'active',
    isCustom: true,
    previousWins: 2,
    bio: `Party President leading ${partiesMap[playerPartyId].name} across Maharashtra.`,
  };

  // Pre-seed AI party tickets for all constituencies so simulation is always ready
  const allPartyTickets = {
    vidhan_sabha: {} as Record<string, Record<string, string>>,
    lok_sabha: {} as Record<string, Record<string, string>>,
    bmc: {} as Record<string, Record<string, string>>,
  };

  const state: GameState = {
    started: true,
    cycleYear: 2026,
    day: 1,
    activeElectionType: config.initialElectionType || 'vidhan_sabha',
    phase: 'party_building',
    campaignDaysRemaining: 24,
    bmcWardCount,
    playerPartyId,
    parties: partiesMap,
    politicians,
    constituencies: {
      vidhan_sabha: vsSeats,
      lok_sabha: lsSeats,
      bmc: bmcWards,
    },
    tickets: {
      vidhan_sabha: {},
      lok_sabha: {},
      bmc: {},
    },
    allPartyTickets,
    supportedIndependents: {},
    alliances: [],
    activeNegotiation: null,
    campaignLogs: [],
    liveElection: null,
    stateGovernment: {
      formed: false,
      rulingCoalitionPartyIds: [],
      outsideSupportPartyIds: [],
      deputyCmIds: [],
      floorTestPassed: false,
      floorTestVotesFor: 0,
      floorTestVotesAgainst: 0,
      stability: 70,
      publicSatisfaction: 60,
      stateBudgetCr: 580000,
      ministries: MAHARASHTRA_MINISTRIES.map((m) => ({ ...m })),
      activeAssemblyEvents: [],
    },
    municipalGovernment: {
      formed: false,
      totalWards: bmcWardCount,
      majorityMark: getMajorityMark(bmcWardCount),
      rulingPartyIds: [],
      municipalCommissionerName: 'IAS Dr. Rajesh Kulkarni (Municipal Commissioner)',
      corporatorVoteFor: 0,
      corporatorVoteAgainst: 0,
      standingCommittee: [],
      municipalBudgetCr: 59950,
      civicScores: {
        'Water Supply': 62,
        Roads: 54,
        'Garbage Management': 60,
        Drainage: 49,
        Housing: 52,
        'Public Transport': 68,
        Employment: 58,
        Agriculture: 60,
        Healthcare: 63,
      },
    },
    manifesto: {
      title: `${partiesMap[playerPartyId].shortName} Sankalp Patra — Maharashtra Vision`,
      priorities: {
        Roads: 7,
        Housing: 7,
        Employment: 8,
        Education: 7,
        Healthcare: 7,
        Agriculture: 8,
        Infrastructure: 9,
        Water: 8,
        'Public Transport': 7,
        'Water Supply': 8,
        'Garbage Management': 6,
        Drainage: 7,
      } as unknown as Record<CivicIssue, number>,
      keyPromises: [
        'Complete Mumbai Metro & Coastal corridor expansion with last-mile BEST feeder buses.',
        'Guaranteed irrigation & crop insurance settlement within 30 days for Marathwada and Vidarbha farmers.',
        '24x7 clean water supply and monsoon stormwater drainage upgrade across all BMC wards.',
        'Industrial investment parks in Pune, Nagpur, Nashik, and Chhatrapati Sambhajinagar for youth jobs.',
      ],
      published: false,
    },
    news: [
      {
        id: 'news_init_1',
        day: 1,
        category: 'PARTY',
        headline: `${partiesMap[playerPartyId].name} convenes strategy session at Mumbai Party HQ`,
        summary: `Party President ${presidentName} takes charge of candidate selection, alliance talks, and statewide campaign mobilization. (Fictional Simulation)`,
        isFictionalDisclaimer: true,
      },
    ],
    partyEvents: [],
    electionHistory: [],
    protest: null,
    nextElectionSwingPenalty: 0,
    publicOrderHistory: [],
    candidateMessages: [],
    socialFeed: [],
    criminalCase: null,
    criminalHistory: [],
    partySplits: [],
    visitingLeader: null,
    worldZone: 'mumbai_city',
  };

  // Auto-seed initial AI party candidates & some default player tickets in home district
  seedAiTicketsForAllElections(state);

  // Seed initial Candidate Grievance Message & Social Media Feed
  const starterDisgruntled = Object.values(state.politicians).find(
    (p) => p.partyId === playerPartyId && p.id !== playerPolId
  );
  if (starterDisgruntled) {
    queueCandidateGrievance(
      state,
      starterDisgruntled,
      'Demand for Guaranteed Assembly Ticket & District Voice',
      `President ${presidentName}, our ${starterDisgruntled.district} workers feel overlooked in early seat talks. Please confirm my constituency backing and district campaign resources, or I may have to reconsider my political future.`,
      'Early ticket & organizational power-sharing concern'
    );
  }

  const pShort = partiesMap[playerPartyId].shortName;
  state.socialFeed = [
    {
      id: 'soc_init_1',
      day: 1,
      authorName: 'Maharashtra Political Desk',
      handle: '@MahaPolWatch',
      authorType: 'journalist',
      content: `Big churn ahead in Mumbai! ${presidentName} takes charge as Party President of ${pShort}. All eyes on ticket distribution across 288 Vidhan Sabha seats and 227 BMC wards.`,
      hashtags: ['#MaharashtraPolitics', `#${pShort}`, '#VidhanSabha'],
      likes: 1420,
      reposts: 318,
      replies: 94,
      sentiment: 'neutral',
    },
    {
      id: 'soc_init_2',
      day: 1,
      authorName: 'Aamchi Mumbai Voices',
      handle: '@MumbaiCitizenFirst',
      authorType: 'citizen',
      content: `Whoever leads the next BMC & Maharashtra government must prioritize monsoon drainage, suburban metro feeder buses, and transparent governance.`,
      hashtags: ['#MumbaiCivic', '#BMC227', '#FixMumbaiRoads'],
      likes: 2890,
      reposts: 740,
      replies: 215,
      sentiment: 'neutral',
    },
    {
      id: 'soc_init_3',
      day: 1,
      authorName: `${partiesMap[playerPartyId].shortName} Official`,
      handle: `@${pShort}Maharashtra`,
      authorType: 'player_party',
      partyId: playerPartyId,
      content: `Under Party President ${presidentName}, ${partiesMap[playerPartyId].name} begins statewide consultations with district presidents, youth leaders, and grassroots workers.`,
      hashtags: [`#${pShort}ForMaharashtra`, '#JanataSamvad'],
      likes: 960,
      reposts: 210,
      replies: 48,
      sentiment: 'positive',
    },
    {
      id: 'soc_init_4',
      day: 1,
      authorName: 'Vidarbha & Marathwada Farmers Forum',
      handle: '@MahaKisanFront',
      authorType: 'citizen',
      content: `Rural voters are watching closely: timely irrigation funding and crop insurance relief will decide the next Assembly mandate across Vidarbha & Marathwada.`,
      hashtags: ['#MaharashtraFarmers', '#IrrigationNow'],
      likes: 1750,
      reposts: 495,
      replies: 130,
      sentiment: 'neutral',
    },
  ];

  return state;
}

function getPoolByParty(politicians: Record<string, Politician>, partyId: string): Politician[] {
  return Object.values(politicians).filter((p) => p.partyId === partyId && p.status === 'active');
}

function mintUniqueCandidate(
  state: GameState,
  usedNames: Set<string>,
  partyId: string,
  district: string,
  constituencyId: string,
  seedNum: number,
  electionType: ElectionType
): Politician {
  const rand = seededRandom(seedNum);
  const party = state.parties[partyId];
  const isFemale = seedNum % 3 === 1;
  const fullName = createUniquePoliticianName(usedNames, isFemale, rand);
  const skins = ['#E0B899', '#D4A373', '#C68B59', '#B87A4B'];
  const id = `pol_uniq_${partyId}_${electionType}_${constituencyId}_${seedNum % 99999}`;
  const pol: Politician = {
    id,
    fullName,
    avatarBg: '#1E293B',
    avatarSkin: skins[seedNum % skins.length],
    avatarAttire: isFemale ? 'saree' : seedNum % 2 === 0 ? 'kurta_jacket' : 'kurta_scarf',
    hasGlasses: seedNum % 5 === 0,
    partyId,
    position: electionType === 'bmc' ? 'Corporator' : electionType === 'lok_sabha' ? 'MP' : 'MLA',
    district,
    constituencyId,
    popularity: Math.round(48 + rand() * 32),
    experience: Math.round(40 + rand() * 42),
    leadership: Math.round(46 + rand() * 34),
    publicImage: Math.round(50 + rand() * 32),
    campaignStrength: Math.round(48 + rand() * 32),
    loyalty: Math.round(62 + rand() * 32),
    localInfluence: Math.round(52 + rand() * 34),
    cabinetExperience: Math.round(15 + rand() * 45),
    relationshipWithPlayer: 55,
    status: 'active',
    previousWins: Math.floor(rand() * 2),
    bio: `${party?.shortName || 'Party'} constituency nominee representing ${district}.`,
  };
  state.politicians[id] = pol;
  return pol;
}

export function seedAiTicketsForAllElections(state: GameState): void {
  const usedNames = new Set<string>(Object.values(state.politicians).map((p) => p.fullName));
  const types: ElectionType[] = ['vidhan_sabha', 'lok_sabha', 'bmc'];
  let seedCounter = 71001;

  for (const type of types) {
    const seats = state.constituencies[type];
    const poolByParty: Record<string, Politician[]> = {};
    const usedInElectionByParty: Record<string, Set<string>> = {};

    for (const pid of Object.keys(state.parties)) {
      poolByParty[pid] = getPoolByParty(state.politicians, pid);
      usedInElectionByParty[pid] = new Set<string>();
    }

    for (const c of seats) {
      if (!state.allPartyTickets[type][c.id]) {
        state.allPartyTickets[type][c.id] = {};
      }
      for (const pid of Object.keys(state.parties)) {
        if (pid === state.playerPartyId) continue;
        const pool = poolByParty[pid];
        const usedSet = usedInElectionByParty[pid];

        // Prefer unused district-matched leader first, then any unused leader in party, else mint a unique candidate
        let chosen =
          pool.find((p) => !usedSet.has(p.id) && p.district === c.district) ||
          pool.find((p) => !usedSet.has(p.id));

        if (!chosen) {
          chosen = mintUniqueCandidate(state, usedNames, pid, c.district, c.id, seedCounter++, type);
          pool.push(chosen);
        }

        usedSet.add(chosen.id);
        state.allPartyTickets[type][c.id][pid] = chosen.id;
      }
    }
  }
}

export function getAllianceAllocatedPartyForSeat(
  state: GameState,
  electionType: ElectionType,
  constituencyId: string
): string | null {
  for (const alliance of state.alliances) {
    if (!alliance.active || alliance.electionType !== electionType) continue;
    if (alliance.friendlyContestSeats.includes(constituencyId)) continue;
    for (const [partyId, seatIds] of Object.entries(alliance.seatAllocation)) {
      if (seatIds.includes(constituencyId)) {
        return partyId;
      }
    }
  }
  return null;
}

export function assignPlayerTicket(
  state: GameState,
  electionType: ElectionType,
  constituencyId: string,
  politicianId: string
): { nextState: GameState; result: TicketDecisionResult } {
  const next = structuredClone(state);
  const previousPolId = next.tickets[electionType][constituencyId];
  const candidate = next.politicians[politicianId];
  const constituency = next.constituencies[electionType].find((c) => c.id === constituencyId);

  if (!candidate || !constituency) {
    return {
      nextState: state,
      result: {
        constituencyId,
        assignedPoliticianId: politicianId,
        reactionType: 'neutral',
        message: 'Invalid candidate or constituency.',
      },
    };
  }

  // Enforce alliance seat-sharing check
  const allocatedParty = getAllianceAllocatedPartyForSeat(next, electionType, constituencyId);
  if (allocatedParty && allocatedParty !== next.playerPartyId) {
    return {
      nextState: state,
      result: {
        constituencyId,
        assignedPoliticianId: politicianId,
        reactionType: 'dissatisfaction',
        message: `Seat allocated to alliance partner ${next.parties[allocatedParty]?.shortName}. Renegotiate alliance or allow friendly contest to field a candidate here.`,
      },
    };
  }

  // Recruit from another party if needed
  let recruitedBoost = false;
  if (candidate.partyId !== next.playerPartyId && candidate.partyId !== 'ind') {
    candidate.partyId = next.playerPartyId;
    candidate.loyalty = Math.max(45, candidate.loyalty - 12);
    recruitedBoost = true;
  } else if (candidate.partyId === 'ind') {
    next.supportedIndependents[constituencyId] = politicianId;
  }

  next.tickets[electionType][constituencyId] = politicianId;
  if (!next.allPartyTickets[electionType][constituencyId]) {
    next.allPartyTickets[electionType][constituencyId] = {};
  }
  next.allPartyTickets[electionType][constituencyId][next.playerPartyId] = politicianId;

  // Candidate strength boosts seat
  const candidateScore =
    (candidate.popularity * 0.35 +
      candidate.localInfluence * 0.3 +
      candidate.campaignStrength * 0.2 +
      candidate.publicImage * 0.15) /
    10;
  constituency.campaignBoostByParty[next.playerPartyId] =
    (constituency.campaignBoostByParty[next.playerPartyId] || 0) + candidateScore * 0.45;

  let reactionType: TicketDecisionResult['reactionType'] = recruitedBoost ? 'party_switch' : 'boost';
  let message = recruitedBoost
    ? `${candidate.fullName} joined ${next.parties[next.playerPartyId].shortName} and accepted the ${constituency.name} ticket!`
    : `${candidate.fullName} nominated for ${constituency.name}. Local workers energized.`;

  // Check reaction of displaced candidate
  if (previousPolId && previousPolId !== politicianId && next.politicians[previousPolId]) {
    const displaced = next.politicians[previousPolId];
    displaced.relationshipWithPlayer = Math.max(-100, displaced.relationshipWithPlayer - 28);
    displaced.loyalty = Math.max(10, displaced.loyalty - 22);

    if (displaced.loyalty < 45 && displaced.localInfluence > 65) {
      // Rebellion! Contests as Independent rebel + sends angry grievance message!
      displaced.status = 'rebel';
      displaced.partyId = 'ind';
      next.allPartyTickets[electionType][constituencyId]['ind'] = displaced.id;
      reactionType = 'rebellion';
      message = `${displaced.fullName} rebelled after losing ${constituency.name} ticket and filed Independent nomination!`;
      next.news.unshift({
        id: `news_rebel_${Date.now()}`,
        day: next.day,
        category: 'PARTY',
        headline: `Ticket Rebellion in ${constituency.name}`,
        summary: `Replaced aspirant ${displaced.fullName} announces independent run against ${next.parties[next.playerPartyId].shortName} nominee ${candidate.fullName}. (Fictional)`,
        isFictionalDisclaimer: true,
      });
      pushSocialPost(next, {
        authorName: displaced.fullName,
        handle: `@${displaced.fullName.replace(/\s+/g, '')}`,
        authorType: 'citizen',
        content: `Workers in ${constituency.name} are hurt by this last-minute ticket replacement. Listening to my supporters on next steps!`,
        hashtags: ['#TicketRebellion', `#${constituency.name.replace(/\s+/g, '')}`],
        sentiment: 'critical',
      });
    } else if (displaced.loyalty < 35) {
      displaced.status = 'resigned';
      reactionType = 'resignation';
      message = `${displaced.fullName} resigned from party post over ticket denial in ${constituency.name}.`;
      queueCandidateGrievance(
        next,
        displaced,
        `Ticket Replaced in ${constituency.name}`,
        `You dropped my name from ${constituency.name} for ${candidate.fullName}. Give me an urgent resolution or I am joining a rival Maharashtra party today.`,
        `Dropped from ${constituency.name} ticket`
      );
    } else {
      reactionType = 'dissatisfaction';
      message = `${candidate.fullName} replaces ${displaced.fullName} in ${constituency.name}. ${displaced.fullName} expressed displeasure.`;
      queueCandidateGrievance(
        next,
        displaced,
        `Unhappy Over ${constituency.name} Ticket Decision`,
        `I worked hard in ${constituency.name}, yet ${candidate.fullName} was chosen over me. How will you accommodate my leadership and supporters?`,
        `Replaced in ${constituency.name}`
      );
    }
  } else {
    // Even on first assignment, check if another strong local aspirant in this district feels sidelined
    const sidelined = Object.values(next.politicians).find(
      (p) =>
        p.partyId === next.playerPartyId &&
        p.id !== politicianId &&
        p.id !== 'pol_player_president' &&
        p.status === 'active' &&
        p.district === constituency.district &&
        !(next.candidateMessages || []).some((m) => m.politicianId === p.id && m.status === 'unread')
    );
    if (sidelined && sidelined.popularity >= 58) {
      sidelined.relationshipWithPlayer = Math.max(-100, sidelined.relationshipWithPlayer - 10);
      queueCandidateGrievance(
        next,
        sidelined,
        `Passed Over for ${constituency.name} Nomination`,
        `Our ${sidelined.district} cadres expected my nomination for ${constituency.name} instead of ${candidate.fullName}. Please offer a fair solution or rival parties are already calling me.`,
        `Passed over in ${constituency.name}`
      );
    }
  }

  // Wrong / unpopular ticket rejection triggers supporters protesting outside Party HQ!
  if (reactionType === 'rebellion' || reactionType === 'resignation') {
    next.protest = {
      active: true,
      location: 'party_hq',
      title: `Supporters Protest Outside Party HQ Over ${constituency.name} Ticket`,
      reason: message,
      crowdCount: 16,
      policeCalled: false,
      currentOrder: 'none',
      startedDay: next.day,
    };
  }

  return {
    nextState: next,
    result: {
      constituencyId,
      assignedPoliticianId: politicianId,
      displacedPoliticianId: previousPolId,
      reactionType,
      message,
    },
  };
}

export function autoAssignPlayerTickets(state: GameState, electionType: ElectionType): { nextState: GameState; assignedCount: number } {
  const next = structuredClone(state);
  const seats = next.constituencies[electionType];
  const usedNames = new Set<string>(Object.values(next.politicians).map((p) => p.fullName));
  const usedInThisElection = new Set<string>(Object.values(next.tickets[electionType]));
  const playerPool = getPoolByParty(next.politicians, next.playerPartyId)
    .filter((p) => p.id !== 'pol_player_president')
    .sort((a, b) => b.popularity + b.localInfluence - (a.popularity + a.localInfluence));

  let assignedCount = 0;
  let seedCounter = 95001 + next.day * 300;

  for (let i = 0; i < seats.length; i++) {
    const c = seats[i];
    if (next.tickets[electionType][c.id]) continue;
    const allocatedTo = getAllianceAllocatedPartyForSeat(next, electionType, c.id);
    if (allocatedTo && allocatedTo !== next.playerPartyId) continue;

    // Assign an unused candidate so NO candidate name ever repeats across assembly seats!
    let chosen =
      playerPool.find((p) => !usedInThisElection.has(p.id) && p.district === c.district) ||
      playerPool.find((p) => !usedInThisElection.has(p.id));

    if (!chosen) {
      chosen = mintUniqueCandidate(next, usedNames, next.playerPartyId, c.district, c.id, seedCounter++, electionType);
      playerPool.push(chosen);
    }

    usedInThisElection.add(chosen.id);
    next.tickets[electionType][c.id] = chosen.id;
    if (!next.allPartyTickets[electionType][c.id]) next.allPartyTickets[electionType][c.id] = {};
    next.allPartyTickets[electionType][c.id][next.playerPartyId] = chosen.id;
    assignedCount++;
  }

  return { nextState: next, assignedCount };
}

// ==================================================
// ALLIANCE NEGOTIATION SYSTEM
// ==================================================

export function computeIdeologicalCompatibility(a: Party, b: Party): number {
  if (a.ideology === b.ideology) return 88;
  const pairs: Record<string, number> = {
    'Cultural Nationalism|Regional Pride': 80,
    'Cultural Nationalism|Pro-Development & Infrastructure': 78,
    'Secular Progressive|Agrarian & Cooperative': 82,
    'Secular Progressive|Social Justice & Welfare': 84,
    'Regional Pride|Agrarian & Cooperative': 70,
    'Pro-Development & Infrastructure|Agrarian & Cooperative': 72,
  };
  const key1 = `${a.ideology}|${b.ideology}`;
  const key2 = `${b.ideology}|${a.ideology}`;
  return pairs[key1] ?? pairs[key2] ?? 52;
}

export function initiateAllianceNegotiation(
  state: GameState,
  targetPartyId: string,
  electionType: ElectionType
): AllianceNegotiationState {
  const target = state.parties[targetPartyId];
  const player = state.parties[state.playerPartyId];
  const totalSeats = state.constituencies[electionType].length;

  const weightRatio = target.baseVoteShare / Math.max(10, target.baseVoteShare + player.baseVoteShare);
  const demandedSeats = Math.max(
    electionType === 'lok_sabha' ? 6 : 24,
    Math.min(Math.round(totalSeats * 0.45), Math.round(totalSeats * weightRatio))
  );

  // Pick top seats where target party is stronger
  const strongSeatsForTarget = [...state.constituencies[electionType]]
    .sort((a, b) => (b.partyStrengths[targetPartyId] || 0) - (a.partyStrengths[targetPartyId] || 0))
    .slice(0, Math.min(8, demandedSeats))
    .map((c) => c.id);

  const compat = computeIdeologicalCompatibility(player, target);
  const demandsDeputyCm = electionType === 'vidhan_sabha' && target.baseVoteShare >= 9;
  const demandsCmPost = electionType === 'vidhan_sabha' && target.baseVoteShare > player.baseVoteShare + 3;
  const demandedMinistries = Math.max(3, Math.round((demandedSeats / totalSeats) * 20));

  return {
    targetPartyId,
    electionType,
    requestedSeatsByTarget: demandedSeats,
    offeredSeatsToTarget: Math.round(demandedSeats * 0.85),
    demandsDeputyCm,
    offeredDeputyCm: demandsDeputyCm,
    demandsCmPost,
    offeredCmPost: false,
    demandedMinistries,
    offeredMinistries: Math.max(2, demandedMinistries - 1),
    specificSeatsDemanded: strongSeatsForTarget,
    allowFriendlyContests: false,
    patience: Math.min(100, Math.max(45, compat)),
    status: 'negotiating',
    lastMessage: `${target.shortName} seeks ${demandedSeats} ${
      electionType === 'vidhan_sabha' ? 'Assembly' : electionType === 'lok_sabha' ? 'Lok Sabha' : 'BMC'
    } seats${demandsDeputyCm ? ', Deputy CM post,' : ''} and ${demandedMinistries} ministries.`,
  };
}

export function evaluateCounterOffer(
  state: GameState,
  negotiation: AllianceNegotiationState,
  offer: {
    offeredSeatsToTarget: number;
    offeredDeputyCm: boolean;
    offeredCmPost: boolean;
    offeredMinistries: number;
    allowFriendlyContests: boolean;
  }
): AllianceNegotiationState {
  const target = state.parties[negotiation.targetPartyId];
  const player = state.parties[state.playerPartyId];
  const compat = computeIdeologicalCompatibility(player, target);

  const seatRatio = offer.offeredSeatsToTarget / Math.max(1, negotiation.requestedSeatsByTarget);
  const ministryRatio = offer.offeredMinistries / Math.max(1, negotiation.demandedMinistries);

  let score = seatRatio * 55 + ministryRatio * 20 + (compat - 50) * 0.35;
  if (negotiation.demandsDeputyCm && offer.offeredDeputyCm) score += 15;
  if (negotiation.demandsDeputyCm && !offer.offeredDeputyCm) score -= 18;
  if (negotiation.demandsCmPost && offer.offeredCmPost) score += 20;
  if (negotiation.demandsCmPost && !offer.offeredCmPost) score -= 14;
  if (offer.allowFriendlyContests) score += 4;

  if (score >= 76) {
    return {
      ...negotiation,
      ...offer,
      status: 'accepted',
      lastMessage: `${target.shortName} Leadership accepted your terms! Seat-sharing pact is ready to formalize.`,
    };
  }

  const nextPatience = negotiation.patience - 22;
  if (nextPatience <= 0) {
    return {
      ...negotiation,
      ...offer,
      patience: 0,
      status: 'collapsed',
      lastMessage: `Talks with ${target.shortName} collapsed due to unresolved seat-sharing and power-sharing differences.`,
    };
  }

  const counterSeats = Math.max(
    offer.offeredSeatsToTarget + 2,
    Math.round((negotiation.requestedSeatsByTarget + offer.offeredSeatsToTarget) / 2)
  );

  return {
    ...negotiation,
    ...offer,
    requestedSeatsByTarget: counterSeats,
    patience: nextPatience,
    status: 'negotiating',
    lastMessage: `${target.shortName} countered: minimum ${counterSeats} seats${
      negotiation.demandsDeputyCm && !offer.offeredDeputyCm ? ' plus Deputy CM assurance' : ''
    } required.`,
  };
}

export function finalizeAllianceAgreement(state: GameState, negotiation: AllianceNegotiationState): GameState {
  const next = structuredClone(state);
  const playerParty = next.parties[next.playerPartyId];
  const targetParty = next.parties[negotiation.targetPartyId];
  const seats = next.constituencies[negotiation.electionType];

  // Partition constituencies fairly by regional strength
  const playerSeats: string[] = [];
  const targetSeats: string[] = [];
  const targetQuota = negotiation.offeredSeatsToTarget;

  // First honor specific demanded seats
  const demandedSet = new Set(negotiation.specificSeatsDemanded);
  const sortedByTargetAdvantage = [...seats].sort((a, b) => {
    const aDem = demandedSet.has(a.id) ? 100 : 0;
    const bDem = demandedSet.has(b.id) ? 100 : 0;
    const aAdv = aDem + (a.partyStrengths[targetParty.id] || 0) - (a.partyStrengths[playerParty.id] || 0);
    const bAdv = bDem + (b.partyStrengths[targetParty.id] || 0) - (b.partyStrengths[playerParty.id] || 0);
    return bAdv - aAdv;
  });

  for (const c of sortedByTargetAdvantage) {
    if (targetSeats.length < targetQuota) {
      targetSeats.push(c.id);
      // Clear any player ticket in partner seat unless friendly contest
      if (!negotiation.allowFriendlyContests && next.tickets[negotiation.electionType][c.id]) {
        delete next.tickets[negotiation.electionType][c.id];
        if (next.allPartyTickets[negotiation.electionType][c.id]) {
          delete next.allPartyTickets[negotiation.electionType][c.id][next.playerPartyId];
        }
      }
    } else {
      playerSeats.push(c.id);
      if (!negotiation.allowFriendlyContests && next.allPartyTickets[negotiation.electionType][c.id]) {
        delete next.allPartyTickets[negotiation.electionType][c.id][targetParty.id];
      }
    }
  }

  const friendlySeats = negotiation.allowFriendlyContests ? sortedByTargetAdvantage.slice(0, 6).map((c) => c.id) : [];

  const agreement: AllianceAgreement = {
    id: `ally_${Date.now()}`,
    name: `${playerParty.shortName}–${targetParty.shortName} Maha-Aghadi`,
    electionType: negotiation.electionType,
    partnerPartyIds: [playerParty.id, targetParty.id],
    seatAllocation: {
      [playerParty.id]: playerSeats,
      [targetParty.id]: targetSeats,
    },
    friendlyContestSeats: friendlySeats,
    cmCandidatePartyId: negotiation.offeredCmPost ? targetParty.id : playerParty.id,
    deputyCmParties: negotiation.offeredDeputyCm ? [targetParty.id] : [],
    promisedMinistriesCount: {
      [targetParty.id]: negotiation.offeredMinistries,
    },
    commonStrategy: 'Joint statewide rallies, unified booth management, and common minimum development agenda.',
    postElectionTerms: `Power-sharing proportional to seats won; ${
      negotiation.offeredDeputyCm ? `${targetParty.shortName} receives Deputy CM post` : 'Cabinet berths as agreed'
    }.`,
    stability: 80,
    active: true,
  };

  next.alliances = next.alliances.filter(
    (a) => !(a.electionType === negotiation.electionType && a.partnerPartyIds.includes(targetParty.id))
  );
  next.alliances.push(agreement);
  next.activeNegotiation = null;

  next.news.unshift({
    id: `news_ally_${Date.now()}`,
    day: next.day,
    category: 'ALLIANCE',
    headline: `Official Alliance Signed: ${agreement.name}`,
    summary: `${playerParty.shortName} (${playerSeats.length} seats) and ${targetParty.shortName} (${targetSeats.length} seats) seal pre-election seat-sharing agreement. (Fictional)`,
    isFictionalDisclaimer: true,
  });

  return next;
}

export function dissolveAlliance(state: GameState, allianceId: string): GameState {
  const next = structuredClone(state);
  const target = next.alliances.find((a) => a.id === allianceId);
  if (target) {
    target.active = false;
    next.news.unshift({
      id: `news_break_${Date.now()}`,
      day: next.day,
      category: 'ALLIANCE',
      headline: `Alliance Collapse: ${target.name} splits before polls`,
      summary: `Seat-sharing and leadership disagreements lead partners to contest independently. (Fictional)`,
      isFictionalDisclaimer: true,
    });
    seedAiTicketsForAllElections(next);
  }
  return next;
}

// ==================================================
// CAMPAIGN & PROJECTION ENGINE
// ==================================================

export const CAMPAIGN_ACTION_COSTS: Record<
  CampaignActionType,
  { label: string; costCr: number; trustGain: number; strengthGain: number; scope: 'region' | 'constituency' | 'state' }
> = {
  public_rally: { label: 'Mega Public Rally', costCr: 4.5, trustGain: 2.2, strengthGain: 7.5, scope: 'region' },
  roadshow: { label: 'District Roadshow', costCr: 2.5, trustGain: 1.5, strengthGain: 6.5, scope: 'constituency' },
  door_to_door: { label: 'Door-to-Door Booth Drive', costCr: 1.5, trustGain: 1.8, strengthGain: 5.5, scope: 'constituency' },
  press_conference: { label: 'Press Conference', costCr: 0.8, trustGain: 1.4, strengthGain: 3.2, scope: 'state' },
  public_speech: { label: 'Policy Townhall Speech', costCr: 1.8, trustGain: 1.7, strengthGain: 5.0, scope: 'region' },
  manifesto_launch: { label: 'Manifesto Announcement', costCr: 3.0, trustGain: 3.5, strengthGain: 4.5, scope: 'state' },
  social_media: { label: 'Digital & Social Media Blitz', costCr: 2.2, trustGain: 1.2, strengthGain: 4.2, scope: 'state' },
  party_meeting: { label: 'Karyakarta Worker Sammelan', costCr: 1.2, trustGain: 1.0, strengthGain: 4.8, scope: 'region' },
  candidate_intro: { label: 'Candidate Introduction Sabha', costCr: 1.0, trustGain: 1.0, strengthGain: 5.0, scope: 'constituency' },
  local_promise: { label: 'Local Infrastructure Charter', costCr: 2.0, trustGain: 2.0, strengthGain: 6.2, scope: 'constituency' },
  debate: { label: 'Live Broadcast Debate', costCr: 0.5, trustGain: 2.4, strengthGain: 3.8, scope: 'state' },
};

export function executeCampaignAction(
  state: GameState,
  actionType: CampaignActionType,
  electionType: ElectionType,
  targetDistrictOrSeatId?: string
): { nextState: GameState; log: CampaignLogEntry | null; error?: string } {
  const cfg = CAMPAIGN_ACTION_COSTS[actionType];
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];

  if (party.treasuryCr < cfg.costCr) {
    return { nextState: state, log: null, error: `Insufficient party funds (requires ₹${cfg.costCr} Cr).` };
  }
  if (next.campaignDaysRemaining <= 0) {
    return { nextState: state, log: null, error: 'Campaign window ended — proceed to Election Day Vote Counting.' };
  }

  party.treasuryCr = Number((party.treasuryCr - cfg.costCr).toFixed(1));
  party.publicTrust = Math.min(99, Number((party.publicTrust + cfg.trustGain).toFixed(1)));
  next.day += 1;
  next.campaignDaysRemaining = Math.max(0, next.campaignDaysRemaining - 1);

  const seats = next.constituencies[electionType];
  let affected = 0;
  let targetLabel = 'All Maharashtra';

  for (const c of seats) {
    let apply = false;
    if (cfg.scope === 'state') {
      apply = true;
    } else if (cfg.scope === 'region') {
      if (!targetDistrictOrSeatId || c.region === targetDistrictOrSeatId || c.district === targetDistrictOrSeatId) {
        apply = true;
        targetLabel = targetDistrictOrSeatId || 'Statewide';
      }
    } else if (cfg.scope === 'constituency') {
      if (c.id === targetDistrictOrSeatId || c.district === targetDistrictOrSeatId) {
        apply = true;
        targetLabel = c.name;
      }
    }

    if (apply) {
      const multiplier = cfg.scope === 'state' ? 0.55 : cfg.scope === 'region' ? 0.85 : 1.35;
      c.campaignBoostByParty[next.playerPartyId] =
        (c.campaignBoostByParty[next.playerPartyId] || 0) + cfg.strengthGain * multiplier;
      affected++;
    }
  }

  if (actionType === 'manifesto_launch') {
    next.manifesto.published = true;
  }

  const log: CampaignLogEntry = {
    id: `camp_${Date.now()}`,
    day: next.day,
    electionType,
    actionType,
    targetLabel,
    costCr: cfg.costCr,
    impactSummary: `${cfg.label} in ${targetLabel} lifted momentum across ${affected} seats (+${cfg.trustGain}% trust).`,
  };

  next.campaignLogs.unshift(log);
  next.news.unshift({
    id: `news_camp_${Date.now()}`,
    day: next.day,
    category: 'CAMPAIGN',
    headline: `${party.shortName} holds ${cfg.label} in ${targetLabel}`,
    summary: `${log.impactSummary} (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  if (actionType === 'social_media' || actionType === 'public_rally' || actionType === 'press_conference') {
    pushSocialPost(next, {
      authorName: `${party.shortName} Official`,
      handle: `@${party.shortName}Maharashtra`,
      authorType: 'player_party',
      partyId: party.id,
      content: `${cfg.label} in ${targetLabel} saw huge public enthusiasm! ${party.shortName} is committed to delivering on Maharashtra's priorities.`,
      hashtags: [`#${party.shortName}`, `#${targetLabel.replace(/\s+/g, '')}`, '#Maharashtra2026'],
      sentiment: 'positive',
    });
  }

  // Occasionally spawn a dynamic internal party event
  if (next.day % 4 === 0 && next.partyEvents.filter((e) => !e.resolved).length < 2) {
    next.partyEvents.unshift(createDynamicPartyEvent(next));
  }

  return { nextState: next, log };
}

export interface CampaignProjectionReport {
  projectedSeatsByParty: Record<string, number>;
  projectedVoteShareByParty: Record<string, number>;
  strongSeats: Constituency[];
  swingSeats: Constituency[];
  weakSeats: Constituency[];
  allianceProjectedSeats: number;
}

export function computeConstituencyEffectiveScores(
  state: GameState,
  c: Constituency,
  electionType: ElectionType
): Record<string, number> {
  const scores: Record<string, number> = {};
  const activeAlliances = state.alliances.filter((a) => a.active && a.electionType === electionType);

  // Determine which parties are fielding candidates here
  const fieldingParties = new Set<string>();
  const allocatedParty = getAllianceAllocatedPartyForSeat(state, electionType, c.id);

  for (const pid of Object.keys(state.parties)) {
    if (pid === state.playerPartyId) {
      if (state.tickets[electionType][c.id]) fieldingParties.add(pid);
      continue;
    }
    if (allocatedParty && activeAlliances.some((a) => a.partnerPartyIds.includes(pid) && a.partnerPartyIds.includes(allocatedParty)) && allocatedParty !== pid) {
      // Alliance partner steps aside for allocated partner
      continue;
    }
    if (state.allPartyTickets[electionType][c.id]?.[pid]) {
      fieldingParties.add(pid);
    }
  }

  // Always allow at least 2 major contenders if empty
  if (fieldingParties.size < 2) {
    fieldingParties.add('bjp');
    fieldingParties.add('inc');
  }

  for (const pid of fieldingParties) {
    const party = state.parties[pid];
    const base = c.partyStrengths[pid] || 10;
    const boost = c.campaignBoostByParty[pid] || 0;
    const trustMod = ((party?.publicTrust || 50) - 50) * 0.22;

    // Candidate quality factor
    const polId =
      pid === state.playerPartyId
        ? state.tickets[electionType][c.id]
        : state.allPartyTickets[electionType][c.id]?.[pid];
    const pol = polId ? state.politicians[polId] : undefined;
    const candBonus = pol ? (pol.popularity * 0.14 + pol.localInfluence * 0.12 + pol.campaignStrength * 0.1) - 18 : 0;

    // Alliance transfer bonus (if seat is part of an alliance, partner voters transfer ~75%)
    let allianceTransfer = 0;
    for (const ally of activeAlliances) {
      if (ally.partnerPartyIds.includes(pid) && ally.seatAllocation[pid]?.includes(c.id)) {
        for (const partnerId of ally.partnerPartyIds) {
          if (partnerId !== pid) {
            allianceTransfer += (c.partyStrengths[partnerId] || 0) * 0.72;
          }
        }
      }
    }

    // Next-election policy & public order backlash modifier (e.g., from police lathi charge / unpopular laws)
    const policyOrderMod = pid === state.playerPartyId ? state.nextElectionSwingPenalty || 0 : 0;

    scores[pid] = Math.max(2, base + boost + trustMod + candBonus + allianceTransfer + policyOrderMod);
  }

  return scores;
}

export function generateCampaignReport(state: GameState, electionType: ElectionType): CampaignProjectionReport {
  const seats = state.constituencies[electionType];
  const projectedSeatsByParty: Record<string, number> = {};
  const voteAccumulator: Record<string, number> = {};
  const strongSeats: Constituency[] = [];
  const swingSeats: Constituency[] = [];
  const weakSeats: Constituency[] = [];

  for (const pid of Object.keys(state.parties)) {
    projectedSeatsByParty[pid] = 0;
    voteAccumulator[pid] = 0;
  }

  for (const c of seats) {
    const scores = computeConstituencyEffectiveScores(state, c, electionType);
    const total = Object.values(scores).reduce((s, v) => s + v, 0) || 1;
    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const winnerId = sorted[0]?.[0];
    if (winnerId) projectedSeatsByParty[winnerId] = (projectedSeatsByParty[winnerId] || 0) + 1;

    for (const [pid, val] of sorted) {
      voteAccumulator[pid] = (voteAccumulator[pid] || 0) + (val / total) * 100;
    }

    const playerScore = scores[state.playerPartyId] || 0;
    const topOther = sorted.find(([pid]) => pid !== state.playerPartyId)?.[1] || 0;
    const pctDiff = ((playerScore - topOther) / total) * 100;

    if (pctDiff >= 5.5) strongSeats.push(c);
    else if (pctDiff >= -5.5) swingSeats.push(c);
    else weakSeats.push(c);
  }

  const projectedVoteShareByParty: Record<string, number> = {};
  for (const pid of Object.keys(state.parties)) {
    projectedVoteShareByParty[pid] = Number((voteAccumulator[pid] / Math.max(1, seats.length)).toFixed(1));
  }

  // Alliance projected seats
  const alliancePartnerIds = new Set<string>([state.playerPartyId]);
  for (const a of state.alliances) {
    if (a.active && a.electionType === electionType && a.partnerPartyIds.includes(state.playerPartyId)) {
      a.partnerPartyIds.forEach((p) => alliancePartnerIds.add(p));
    }
  }
  let allianceProjectedSeats = 0;
  alliancePartnerIds.forEach((pid) => {
    allianceProjectedSeats += projectedSeatsByParty[pid] || 0;
  });

  return {
    projectedSeatsByParty,
    projectedVoteShareByParty,
    strongSeats,
    swingSeats,
    weakSeats,
    allianceProjectedSeats,
  };
}

// ==================================================
// LIVE 20-ROUND VOTE COUNTING ENGINE
// ==================================================

export function initializeLiveElection(state: GameState, electionType: ElectionType): GameState {
  // Ensure player has at least filled remaining seats or runs where ticketed
  const next = structuredClone(state);
  const seats = next.constituencies[electionType];
  const totalSeats = seats.length;
  const majorityMark = getMajorityMark(totalSeats);

  const constituenciesMap: Record<string, ConstituencyCountingState> = {};
  const seatTally: Record<string, { leading: number; won: number }> = {};
  const voteTally: Record<string, number> = {};

  for (const pid of Object.keys(next.parties)) {
    seatTally[pid] = { leading: 0, won: 0 };
    voteTally[pid] = 0;
  }

  for (const c of seats) {
    const scores = computeConstituencyEffectiveScores(next, c, electionType);
    const totalScore = Object.values(scores).reduce((s, v) => s + v, 0) || 1;
    const turnoutPct = Math.min(78, Math.max(44, c.baseTurnoutPct + (Math.random() * 6 - 3)));
    const totalValidBallots = Math.round((c.totalVoters * turnoutPct) / 100);

    // Compute final target votes per candidate, strictly summing to totalValidBallots
    const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const candidates: CandidateCountingRecord[] = [];
    let allocatedBallots = 0;

    entries.forEach(([pid, score], idx) => {
      const noise = 0.92 + Math.random() * 0.16;
      const rawShare = (score * noise) / totalScore;
      let targetVotes =
        idx === entries.length - 1
          ? Math.max(100, totalValidBallots - allocatedBallots)
          : Math.round(totalValidBallots * rawShare);
      if (idx < entries.length - 1 && allocatedBallots + targetVotes >= totalValidBallots) {
        targetVotes = Math.max(50, totalValidBallots - allocatedBallots - (entries.length - idx));
      }
      allocatedBallots += targetVotes;

      // Distribute targetVotes across exactly 20 rounds with realistic early/late swing profiles!
      const roundVotes: number[] = [];
      let assigned = 0;
      const lateSurgeFactor = idx % 2 === 0 ? 0.85 : 1.15; // Allows thrilling lead changes across rounds!
      const weights: number[] = [];
      for (let r = 0; r < 20; r++) {
        const progress = r / 19;
        const w = (0.8 + Math.random() * 0.45) * (1 + (lateSurgeFactor - 1) * (progress - 0.5) * 1.4);
        weights.push(Math.max(0.2, w));
      }
      const wSum = weights.reduce((a, b) => a + b, 0);
      for (let r = 0; r < 20; r++) {
        if (r === 19) {
          roundVotes.push(Math.max(0, targetVotes - assigned));
        } else {
          const rv = Math.min(targetVotes - assigned, Math.round((targetVotes * weights[r]) / wSum));
          roundVotes.push(rv);
          assigned += rv;
        }
      }

      const polId =
        pid === next.playerPartyId
          ? next.tickets[electionType][c.id]
          : next.allPartyTickets[electionType][c.id]?.[pid];
      const pol = polId ? next.politicians[polId] : undefined;

      candidates.push({
        candidateId: pol?.id || `cand_${c.id}_${pid}`,
        candidateName: pol?.fullName || `${next.parties[pid]?.shortName || pid} Nominee`,
        partyId: pid,
        isRebel: pol?.status === 'rebel',
        isIndependent: pid === 'ind',
        roundVotes,
        cumulativeVotes: 0,
        votePct: 0,
        status: 'TRAILING',
      });
    });

    constituenciesMap[c.id] = {
      constituencyId: c.id,
      name: c.name,
      district: c.district,
      region: c.region,
      totalValidBallots,
      currentRound: 0,
      totalRounds: 20,
      candidates,
      leadingPartyId: '',
      leadingCandidateName: 'Counting Starting',
      runnerUpVotes: 0,
      margin: 0,
      completed: false,
    };
  }

  next.phase = 'counting';
  next.activeElectionType = electionType;
  next.liveElection = {
    electionType,
    totalSeats,
    majorityMark,
    isRunning: true,
    isPaused: false,
    completed: false,
    speedMultiplier: 1,
    globalRound: 0,
    constituencies: constituenciesMap,
    seatTally,
    voteTally,
    lastLeadChangeHeadline: `Counting begins across all ${totalSeats} seats. Majority mark: ${majorityMark}.`,
  };

  return next;
}

export function stepLiveCountingRound(state: GameState, roundsToAdvance = 1): GameState {
  if (!state.liveElection || state.liveElection.completed) return state;
  const next = structuredClone(state);
  const live = next.liveElection!;

  const prevLeaders: Record<string, string> = {};
  for (const [cid, cState] of Object.entries(live.constituencies)) {
    prevLeaders[cid] = cState.leadingPartyId;
  }

  for (let step = 0; step < roundsToAdvance; step++) {
    if (live.globalRound >= 20) break;
    const roundIdx = live.globalRound;
    live.globalRound += 1;

    for (const cState of Object.values(live.constituencies)) {
      if (cState.currentRound < 20) {
        const batchAdd = roundIdx;
        cState.currentRound = batchAdd + 1;
        let totalCountedInConst = 0;

        for (const cand of cState.candidates) {
          // Strict monotonic addition — counted votes never decrease and never double count
          cand.cumulativeVotes += cand.roundVotes[batchAdd] || 0;
          totalCountedInConst += cand.cumulativeVotes;
        }

        cState.candidates.sort((a, b) => b.cumulativeVotes - a.cumulativeVotes);
        for (let i = 0; i < cState.candidates.length; i++) {
          const cand = cState.candidates[i];
          cand.votePct = totalCountedInConst > 0 ? Number(((cand.cumulativeVotes / totalCountedInConst) * 100).toFixed(1)) : 0;
          if (cState.currentRound >= 20) {
            cand.status = i === 0 ? 'WON' : 'LOST';
          } else {
            cand.status = i === 0 ? 'LEADING' : 'TRAILING';
          }
        }

        const leader = cState.candidates[0];
        const runner = cState.candidates[1];
        cState.leadingPartyId = leader?.partyId || '';
        cState.leadingCandidateName = leader?.candidateName || '';
        cState.runnerUpVotes = runner?.cumulativeVotes || 0;
        cState.margin = (leader?.cumulativeVotes || 0) - (runner?.cumulativeVotes || 0);
        cState.completed = cState.currentRound >= 20;
        if (cState.completed && leader) {
          cState.declaredWinnerPartyId = leader.partyId;
          cState.declaredWinnerName = leader.candidateName;
        }
      }
    }
  }

  // Recompute aggregate seatTally and voteTally
  for (const pid of Object.keys(live.seatTally)) {
    live.seatTally[pid] = { leading: 0, won: 0 };
    live.voteTally[pid] = 0;
  }

  let leadFlipNote = '';
  for (const cState of Object.values(live.constituencies)) {
    for (const cand of cState.candidates) {
      live.voteTally[cand.partyId] = (live.voteTally[cand.partyId] || 0) + cand.cumulativeVotes;
    }
    const leaderId = cState.leadingPartyId;
    if (leaderId && live.seatTally[leaderId]) {
      if (cState.completed) live.seatTally[leaderId].won += 1;
      else live.seatTally[leaderId].leading += 1;
    }
    if (prevLeaders[cState.constituencyId] && prevLeaders[cState.constituencyId] !== leaderId && !leadFlipNote) {
      leadFlipNote = `Round ${live.globalRound}: ${next.parties[leaderId]?.shortName} overtakes in ${cState.name} (Margin: ${cState.margin.toLocaleString()}).`;
    }
  }

  if (leadFlipNote) {
    live.lastLeadChangeHeadline = leadFlipNote;
  }

  if (live.globalRound >= 20) {
    live.completed = true;
    live.isRunning = false;

    // Record election history
    const seatResults: Record<string, number> = {};
    const totalVotesAll = Object.values(live.voteTally).reduce((s, v) => s + v, 0) || 1;
    const voteSharePct: Record<string, number> = {};

    for (const pid of Object.keys(next.parties)) {
      seatResults[pid] = live.seatTally[pid]?.won || 0;
      voteSharePct[pid] = Number((((live.voteTally[pid] || 0) / totalVotesAll) * 100).toFixed(1));
    }

    const topParty = Object.entries(seatResults).sort((a, b) => b[1] - a[1])[0]?.[0] || next.playerPartyId;
    live.lastLeadChangeHeadline = `COUNTING COMPLETED — ${next.parties[topParty]?.name} leads tally with ${seatResults[topParty]} seats.`;

    const histEntry: ElectionHistoryEntry = {
      id: `hist_${Date.now()}`,
      cycleNumber: next.electionHistory.length + 1,
      year: next.cycleYear,
      electionType: live.electionType,
      totalSeats: live.totalSeats,
      seatResults,
      voteSharePct,
      winnerPartyId: topParty,
      summary: `${live.electionType.replace('_', ' ').toUpperCase()}: ${next.parties[topParty]?.shortName} won ${seatResults[topParty]}/${live.totalSeats} seats.`,
    };
    next.electionHistory.unshift(histEntry);

    next.news.unshift({
      id: `news_final_${Date.now()}`,
      day: next.day,
      category: 'COUNTING',
      headline: `Final Results Declared: ${next.parties[topParty]?.shortName} wins ${seatResults[topParty]} of ${live.totalSeats} seats`,
      summary: `Election counting concluded across all 20 rounds. ${
        live.electionType === 'vidhan_sabha'
          ? 'Government formation & Chief Minister selection begins.'
          : live.electionType === 'bmc'
          ? 'Corporator Mayoral election & Standing Committee process begins.'
          : 'Parliamentary seat tally finalized for Maharashtra.'
      } (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });

    // Update phase appropriately
    if (live.electionType === 'vidhan_sabha' || live.electionType === 'bmc') {
      next.phase = 'governance';
    }

    // Backlash penalty has now taken effect on this election; retain 35% residual memory
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) * 0.35).toFixed(1));
  }

  return next;
}

// ==================================================
// GOVERNMENT FORMATION (CM & CABINET) & BMC MAYOR
// ==================================================

export function getLatestElectionSeatTally(state: GameState, electionType: ElectionType): Record<string, number> {
  if (state.liveElection && state.liveElection.electionType === electionType && state.liveElection.completed) {
    const out: Record<string, number> = {};
    for (const [pid, t] of Object.entries(state.liveElection.seatTally)) {
      out[pid] = t.won;
    }
    return out;
  }
  const hist = state.electionHistory.find((h) => h.electionType === electionType);
  return hist ? hist.seatResults : {};
}

export function getElectedPoliticiansForParty(
  state: GameState,
  electionType: ElectionType,
  partyId: string
): Politician[] {
  if (state.liveElection && state.liveElection.electionType === electionType && state.liveElection.completed) {
    const wonIds = new Set<string>();
    for (const c of Object.values(state.liveElection.constituencies)) {
      if (c.declaredWinnerPartyId === partyId) {
        const winnerCand = c.candidates[0];
        if (winnerCand && state.politicians[winnerCand.candidateId]) {
          wonIds.add(winnerCand.candidateId);
        }
      }
    }
    const list = Array.from(wonIds).map((id) => state.politicians[id]);
    if (list.length > 0) return list;
  }
  // Fallback to active party politicians
  return Object.values(state.politicians).filter((p) => p.partyId === partyId && p.status === 'active');
}

export function formStateGovernment(
  state: GameState,
  params: {
    rulingCoalitionPartyIds: string[];
    outsideSupportPartyIds: string[];
    chiefMinisterId: string;
    deputyCmIds: string[];
  }
): { nextState: GameState; passedFloorTest: boolean; votesFor: number; votesAgainst: number } {
  const next = structuredClone(state);
  const tally = getLatestElectionSeatTally(next, 'vidhan_sabha');
  const totalSeats = next.constituencies.vidhan_sabha.length;
  const majorityMark = getMajorityMark(totalSeats);

  let votesFor = 0;
  const coalitionSet = new Set([...params.rulingCoalitionPartyIds, ...params.outsideSupportPartyIds]);
  coalitionSet.forEach((pid) => {
    votesFor += tally[pid] || 0;
  });
  const votesAgainst = Math.max(0, totalSeats - votesFor);
  const passed = votesFor >= majorityMark;

  next.stateGovernment.formed = passed;
  next.stateGovernment.rulingCoalitionPartyIds = params.rulingCoalitionPartyIds;
  next.stateGovernment.outsideSupportPartyIds = params.outsideSupportPartyIds;
  next.stateGovernment.governorInvitedPartyId = params.rulingCoalitionPartyIds[0];
  next.stateGovernment.floorTestPassed = passed;
  next.stateGovernment.floorTestVotesFor = votesFor;
  next.stateGovernment.floorTestVotesAgainst = votesAgainst;

  if (passed) {
    next.stateGovernment.chiefMinisterId = params.chiefMinisterId;
    next.stateGovernment.deputyCmIds = params.deputyCmIds;
    next.stateGovernment.stability = params.rulingCoalitionPartyIds.length === 1 ? 88 : 74;

    // Auto-populate unassigned cabinet seats with coalition leaders if empty
    const eligiblePool = params.rulingCoalitionPartyIds.flatMap((pid) =>
      getElectedPoliticiansForParty(next, 'vidhan_sabha', pid)
    );
    let idx = 0;
    for (const min of next.stateGovernment.ministries) {
      if (!min.ministerId && eligiblePool.length > 0) {
        const chosen = eligiblePool[idx % eligiblePool.length];
        min.ministerId = chosen.id;
        min.ministerPerformance = Math.round((chosen.cabinetExperience + chosen.leadership) / 2);
        idx++;
      }
    }

    // Create realistic Assembly governance event
    next.stateGovernment.activeAssemblyEvents = [
      {
        id: `asm_evt_${Date.now()}`,
        title: 'Monsoon Session Supplementary Demands & Farmer Relief',
        description:
          'Opposition MLAs question irrigation completion and urban road repair pace during Vidhan Bhavan Question Hour.',
        ministryId: 'min_agri',
        resolved: false,
        options: [
          {
            label: 'Approve ₹4,500 Cr Fast-Track Relief & Irrigation Audit',
            trustDelta: 4,
            budgetDeltaCr: -4500,
            stabilityDelta: 3,
            outcomeText: 'Assembly passes supplementary budget with broad backing.',
          },
          {
            label: 'Hold Fiscal Line & Defer Allocation to Next Quarter',
            trustDelta: -3,
            budgetDeltaCr: 0,
            stabilityDelta: -2,
            outcomeText: 'Fiscal discipline maintained, though opposition stages walkout.',
          },
        ],
      },
    ];

    const cmName = next.politicians[params.chiefMinisterId]?.fullName || 'Chief Minister';
    if (next.electionHistory[0]?.electionType === 'vidhan_sabha') {
      next.electionHistory[0].chiefMinisterName = cmName;
    }

    next.news.unshift({
      id: `news_cm_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `${cmName} sworn in as Maharashtra Chief Minister after winning ${votesFor}/${totalSeats} Floor Test`,
      summary: `Governor invites coalition after majority support verified in Vidhan Bhavan. Ministry allocation underway. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });
  } else {
    next.news.unshift({
      id: `news_fail_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `Floor Test Shortfall (${votesFor}/${majorityMark} needed)`,
      summary: `Coalition needs additional MLA support letters or outside backing to form the Maharashtra government. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });
  }

  return { nextState: next, passedFloorTest: passed, votesFor, votesAgainst };
}

export function assignMinistryPortfolio(state: GameState, ministryId: string, politicianId: string): GameState {
  const next = structuredClone(state);
  const min = next.stateGovernment.ministries.find((m) => m.id === ministryId);
  const pol = next.politicians[politicianId];
  if (min && pol) {
    min.ministerId = politicianId;
    min.ministerPerformance = Math.round((pol.cabinetExperience * 0.5 + pol.leadership * 0.3 + pol.publicImage * 0.2));
    pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 12);
    // Update government satisfaction based on avg minister performance
    const assigned = next.stateGovernment.ministries.filter((m) => m.ministerId);
    if (assigned.length > 0) {
      const avg = assigned.reduce((s, m) => s + m.ministerPerformance, 0) / assigned.length;
      next.stateGovernment.publicSatisfaction = Math.round(avg);
    }
  }
  return next;
}

export function resolveAssemblyEvent(state: GameState, eventId: string, optionIdx: number): GameState {
  const next = structuredClone(state);
  const evt = next.stateGovernment.activeAssemblyEvents.find((e) => e.id === eventId);
  if (!evt || evt.resolved) return state;
  const opt = evt.options[optionIdx];
  if (!opt) return state;

  evt.resolved = true;
  next.stateGovernment.stateBudgetCr += opt.budgetDeltaCr;
  next.stateGovernment.stability = Math.max(10, Math.min(100, next.stateGovernment.stability + opt.stabilityDelta));
  next.stateGovernment.publicSatisfaction = Math.max(
    10,
    Math.min(100, next.stateGovernment.publicSatisfaction + opt.trustDelta)
  );
  next.parties[next.playerPartyId].publicTrust = Math.max(
    10,
    Math.min(99, next.parties[next.playerPartyId].publicTrust + opt.trustDelta)
  );

  next.news.unshift({
    id: `news_asm_${Date.now()}`,
    day: next.day,
    category: 'GOVERNMENT',
    headline: `Vidhan Bhavan Action: ${evt.title}`,
    summary: `${opt.outcomeText} (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  // Unpopular governance decision brings protesters right outside Vidhan Bhavan + Candidate Grievance + Social Outcry!
  if (opt.trustDelta < 0) {
    next.protest = {
      active: true,
      location: 'vidhan_bhavan',
      title: `Public Protest Outside Vidhan Bhavan: ${evt.title}`,
      reason: opt.outcomeText,
      crowdCount: 16,
      policeCalled: false,
      currentOrder: 'none',
      startedDay: next.day,
    };
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 1.5).toFixed(1));
    pushSocialPost(next, {
      authorName: 'Mumbai Civic Forum',
      handle: '@CivicPulseMH',
      authorType: 'citizen',
      content: `Disappointing stand at Vidhan Bhavan on "${evt.title}". Voters expect timely relief, not delays!`,
      hashtags: ['#VidhanBhavan', '#MaharashtraVoters'],
      sentiment: 'critical',
    });
    const concernedMla = Object.values(next.politicians).find(
      (p) => p.partyId === next.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active'
    );
    if (concernedMla) {
      queueCandidateGrievance(
        next,
        concernedMla,
        `Backlash in ${concernedMla.district} Over Assembly Stand`,
        `People outside Vidhan Bhavan and in ${concernedMla.district} are furious about "${evt.title}". Please announce corrective relief soon or I may step down.`,
        `Unpopular Vidhan Bhavan decision`
      );
    }
  }

  return next;
}

export function electBMCMayor(
  state: GameState,
  params: {
    rulingPartyIds: string[];
    mayorId: string;
    deputyMayorId: string;
  }
): { nextState: GameState; elected: boolean; votesFor: number; votesAgainst: number } {
  const next = structuredClone(state);
  const tally = getLatestElectionSeatTally(next, 'bmc');
  const totalWards = next.constituencies.bmc.length;
  const majority = getMajorityMark(totalWards);

  let votesFor = 0;
  params.rulingPartyIds.forEach((pid) => {
    votesFor += tally[pid] || 0;
  });
  const votesAgainst = Math.max(0, totalWards - votesFor);
  const elected = votesFor >= majority;

  next.municipalGovernment.formed = elected;
  next.municipalGovernment.rulingPartyIds = params.rulingPartyIds;
  next.municipalGovernment.corporatorVoteFor = votesFor;
  next.municipalGovernment.corporatorVoteAgainst = votesAgainst;

  // Standing committee proportional allocation (16 members)
  const scSize = 16;
  const scAlloc = Object.entries(tally)
    .filter(([, seats]) => seats > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([pid, seats]) => ({
      partyId: pid,
      seats: Math.max(0, Math.round((seats / Math.max(1, totalWards)) * scSize)),
    }))
    .filter((s) => s.seats > 0);
  next.municipalGovernment.standingCommittee = scAlloc;

  if (elected) {
    next.municipalGovernment.mayorId = params.mayorId;
    next.municipalGovernment.deputyMayorId = params.deputyMayorId;
    const mayorName = next.politicians[params.mayorId]?.fullName || 'Mayor';
    if (next.electionHistory[0]?.electionType === 'bmc') {
      next.electionHistory[0].mayorName = mayorName;
    }

    next.news.unshift({
      id: `news_mayor_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `${mayorName} elected Mumbai Mayor in BMC House vote (${votesFor}/${totalWards} corporators)`,
      summary: `Standing Committee constituted proportionally while Municipal Commissioner retains executive civic administration. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });
  }

  return { nextState: next, elected, votesFor, votesAgainst };
}

export function investMunicipalProject(state: GameState, issue: CivicIssue, costCr: number): GameState {
  const next = structuredClone(state);
  if (next.municipalGovernment.municipalBudgetCr < costCr) return state;
  next.municipalGovernment.municipalBudgetCr -= costCr;
  next.municipalGovernment.civicScores[issue] = Math.min(98, (next.municipalGovernment.civicScores[issue] || 55) + 7);
  next.parties[next.playerPartyId].publicTrust = Math.min(99, next.parties[next.playerPartyId].publicTrust + 1.5);
  return next;
}

export function startNewElectionCycle(state: GameState, nextElectionType: ElectionType): GameState {
  const next = structuredClone(state);
  next.cycleYear += nextElectionType === 'vidhan_sabha' ? 1 : 0;
  next.activeElectionType = nextElectionType;
  next.phase = 'alliance_tickets';
  next.campaignDaysRemaining = 24;
  next.liveElection = null;

  // Reset campaign boosts for fresh election cycle
  for (const c of next.constituencies[nextElectionType]) {
    c.campaignBoostByParty = {};
  }

  next.news.unshift({
    id: `news_cycle_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `Election Schedule Announced for ${
      nextElectionType === 'vidhan_sabha'
        ? 'Maharashtra Vidhan Sabha (288 Seats)'
        : nextElectionType === 'lok_sabha'
        ? 'Maharashtra Lok Sabha (48 Seats)'
        : `BMC Municipal Corporation (${next.constituencies.bmc.length} Wards)`
    }`,
    summary: `Parties begin seat-sharing negotiations, ticket distribution, and campaign preparations. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  return next;
}

export function createDynamicPartyEvent(state: GameState): PartyEvent {
  const party = state.parties[state.playerPartyId];
  const events: Omit<PartyEvent, 'id' | 'day' | 'resolved'>[] = [
    {
      title: 'District Unit Faction Dispute',
      description: `Two senior organizers in ${party.officesDistricts[0] || 'Pune'} disagree over campaign coordination responsibilities.`,
      category: 'faction_dispute',
      choices: [
        {
          label: 'Convene reconciliation meeting & share district duties',
          trustDelta: 1,
          treasuryDelta: -1,
          loyaltyDelta: 8,
          outcome: 'Both factions agree to work jointly under a unified campaign committee.',
        },
        {
          label: 'Enforce strict disciplinary warning from Party HQ',
          trustDelta: -1,
          treasuryDelta: 0,
          loyaltyDelta: -6,
          outcome: 'Order restored publicly, though regional enthusiasm cooled slightly.',
        },
      ],
    },
    {
      title: 'Regional Leader Seeks Party Merger / Induction',
      description: 'An influential independent municipal bloc offers to merge into your party ahead of polling.',
      category: 'merger',
      choices: [
        {
          label: 'Approve induction & grant General Secretary berth',
          trustDelta: 2,
          treasuryDelta: 4,
          loyaltyDelta: 5,
          outcome: 'Party worker base expands across neighboring wards and talukas.',
        },
        {
          label: 'Decline merger to preserve core ideological identity',
          trustDelta: 1,
          treasuryDelta: 0,
          loyaltyDelta: 4,
          outcome: 'Core cadres applaud ideological clarity.',
        },
      ],
    },
    {
      title: 'Grassroots Karyakarta Expansion Drive',
      description: 'Youth wing proposes opening 200 new booth-level outreach desks across Maharashtra.',
      category: 'expansion',
      choices: [
        {
          label: 'Fund booth outreach drive (₹3 Cr)',
          trustDelta: 2.5,
          treasuryDelta: -3,
          loyaltyDelta: 6,
          outcome: 'Volunteer mobilization surges across urban and rural booths.',
        },
        {
          label: 'Run volunteer-only digital drive',
          trustDelta: 0.8,
          treasuryDelta: 0,
          loyaltyDelta: 2,
          outcome: 'Modest volunteer recruitment at zero treasury cost.',
        },
      ],
    },
  ];
  const picked = events[state.day % events.length];
  return {
    ...picked,
    id: `pevt_${Date.now()}`,
    day: state.day,
    resolved: false,
  };
}

export function resolvePartyEvent(state: GameState, eventId: string, choiceIdx: number): GameState {
  const next = structuredClone(state);
  const evt = next.partyEvents.find((e) => e.id === eventId);
  if (!evt || evt.resolved) return state;
  const choice = evt.choices[choiceIdx];
  if (!choice) return state;

  evt.resolved = true;
  const party = next.parties[next.playerPartyId];
  party.publicTrust = Math.max(10, Math.min(99, party.publicTrust + choice.trustDelta));
  party.treasuryCr = Math.max(0, party.treasuryCr + choice.treasuryDelta);
  if (choice.loyaltyDelta > 0) {
    party.workersCount += 1200;
  }

  for (const p of Object.values(next.politicians)) {
    if (p.partyId === next.playerPartyId) {
      p.loyalty = Math.max(10, Math.min(100, p.loyalty + choice.loyaltyDelta));
    }
  }

  next.news.unshift({
    id: `news_pevt_${Date.now()}`,
    day: next.day,
    category: 'PARTY',
    headline: `${party.shortName} HQ Decision: ${evt.title}`,
    summary: `${choice.outcome} (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  // Harsh internal action sparks demonstration outside Party HQ + Candidate Message
  if (choice.trustDelta < 0 || choice.loyaltyDelta < 0) {
    next.protest = {
      active: true,
      location: 'party_hq',
      title: `Cadre Agitation Outside Party HQ: ${evt.title}`,
      reason: choice.outcome,
      crowdCount: 16,
      policeCalled: false,
      currentOrder: 'none',
      startedDay: next.day,
    };
    const upsetLeader = Object.values(next.politicians).find(
      (p) => p.partyId === next.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active'
    );
    if (upsetLeader) {
      upsetLeader.relationshipWithPlayer = Math.max(-100, upsetLeader.relationshipWithPlayer - 14);
      queueCandidateGrievance(
        next,
        upsetLeader,
        `Disappointed by HQ Decision: ${evt.title}`,
        `Many party workers feel alienated by today's HQ ruling. Please mend fences with the district unit before leaders begin quitting.`,
        `Harsh HQ Party Decision`
      );
    }
    checkAndTriggerPartySplit(next);
  }

  return next;
}

// ==================================================
// PUBLIC PROTESTS, POLICE COMMAND & ELECTION IMPACT
// ==================================================

const PROTEST_LOCATION_LABELS: Record<ProtestLocationId, string> = {
  vidhan_bhavan: 'Vidhan Bhavan',
  mantralaya: 'Mantralaya Secretariat',
  bmc: 'BMC Headquarters',
  party_hq: 'Party Headquarters',
};

export function triggerProtestScenario(
  state: GameState,
  location: ProtestLocationId,
  title: string,
  reason: string
): GameState {
  const next = structuredClone(state);
  next.protest = {
    active: true,
    location,
    title,
    reason,
    crowdCount: 16,
    policeCalled: false,
    currentOrder: 'none',
    startedDay: next.day,
  };
  next.news.unshift({
    id: `news_prot_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `BREAKING: Protesters Gather Outside ${PROTEST_LOCATION_LABELS[location]}`,
    summary: `${title} — ${reason} (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });
  return next;
}

export function enactControversialExecutiveOrder(
  state: GameState,
  location: ProtestLocationId,
  policyTitle: string,
  treasuryGainCr: number,
  protestReason: string
): GameState {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  party.treasuryCr = Number((party.treasuryCr + treasuryGainCr).toFixed(1));
  party.publicTrust = Math.max(8, Number((party.publicTrust - 4.5).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 2.0).toFixed(1));

  if (next.stateGovernment.formed) {
    next.stateGovernment.publicSatisfaction = Math.max(10, next.stateGovernment.publicSatisfaction - 6);
  }

  next.protest = {
    active: true,
    location,
    title: `Citizens Protest Outside ${PROTEST_LOCATION_LABELS[location]}`,
    reason: `${policyTitle}: ${protestReason}`,
    crowdCount: 16,
    policeCalled: false,
    currentOrder: 'none',
    startedDay: next.day,
  };

  next.news.unshift({
    id: `news_exec_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `Public Outcry Over "${policyTitle}" — Crowds March Outside ${PROTEST_LOCATION_LABELS[location]}`,
    summary: `${protestReason} Party funds rose by ₹${treasuryGainCr} Cr, but public trust fell (-4.5%) and citizens gathered outside. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Citizen Action Mumbai',
    handle: '@VoiceOfMumbai',
    authorType: 'citizen',
    content: `Massive anger over "${policyTitle}"! Protesters are already gathering outside ${PROTEST_LOCATION_LABELS[location]}. Will the leadership listen?`,
    hashtags: ['#MumbaiProtest', `#${PROTEST_LOCATION_LABELS[location].replace(/\s+/g, '')}`],
    sentiment: 'critical',
  });

  const upsetCandidate = Object.values(next.politicians).find(
    (p) =>
      p.partyId === next.playerPartyId &&
      p.id !== 'pol_player_president' &&
      p.status === 'active' &&
      !(next.candidateMessages || []).some((m) => m.politicianId === p.id && m.status === 'unread')
  );
  if (upsetCandidate) {
    queueCandidateGrievance(
      next,
      upsetCandidate,
      `Objection to "${policyTitle}"`,
      `Voters in ${upsetCandidate.district} are questioning why our party passed "${policyTitle}". Please provide local relief or I cannot defend this in my constituency and may switch parties.`,
      `Disagreement over ${policyTitle}`
    );
  }

  return next;
}

export function callPoliceForProtest(state: GameState): GameState {
  if (!state.protest || !state.protest.active) return state;
  const next = structuredClone(state);
  next.protest!.policeCalled = true;
  next.news.unshift({
    id: `news_polcall_${Date.now()}`,
    day: next.day,
    category: 'GOVERNMENT',
    headline: `Mumbai Police Riot Squad Deployed Outside ${PROTEST_LOCATION_LABELS[next.protest!.location]}`,
    summary: `Police officers armed with wooden lathis take positions outside ${PROTEST_LOCATION_LABELS[next.protest!.location]} awaiting leadership orders. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });
  return next;
}

export function issuePoliceOrder(
  state: GameState,
  order: 'cordon' | 'dialogue' | 'lathi_charge'
): GameState {
  if (!state.protest || !state.protest.active) return state;
  const next = structuredClone(state);
  if (!next.publicOrderHistory) next.publicOrderHistory = [];
  if (!next.news) next.news = [];
  if (!next.socialFeed) next.socialFeed = [];
  if (!next.candidateMessages) next.candidateMessages = [];
  if (!next.politicians) next.politicians = {};

  const protest = next.protest!;
  const party = next.parties[next.playerPartyId];
  if (!party) return state;

  if (protest.againstPlayer && order === 'lathi_charge') {
    return executeForcedResignation(
      next,
      'Attempted to use police lathi charge against citizens protesting a criminal offense — Governor & Party Board forced immediate resignation!'
    );
  }

  protest.policeCalled = true;
  protest.currentOrder = order;
  const locName = PROTEST_LOCATION_LABELS[protest.location] || 'Civic Plaza';

  if (order === 'cordon') {
    party.publicTrust = Math.max(10, Number((party.publicTrust - 0.8).toFixed(1)));
    next.news.unshift({
      id: `news_cordon_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `Police Form Barricade Line Outside ${locName}`,
      summary: `Officers maintain perimeter without using force as protesters continue slogans. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });
    return next;
  }

  if (order === 'dialogue') {
    const cost = party.treasuryCr >= 4 ? 4 : Math.min(party.treasuryCr, 1);
    party.treasuryCr = Number((party.treasuryCr - cost).toFixed(1));
    party.publicTrust = Math.min(99, Number((party.publicTrust + 4.0).toFixed(1)));
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + 2.5).toFixed(1));
    if (next.stateGovernment.formed) {
      next.stateGovernment.publicSatisfaction = Math.min(100, next.stateGovernment.publicSatisfaction + 5);
    }

    next.publicOrderHistory.unshift({
      id: `poh_${Date.now()}`,
      day: next.day,
      title: protest.title,
      decision: 'dialogue',
      nextElectionImpact: 2.5,
      trustDelta: 4.0,
      summary: `Held peaceful talks & ₹${cost} Cr relief outside ${locName}; boosted next-election goodwill (+2.5 pts).`,
    });

    next.news.unshift({
      id: `news_dial_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `Peaceful Dialogue Ends ${locName} Protest (+4% Public Trust)`,
      summary: `Negotiated settlement wins praise across Maharashtra and lifts party goodwill (+2.5 swing bonus) for the next election. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });

    pushSocialPost(next, {
      authorName: 'Maharashtra Civic Observer',
      handle: '@MahaPolWatch',
      authorType: 'journalist',
      content: `Respectable statesmanship outside ${locName} today: ${party.shortName} chose dialogue & relief instead of force. Crowd dispersed peacefully!`,
      hashtags: ['#PeacefulDialogue', `#${party.shortName}`, '#Mumbai'],
      sentiment: 'positive',
    });
    return next;
  }

  // LATHI CHARGE (Using Sticks to Beat Back & Disperse Protesters) -> Heavy Next-Election Penalty!
  party.publicTrust = Math.max(8, Number((party.publicTrust - 11.0).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 7.5).toFixed(1));

  if (next.stateGovernment.formed) {
    next.stateGovernment.publicSatisfaction = Math.max(8, next.stateGovernment.publicSatisfaction - 12);
    next.stateGovernment.stability = Math.max(15, next.stateGovernment.stability - 8);
  }

  for (const pol of Object.values(next.politicians)) {
    if (pol.partyId === next.playerPartyId) {
      pol.loyalty = Math.max(10, pol.loyalty - 6);
      pol.relationshipWithPlayer = Math.max(-100, pol.relationshipWithPlayer - 8);
    }
  }

  next.publicOrderHistory.unshift({
    id: `poh_${Date.now()}`,
    day: next.day,
    title: protest.title,
    decision: 'lathi_charge',
    nextElectionImpact: -7.5,
    trustDelta: -11.0,
    summary: `Ordered Police Lathi Charge outside ${locName}; cleared crowd but triggered -7.5 pt vote backlash for next election.`,
  });

  next.news.unshift({
    id: `news_lathi_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `OUTCRY: Police Lathi Charge Outside ${locName} Sparks Massive Voter Backlash`,
    summary: `Batons used to disperse protesters outside ${locName}. Public Trust drops 11%, party leaders express unease, and analysts warn of a -7.5 pt swing penalty in the NEXT election! (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Aamchi Mumbai Voices',
    handle: '@MumbaiCitizenFirst',
    authorType: 'citizen',
    content: `Shocking scenes of police lathi charge outside ${locName}! Citizens won't forget batons being used on protesters when the next voting day arrives.`,
    hashtags: ['#LathiChargeBacklash', `#${locName.replace(/\s+/g, '')}`, '#NextElection'],
    sentiment: 'critical',
  });

  const shockedCandidate = Object.values(next.politicians).find(
    (p) =>
      p.partyId === next.playerPartyId &&
      p.id !== 'pol_player_president' &&
      p.status === 'active' &&
      !(next.candidateMessages || []).some((m) => m.politicianId === p.id && m.status === 'unread')
  );
  if (shockedCandidate) {
    queueCandidateGrievance(
      next,
      shockedCandidate,
      `Urgent Warning After ${locName} Lathi Charge`,
      `President, ordering police lathi charge outside ${locName} is hurting our election chances across ${shockedCandidate.district}. Issue public outreach & support now, or I will resign and join another party!`,
      `Opposition to police lathi charge outside ${locName}`
    );
  }

  checkAndTriggerPartySplit(next);
  return next;
}

export function clearResolvedProtest(state: GameState): GameState {
  if (!state.protest) return state;
  const next = structuredClone(state);
  next.protest = null;
  return next;
}

// ==================================================
// CANDIDATE GRIEVANCE MESSAGES, DEFECTION & SOCIAL MEDIA
// ==================================================

export function pushSocialPost(
  state: GameState,
  params: {
    authorName: string;
    handle: string;
    authorType: SocialAuthorType;
    partyId?: string;
    content: string;
    hashtags: string[];
    sentiment: 'positive' | 'neutral' | 'critical';
  }
): void {
  if (!state.socialFeed) state.socialFeed = [];
  const baseLikes = params.sentiment === 'critical' ? 1850 : params.authorType === 'defector' ? 2400 : 820;
  state.socialFeed.unshift({
    id: `soc_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    day: state.day,
    authorName: params.authorName,
    handle: params.handle,
    authorType: params.authorType,
    partyId: params.partyId,
    content: params.content,
    hashtags: params.hashtags,
    likes: baseLikes + Math.floor(Math.random() * 900),
    reposts: Math.round(baseLikes * 0.28) + Math.floor(Math.random() * 180),
    replies: Math.round(baseLikes * 0.12) + Math.floor(Math.random() * 90),
    sentiment: params.sentiment,
  });
  if (state.socialFeed.length > 40) {
    state.socialFeed = state.socialFeed.slice(0, 40);
  }
}

export function queueCandidateGrievance(
  state: GameState,
  pol: Politician,
  subject: string,
  messageText: string,
  triggerReason: string
): void {
  if (!state.candidateMessages) state.candidateMessages = [];
  const alreadyUnread = state.candidateMessages.some(
    (m) => m.politicianId === pol.id && m.status === 'unread'
  );
  if (alreadyUnread) return;

  const msg: CandidateGrievanceMessage = {
    id: `cmsg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    day: state.day,
    politicianId: pol.id,
    senderName: pol.fullName,
    senderPosition: pol.position,
    district: pol.district,
    subject,
    messageText,
    triggerReason,
    status: 'unread',
    options: [
      {
        id: 'opt_grant_package',
        label: 'Approve District Package & Senior Committee Role (₹3 Cr)',
        description: `Commit ₹3 Cr local campaign support & elevate ${pol.fullName}'s party authority. High chance they agree and stay loyal.`,
        costCr: 3,
        loyaltyDelta: 22,
        trustDelta: 0.8,
        acceptProbability: 0.96,
      },
      {
        id: 'opt_promise_talks',
        label: 'Hold Personal Talks & Promise Future Berth (₹0 Cr)',
        description: `Negotiate calmly without spending funds. If ${pol.fullName}'s loyalty is weak, they may reject this offer, resign & join a rival party!`,
        costCr: 0,
        loyaltyDelta: 10,
        trustDelta: 0,
        acceptProbability: 0.55,
      },
      {
        id: 'opt_reject_discipline',
        label: 'Reject Demand & Enforce Discipline',
        description: `Refuse concessions. Unhappy leaders who aren't accommodated will resign and defect to a rival party.`,
        costCr: 0,
        loyaltyDelta: -30,
        trustDelta: -1.5,
        acceptProbability: 0,
      },
    ],
  };

  state.candidateMessages.unshift(msg);
}

function pickRivalPartyId(state: GameState, excludePartyId: string): string {
  const candidates = Object.values(state.parties).filter(
    (p) => p.id !== excludePartyId && !p.isIndependentGroup
  );
  if (candidates.length === 0) return 'ind';
  candidates.sort((a, b) => b.baseVoteShare - a.baseVoteShare);
  return candidates[Math.floor(Math.random() * Math.min(4, candidates.length))].id;
}

function defectPoliticianToRival(
  next: GameState,
  pol: Politician,
  reason: string
): { newPartyId: string; newPartyShort: string } {
  const oldPartyId = pol.partyId;
  const oldPartyShort = next.parties[oldPartyId]?.shortName || 'Party';
  const newPartyId = pickRivalPartyId(next, oldPartyId);
  const newParty = next.parties[newPartyId];
  const newPartyShort = newParty?.shortName || 'Independent';

  // Clear player tickets held by this defecting candidate
  for (const et of ['vidhan_sabha', 'lok_sabha', 'bmc'] as ElectionType[]) {
    for (const [cid, pid] of Object.entries(next.tickets[et])) {
      if (pid === pol.id) {
        delete next.tickets[et][cid];
        if (next.allPartyTickets[et][cid]?.[next.playerPartyId] === pol.id) {
          delete next.allPartyTickets[et][cid][next.playerPartyId];
        }
      }
    }
  }

  pol.partyId = newPartyId;
  pol.status = 'active';
  pol.loyalty = 74;
  pol.relationshipWithPlayer = -65;

  // Give them a ticket in the rival party in their home district!
  const targetSeat =
    next.constituencies.vidhan_sabha.find((c) => c.district === pol.district) ||
    next.constituencies.vidhan_sabha[0];
  if (targetSeat) {
    if (!next.allPartyTickets.vidhan_sabha[targetSeat.id]) {
      next.allPartyTickets.vidhan_sabha[targetSeat.id] = {};
    }
    next.allPartyTickets.vidhan_sabha[targetSeat.id][newPartyId] = pol.id;
    targetSeat.partyStrengths[newPartyId] = (targetSeat.partyStrengths[newPartyId] || 15) + 4;
  }

  // Impact on player party trust & next-election swing
  const playerParty = next.parties[next.playerPartyId];
  playerParty.publicTrust = Math.max(8, Number((playerParty.publicTrust - 2.4).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 1.2).toFixed(1));

  next.news.unshift({
    id: `news_defect_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `DEFECTION: ${pol.fullName} Resigns From ${oldPartyShort}, Joins ${newPartyShort}!`,
    summary: `After talks failed (${reason}), ${pol.fullName} quit ${oldPartyShort} and joined ${newParty?.name || newPartyShort} in ${pol.district}. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: pol.fullName,
    handle: `@${pol.fullName.replace(/\s+/g, '')}`,
    authorType: 'defector',
    partyId: newPartyId,
    content: `Today I have officially resigned from ${oldPartyShort} as my concerns for ${pol.district} were not agreed to. Excited to join ${newPartyShort} and serve Maharashtra!`,
    hashtags: ['#PartySwitch', `#${newPartyShort}`, '#MaharashtraPolitics'],
    sentiment: 'critical',
  });

  return { newPartyId, newPartyShort };
}

export function resolveCandidateGrievance(
  state: GameState,
  messageId: string,
  optionId: string
): { nextState: GameState; agreed: boolean; summary: string } {
  const next = structuredClone(state);
  const msg = (next.candidateMessages || []).find((m) => m.id === messageId);
  if (!msg || msg.status !== 'unread') {
    return { nextState: state, agreed: false, summary: 'Message already handled.' };
  }

  const opt = msg.options.find((o) => o.id === optionId);
  const pol = next.politicians[msg.politicianId];
  const playerParty = next.parties[next.playerPartyId];
  if (!opt || !pol) {
    return { nextState: state, agreed: false, summary: 'Candidate record not found.' };
  }

  if (opt.costCr > 0 && playerParty.treasuryCr < opt.costCr) {
    return {
      nextState: state,
      agreed: false,
      summary: `Insufficient party funds (needs ₹${opt.costCr} Cr). Choose another option or raise funds.`,
    };
  }

  playerParty.treasuryCr = Number((playerParty.treasuryCr - opt.costCr).toFixed(1));

  // Decide whether the unhappy candidate agrees to the proposed solution
  let agreed = false;
  if (opt.acceptProbability >= 0.9) {
    agreed = pol.relationshipWithPlayer > -85;
  } else if (opt.acceptProbability > 0) {
    const score = pol.loyalty * 0.75 + (pol.relationshipWithPlayer + 100) * 0.25;
    agreed = score >= 58;
  } else {
    agreed = false;
  }

  if (agreed) {
    pol.loyalty = Math.min(100, pol.loyalty + opt.loyaltyDelta);
    pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 22);
    pol.status = 'active';
    playerParty.publicTrust = Math.min(99, Number((playerParty.publicTrust + opt.trustDelta).toFixed(1)));
    msg.status = 'resolved_stayed';
    msg.resolutionSummary = `${pol.fullName} accepted your solution ("${opt.label}") and pledged full support to ${playerParty.shortName}.`;

    next.news.unshift({
      id: `news_reconcile_${Date.now()}`,
      day: next.day,
      category: 'PARTY',
      headline: `Unity Restored: ${pol.fullName} Resolves Differences With ${playerParty.shortName}`,
      summary: `${msg.resolutionSummary} (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });

    pushSocialPost(next, {
      authorName: pol.fullName,
      handle: `@${pol.fullName.replace(/\s+/g, '')}`,
      authorType: 'player_party',
      partyId: next.playerPartyId,
      content: `Had a constructive discussion with Party President. All misunderstandings cleared — standing united with ${playerParty.shortName} for ${pol.district}!`,
      hashtags: [`#${playerParty.shortName}United`, `#${pol.district.replace(/\s+/g, '')}`],
      sentiment: 'positive',
    });

    return { nextState: next, agreed: true, summary: msg.resolutionSummary };
  }

  // Not agreed -> Candidate resigns and joins a rival Maharashtra party!
  const { newPartyId, newPartyShort } = defectPoliticianToRival(next, pol, msg.subject);
  msg.status = 'rejected_defected';
  msg.defectedToPartyId = newPartyId;
  msg.resolutionSummary = `${pol.fullName} rejected "${opt.label}", resigned from ${playerParty.shortName}, and joined ${newPartyShort}!`;

  // Lower morale across nearby senior leaders when one defects — multiple unhappy senior leaders can spark a Shiv Sena-style split!
  for (const colleague of Object.values(next.politicians)) {
    if (colleague.partyId === next.playerPartyId && colleague.id !== 'pol_player_president' && colleague.status === 'active') {
      if (colleague.district === pol.district || colleague.loyalty < 65) {
        colleague.loyalty = Math.max(12, colleague.loyalty - 10);
        colleague.relationshipWithPlayer = Math.max(-100, colleague.relationshipWithPlayer - 14);
      }
    }
  }
  checkAndTriggerPartySplit(next);

  return { nextState: next, agreed: false, summary: msg.resolutionSummary };
}

export function publishPlayerSocialPost(
  state: GameState,
  theme: 'development' | 'outreach' | 'youth' | 'opposition' | 'custom',
  customText?: string
): { nextState: GameState; summary: string } {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  const presidentName = next.politicians['pol_player_president']?.fullName || 'Party President';

  const costCr = theme === 'outreach' ? 1.5 : 0.8;
  if (party.treasuryCr < costCr) {
    return { nextState: state, summary: `Need ₹${costCr} Cr for digital campaign boost.` };
  }
  party.treasuryCr = Number((party.treasuryCr - costCr).toFixed(1));

  let content = customText?.trim() || '';
  let hashtags: string[] = [`#${party.shortName}`, '#Maharashtra'];
  let trustGain = 1.1;
  let swingGain = 0.4;

  if (theme === 'development' && !content) {
    content = `${party.shortName} is focused on real delivery: faster Mumbai transit, clean water across wards, and industrial corridors creating Maharashtra jobs.`;
    hashtags = ['#MaharashtraDevelopment', `#${party.shortName}`, '#InfraPush'];
    trustGain = 1.2;
  } else if (theme === 'outreach' && !content) {
    content = `Public Clarification from ${presidentName}: We hear every citizen's concern. Our doors are open for peaceful dialogue and fair grievance redressal across Maharashtra.`;
    hashtags = ['#JanataSamvad', '#ListeningToCitizens', `#${party.shortName}`];
    trustGain = 2.0;
    swingGain = 0.9;
  } else if (theme === 'youth' && !content) {
    content = `Calling Maharashtra youth! New startup grants, skill academies, and merit-based opportunities anchor ${party.shortName}'s roadmap.`;
    hashtags = ['#MahaYouth', '#StartupMaharashtra', `#${party.shortName}`];
    trustGain = 1.3;
  } else if (theme === 'opposition' && !content) {
    content = `Opposition alliances have no unified vision for Maharashtra. Compare their empty slogans with ${party.shortName}'s clear statewide agenda!`;
    hashtags = ['#MahaDebate', `#${party.shortName}`];
    trustGain = 0.8;
  }

  party.publicTrust = Math.min(99, Number((party.publicTrust + trustGain).toFixed(1)));
  if ((next.nextElectionSwingPenalty || 0) < 0 || theme === 'outreach') {
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) + swingGain).toFixed(1));
  }

  pushSocialPost(next, {
    authorName: `${presidentName} (${party.shortName})`,
    handle: `@${party.shortName}President`,
    authorType: 'player_party',
    partyId: party.id,
    content,
    hashtags,
    sentiment: 'positive',
  });

  // Organic citizen / political reaction post
  pushSocialPost(next, {
    authorName: 'Maharashtra Polls Tracker',
    handle: '@MahaTrendDesk',
    authorType: 'journalist',
    content: `${party.shortName}'s latest statement is trending across Mumbai & Pune timelines. Trust meter ticked up (+${trustGain}%).`,
    hashtags: hashtags.slice(0, 2),
    sentiment: 'neutral',
  });

  return {
    nextState: next,
    summary: `Published to Social Media (+${trustGain}% Public Trust${swingGain > 0 ? `, +${swingGain} poll goodwill` : ''})!`,
  };
}

export function toggleLikeSocialPost(state: GameState, postId: string): GameState {
  const next = structuredClone(state);
  const post = (next.socialFeed || []).find((p) => p.id === postId);
  if (!post) return state;
  if (post.likedByPlayer) {
    post.likedByPlayer = false;
    post.likes = Math.max(0, post.likes - 1);
  } else {
    post.likedByPlayer = true;
    post.likes += 1;
  }
  return next;
}

export function repostSocialPost(state: GameState, postId: string): GameState {
  const next = structuredClone(state);
  const post = (next.socialFeed || []).find((p) => p.id === postId);
  if (!post || post.repostedByPlayer) return state;
  post.repostedByPlayer = true;
  post.reposts += 1;
  if (post.authorType === 'player_party') {
    const p = next.parties[next.playerPartyId];
    p.publicTrust = Math.min(99, Number((p.publicTrust + 0.3).toFixed(1)));
  }
  return next;
}

// ==================================================
// PLAYER CRIMINAL OFFENSE -> PUBLIC PROTEST -> FORCED RESIGNATION
// ==================================================

export function reportPlayerCriminalOffense(
  state: GameState,
  offenseType: CriminalOffenseType,
  title: string,
  description: string,
  location: ProtestLocationId
): GameState {
  const next = structuredClone(state);
  if (!next.news) next.news = [];
  if (!next.socialFeed) next.socialFeed = [];
  if (!next.candidateMessages) next.candidateMessages = [];
  if (!next.criminalHistory) next.criminalHistory = [];

  const party = next.parties[next.playerPartyId];
  if (!party) return state;

  const alreadyUnderCase = Boolean(next.criminalCase?.active && !next.criminalCase.forcedResigned);
  const locName = PROTEST_LOCATION_LABELS[location] || 'Mumbai Civic Plaza';

  party.publicTrust = Math.max(5, Number((party.publicTrust - 16.0).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 9.0).toFixed(1));
  if (next.stateGovernment.formed) {
    next.stateGovernment.publicSatisfaction = Math.max(5, next.stateGovernment.publicSatisfaction - 18);
    next.stateGovernment.stability = Math.max(10, next.stateGovernment.stability - 18);
  }

  for (const pol of Object.values(next.politicians)) {
    if (pol.partyId === next.playerPartyId && pol.id !== 'pol_player_president') {
      pol.loyalty = Math.max(10, pol.loyalty - 14);
      pol.relationshipWithPlayer = Math.max(-100, pol.relationshipWithPlayer - 18);
    }
  }

  const caseObj: CriminalCaseState = {
    active: true,
    offenseType,
    title,
    description,
    day: next.day,
    protestLocation: location,
    pressureLevel: alreadyUnderCase ? 100 : 72,
    resignationDemanded: true,
    forcedResigned: alreadyUnderCase,
    resignedSummary: alreadyUnderCase
      ? `Repeated criminal offense (${title}) while already facing street protests — forced to resign immediately!`
      : undefined,
  };
  next.criminalCase = caseObj;

  // Step 1: Citizens immediately pour into the streets protesting AGAINST THE PLAYER!
  next.protest = {
    active: true,
    location,
    againstPlayer: true,
    title: `PROTEST AGAINST YOU: ${title}`,
    reason: `${description} Citizens & civil groups demand immediate resignation outside ${locName}!`,
    crowdCount: 16,
    policeCalled: true,
    currentOrder: 'cordon',
    startedDay: next.day,
  };

  next.news.unshift({
    id: `news_crime_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `BREAKING CRIME CASE: ${title} — Citizens Protest Outside ${locName} Demanding Resignation!`,
    summary: `${description} Public Trust crashed (-16%) and angry protesters surrounded ${locName}. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Mumbai Breaking Wire',
    handle: '@MumbaiLiveWire',
    authorType: 'journalist',
    content: `SHOCKING: ${title}! Eyewitnesses gathered outside ${locName} demanding immediate resignation of ${party.shortName} President. #ResignNow #Accountability`,
    hashtags: ['#ResignNow', `#${party.shortName}`, '#MumbaiProtest'],
    sentiment: 'critical',
  });

  const upsetLeader = Object.values(next.politicians).find(
    (p) => p.partyId === next.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active'
  );
  if (upsetLeader) {
    queueCandidateGrievance(
      next,
      upsetLeader,
      `Public Outrage Over "${title}"`,
      `President, citizens are protesting against you outside ${locName}. Party MLAs say we cannot face voters unless swift accountability is shown!`,
      `Criminal case & anti-leadership protests`
    );
  }

  if (alreadyUnderCase) {
    return executeForcedResignation(next, caseObj.resignedSummary);
  }

  return next;
}

export function executeForcedResignation(state: GameState, reason?: string): GameState {
  const next = structuredClone(state);
  if (!next.news) next.news = [];
  if (!next.socialFeed) next.socialFeed = [];
  if (!next.criminalHistory) next.criminalHistory = [];

  const party = next.parties[next.playerPartyId];
  const playerPol = next.politicians['pol_player_president'];
  const resignedReason =
    reason ||
    `Massive public protests following "${next.criminalCase?.title || 'Criminal Offense'}" forced immediate resignation from all offices.`;

  if (playerPol) {
    playerPol.status = 'resigned';
    playerPol.publicImage = Math.max(5, playerPol.publicImage - 35);
    playerPol.popularity = Math.max(5, playerPol.popularity - 30);
  }

  // Strip Chief Minister / Mayor power if held
  if (next.stateGovernment.formed && (next.stateGovernment.chiefMinisterId === 'pol_player_president' || next.stateGovernment.rulingCoalitionPartyIds.includes(next.playerPartyId))) {
    next.stateGovernment.formed = false;
    next.stateGovernment.chiefMinisterId = undefined;
    next.stateGovernment.floorTestPassed = false;
  }
  if (next.municipalGovernment.formed && next.municipalGovernment.rulingPartyIds.includes(next.playerPartyId)) {
    next.municipalGovernment.formed = false;
    next.municipalGovernment.mayorId = undefined;
  }

  if (next.criminalCase) {
    next.criminalCase.active = true;
    next.criminalCase.pressureLevel = 100;
    next.criminalCase.forcedResigned = true;
    next.criminalCase.resignedSummary = resignedReason;
  } else {
    next.criminalCase = {
      active: true,
      offenseType: 'street_assault',
      title: 'Criminal Conduct Charge',
      description: resignedReason,
      day: next.day,
      protestLocation: 'vidhan_bhavan',
      pressureLevel: 100,
      resignationDemanded: true,
      forcedResigned: true,
      resignedSummary: resignedReason,
    };
  }

  next.news.unshift({
    id: `news_resign_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `FORCED RESIGNATION: ${playerPol?.fullName || party?.shortName + ' Chief'} Steps Down After Street Protests!`,
    summary: `${resignedReason} (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Maharashtra Citizen Watch',
    handle: '@MahaCivicWatch',
    authorType: 'citizen',
    content: `Citizen protest power wins: ${playerPol?.fullName || 'Party Chief'} has stepped down following the criminal case controversy! #Resigned #Mumbai`,
    hashtags: ['#Resigned', '#PeoplePower', `#${party?.shortName || 'Maharashtra'}`],
    sentiment: 'critical',
  });

  return next;
}

export function acceptForcedResignationAndAppointCaretaker(state: GameState): GameState {
  const next = structuredClone(state);
  if (!next.criminalHistory) next.criminalHistory = [];

  if (next.criminalCase) {
    next.criminalHistory.unshift({ ...next.criminalCase, active: false });
    next.criminalCase = null;
  }
  next.protest = null;

  const successor = Object.values(next.politicians)
    .filter((p) => p.partyId === next.playerPartyId && p.id !== 'pol_player_president' && p.status === 'active')
    .sort((a, b) => b.leadership - a.leadership)[0];

  const party = next.parties[next.playerPartyId];
  const playerPol = next.politicians['pol_player_president'];
  if (playerPol && successor) {
    const oldName = playerPol.fullName;
    playerPol.fullName = `${successor.fullName} (Acting President)`;
    playerPol.position = 'Party President';
    playerPol.status = 'active';
    playerPol.publicImage = Math.max(40, successor.publicImage);
    playerPol.popularity = Math.max(45, successor.popularity);
    successor.position = 'Senior Leader';

    next.news.unshift({
      id: `news_caretaker_${Date.now()}`,
      day: next.day,
      category: 'PARTY',
      headline: `${party?.shortName || 'Party'} Appoints ${successor.fullName} as Acting President After ${oldName} Resigns`,
      summary: `${oldName} resigned amid criminal case protests. ${successor.fullName} takes emergency charge of the party. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });
  } else if (playerPol) {
    playerPol.status = 'active';
  }

  return next;
}

// ==================================================
// SENIOR LEADER REBELLION -> HISTORIC PARTY SPLIT (SHIV SENA STYLE)
// ==================================================

export function getUnhappySeniorLeaders(state: GameState): Politician[] {
  return Object.values(state.politicians).filter(
    (p) =>
      p.partyId === state.playerPartyId &&
      p.id !== 'pol_player_president' &&
      p.status === 'active' &&
      (p.loyalty < 45 || p.relationshipWithPlayer <= -10)
  );
}

export function executePartySplit(next: GameState, customTriggerReason?: string): PartySplitRecord | null {
  if (!next.partySplits) next.partySplits = [];
  if (next.partySplits.length >= 2) return null;

  const oldParty = next.parties[next.playerPartyId];
  if (!oldParty) return null;

  const unhappy = getUnhappySeniorLeaders(next).sort(
    (a, b) => b.leadership + b.popularity - (a.leadership + a.popularity)
  );
  if (unhappy.length < 3) return null;

  const rebelChief = unhappy[0];
  const splitNum = next.partySplits.length + 1;
  const newPartyId = `split_${slugifyId(oldParty.shortName)}_${splitNum}`;
  if (next.parties[newPartyId]) return null;

  const surname = rebelChief.fullName.split(' ').slice(-1)[0] || 'Rebel';
  const isSenaLike =
    oldParty.id === 'shs' ||
    oldParty.id === 'ss_ubt' ||
    /sena/i.test(oldParty.name);

  const newPartyName = isSenaLike
    ? `Shiv Sena (${surname} Faction)`
    : `${oldParty.name} (${surname} Faction)`;
  const newShortName = `${oldParty.shortName.slice(0, 5)}-${surname.slice(0, 2).toUpperCase()}`;

  const altSymbols: PartySymbolId[] = ['shield_star', 'flaming_torch', 'bow_arrow', 'sun_wheel', 'lion_emblem'];
  const symbolId = altSymbols.find((s) => s !== oldParty.symbolId) || 'shield_star';
  const altColors = ['#EA580C', '#D97706', '#DC2626', '#7C3AED'];
  const primaryColor = altColors.find((c) => c.toLowerCase() !== oldParty.primaryColor.toLowerCase()) || '#EA580C';

  const sharePct = Number(Math.max(4.5, oldParty.baseVoteShare * 0.34).toFixed(1));
  const treasuryTaken = Number((oldParty.treasuryCr * 0.22).toFixed(1));
  const workersTaken = Math.round(oldParty.workersCount * 0.28);
  const volunteersTaken = Math.round(oldParty.volunteersCount * 0.26);

  oldParty.baseVoteShare = Number(Math.max(4.0, oldParty.baseVoteShare - sharePct * 0.82).toFixed(1));
  oldParty.treasuryCr = Number(Math.max(5, oldParty.treasuryCr - treasuryTaken).toFixed(1));
  oldParty.workersCount = Math.max(3000, oldParty.workersCount - workersTaken);
  oldParty.volunteersCount = Math.max(1500, oldParty.volunteersCount - volunteersTaken);
  oldParty.publicTrust = Math.max(12, Number((oldParty.publicTrust - 11.5).toFixed(1)));

  const rebelDistricts = Array.from(new Set(unhappy.map((u) => u.district))).slice(0, 8);
  const newParty: Party = {
    id: newPartyId,
    name: newPartyName,
    shortName: newShortName,
    symbolId,
    primaryColor,
    secondaryColor: '#0F172A',
    ideology: oldParty.ideology,
    baseVoteShare: sharePct,
    strongRegions: [...oldParty.strongRegions],
    treasuryCr: Math.max(35, treasuryTaken),
    workersCount: Math.max(8000, workersTaken),
    volunteersCount: Math.max(4000, volunteersTaken),
    publicTrust: 54,
    officesDistricts: rebelDistricts.length > 0 ? rebelDistricts : [...oldParty.officesDistricts.slice(0, 3)],
    description: `Breakaway Maharashtra faction led by ${rebelChief.fullName} after historic vertical split from ${oldParty.shortName}.`,
  };
  next.parties[newPartyId] = newParty;

  // Move unhappy leaders + sympathetic faction workers/MLAs (~25-35%) into the breakaway party
  const activeRest = Object.values(next.politicians).filter(
    (p) =>
      p.partyId === oldParty.id &&
      p.id !== 'pol_player_president' &&
      p.status === 'active' &&
      !unhappy.some((u) => u.id === p.id) &&
      p.loyalty < 65
  );
  const extraCount = Math.min(activeRest.length, Math.max(4, Math.floor(activeRest.length * 0.28)));
  const defectingList = [...unhappy, ...activeRest.slice(0, extraCount)];
  const defectingIds = new Set(defectingList.map((d) => d.id));

  for (const pol of defectingList) {
    pol.partyId = newPartyId;
    pol.status = 'active';
    pol.loyalty = 86;
    pol.relationshipWithPlayer = -55;
    if (pol.id === rebelChief.id) {
      pol.position = 'Party President';
    }
  }

  // Transfer tickets held by defecting candidates directly to the breakaway faction!
  for (const et of ['vidhan_sabha', 'lok_sabha', 'bmc'] as ElectionType[]) {
    for (const c of next.constituencies[et]) {
      const parentShare = c.partyStrengths[oldParty.id] || 20;
      const rebelBoost = defectingList.some((d) => d.district === c.district) ? 1.15 : 0.72;
      const stolenStrength = Math.round(parentShare * 0.34 * rebelBoost);
      c.partyStrengths[newPartyId] = Math.max(10, stolenStrength);
      c.partyStrengths[oldParty.id] = Math.max(8, parentShare - Math.round(stolenStrength * 0.78));

      const assignedPlayerPolId = next.tickets[et][c.id];
      if (assignedPlayerPolId && defectingIds.has(assignedPlayerPolId)) {
        delete next.tickets[et][c.id];
        if (next.allPartyTickets[et][c.id]) {
          delete next.allPartyTickets[et][c.id][oldParty.id];
          next.allPartyTickets[et][c.id][newPartyId] = assignedPlayerPolId;
        }
      }
    }
  }

  // Seed tickets for remaining seats for the newly formed breakaway party
  seedAiTicketsForAllElections(next);

  // If player runs State Government, trigger floor-test/stability shock
  if (next.stateGovernment.formed && next.stateGovernment.rulingCoalitionPartyIds.includes(oldParty.id)) {
    next.stateGovernment.stability = Math.max(18, next.stateGovernment.stability - 26);
    next.stateGovernment.publicSatisfaction = Math.max(18, next.stateGovernment.publicSatisfaction - 12);
  }

  const splitRecord: PartySplitRecord = {
    id: `psplit_${Date.now()}`,
    day: next.day,
    originalPartyId: oldParty.id,
    newPartyId,
    newPartyName,
    newPartyShortName: newShortName,
    rebelLeaderName: rebelChief.fullName,
    defectedCount: defectingList.length,
    summary:
      customTriggerReason ||
      `${rebelChief.fullName} led ${defectingList.length} unhappy leaders & district cadres out of ${oldParty.shortName} to form ${newPartyName}!`,
  };
  next.partySplits.unshift(splitRecord);

  next.protest = {
    active: true,
    location: 'party_hq',
    title: `HISTORIC SPLIT: ${newPartyName} Formed After ${defectingList.length} Leaders Rebel!`,
    reason: splitRecord.summary,
    crowdCount: 16,
    policeCalled: false,
    currentOrder: 'none',
    startedDay: next.day,
  };

  next.news.unshift({
    id: `news_split_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `MEGA POLITICAL EARTHQUAKE: ${oldParty.shortName} SPLITS! ${rebelChief.fullName} Launches ${newPartyName}`,
    summary: `${defectingList.length} dissatisfied senior leaders & candidates broke away from ${oldParty.name}, taking organizational booths and assembly strength. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: rebelChief.fullName,
    handle: `@${rebelChief.fullName.replace(/\s+/g, '')}`,
    authorType: 'defector',
    partyId: newPartyId,
    content: `After senior leaders were repeatedly ignored inside ${oldParty.shortName}, ${defectingList.length} of us are launching ${newPartyName} (${newShortName}) to carry forward true Maharashtra grassroots pride!`,
    hashtags: ['#PartySplit', `#${newShortName}`, '#MaharashtraPolitics'],
    sentiment: 'critical',
  });

  pushSocialPost(next, {
    authorName: 'Maharashtra Political Desk',
    handle: '@MahaPolWatch',
    authorType: 'journalist',
    content: `DEJA VU IN MUMBAI: Just like famous Maharashtra party splits, ${oldParty.shortName} suffers a vertical rebellion led by ${rebelChief.fullName}. New faction ${newShortName} enters Vidhan Sabha & BMC race!`,
    hashtags: ['#BreakingNews', '#MumbaiPolitics', '#VidhanSabha'],
    sentiment: 'neutral',
  });

  return splitRecord;
}

export function checkAndTriggerPartySplit(next: GameState): PartySplitRecord | null {
  const unhappy = getUnhappySeniorLeaders(next);
  if (unhappy.length >= 3) {
    return executePartySplit(next);
  }
  return null;
}

// ==================================================
// SUMMONED LEADER CAR VISIT & PERSONAL CONVERSATION
// ==================================================

export function resolveLeaderConversation(
  state: GameState,
  politicianId: string,
  choiceId: 'grant_support' | 'assure_post' | 'tea_consultation' | 'reprimand'
): { nextState: GameState; summary: string; splitRecord: PartySplitRecord | null } {
  const next = structuredClone(state);
  const pol = next.politicians[politicianId];
  const party = next.parties[next.playerPartyId];
  if (!pol || !party) {
    return { nextState: state, summary: 'Leader record unavailable.', splitRecord: null };
  }

  let summary = '';
  let splitRecord: PartySplitRecord | null = null;

  if (choiceId === 'grant_support') {
    if (party.treasuryCr < 2.5) {
      return {
        nextState: state,
        summary: 'Insufficient party treasury (needs ₹2.5 Cr) for district development & booth package.',
        splitRecord: null,
      };
    }
    party.treasuryCr = Number((party.treasuryCr - 2.5).toFixed(1));
    pol.loyalty = Math.min(100, pol.loyalty + 24);
    pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 25);
    party.publicTrust = Math.min(99, Number((party.publicTrust + 1.0).toFixed(1)));
    for (const c of next.constituencies.vidhan_sabha) {
      if (c.district === pol.district) {
        c.campaignBoostByParty[party.id] = (c.campaignBoostByParty[party.id] || 0) + 2.2;
      }
    }
    summary = `Approved ₹2.5 Cr booth & campaign package for ${pol.fullName} in ${pol.district}. Loyalty surged (+24)!`;
  } else if (choiceId === 'assure_post') {
    pol.loyalty = Math.min(100, pol.loyalty + 14);
    pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 16);
    if (pol.position === 'Party Worker' || pol.position === 'Corporator') {
      pol.position = 'General Secretary';
    }
    summary = `Assured ${pol.fullName} an elevated role and priority ticket review in ${pol.district} (+14 Loyalty).`;
  } else if (choiceId === 'tea_consultation') {
    pol.loyalty = Math.min(100, pol.loyalty + 9);
    pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + 12);
    party.publicTrust = Math.min(99, Number((party.publicTrust + 0.5).toFixed(1)));
    summary = `Held warm chai & strategy dialogue with ${pol.fullName}. Personal rapport improved (+12 Relationship).`;
  } else {
    pol.loyalty = Math.max(8, pol.loyalty - 26);
    pol.relationshipWithPlayer = Math.max(-100, pol.relationshipWithPlayer - 28);
    // Also spreads frustration to 2 district allies to model faction unrest!
    let angeredAllies = 0;
    for (const p of Object.values(next.politicians)) {
      if (
        p.partyId === next.playerPartyId &&
        p.id !== 'pol_player_president' &&
        p.id !== pol.id &&
        p.status === 'active' &&
        angeredAllies < 2 &&
        p.loyalty < 78
      ) {
        p.loyalty = Math.max(12, p.loyalty - 22);
        p.relationshipWithPlayer = Math.max(-100, p.relationshipWithPlayer - 24);
        angeredAllies++;
      }
    }
    summary = `Sternly reprimanded ${pol.fullName}. Discontent spiked across senior leaders (-26 Loyalty)!`;
    splitRecord = checkAndTriggerPartySplit(next);
  }

  // Clear any unread grievance message from this leader if we appeased them
  if (choiceId !== 'reprimand' && Array.isArray(next.candidateMessages)) {
    for (const msg of next.candidateMessages) {
      if (msg.politicianId === politicianId && msg.status === 'unread') {
        msg.status = 'resolved_stayed';
        msg.resolutionSummary = `Resolved face-to-face after ${pol.fullName} visited you in person.`;
      }
    }
  }

  next.visitingLeader = null;
  if (splitRecord) {
    summary = `PARTY SPLIT TRIGGERED! ${splitRecord.summary}`;
  }

  return { nextState: next, summary, splitRecord };
}

export const ALL_MAHARASHTRA_REGIONS: MaharashtraRegion[] = [
  'Mumbai',
  'Konkan',
  'Western Maharashtra',
  'Marathwada',
  'Vidarbha',
  'North Maharashtra',
];
