import {
  createUniquePoliticianName,
  generateBMCWards,
  generateLokSabhaConstituencies,
  generateMunicipalCorpWards,
  generateMunicipalCouncilWards,
  generateProceduralPoliticiansForRoster,
  generateVidhanSabhaConstituencies,
  INITIAL_PARTIES,
  INITIAL_POLITICIANS,
  MAHARASHTRA_MINISTRIES,
  seededRandom,
  slugifyId,
} from '../data/maharashtraData';
import {
  createDefaultDissatisfiedMeeting,
  createDefaultOppositionMode,
  createInitialCorruptionCases,
  seedDissatisfiedMembers,
} from './politicalCrisis';
import {
  computeRecommendedPerimeter,
  createDefaultSecurityTelemetry,
} from './securitySimulation';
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
  ElectionScheduleState,
  ElectionType,
  GameState,
  HouseWinnerRecord,
  IdeologyType,
  InfrastructureProject,
  InfrastructureProjectId,
  InternalPositionVoteResult,
  InternalVoteNomineeResult,
  InternalVotePositionId,
  LiveElectionState,
  LoanPackageId,
  MaharashtraRegion,
  NewsItem,
  Party,
  PartyEvent,
  PartyLoan,
  PartyPosition,
  PartySplitRecord,
  PartySymbolId,
  PoachedWinnerRecord,
  Politician,
  ProtestLocationId,
  SocialAuthorType,
  SocialPost,
  TicketDecisionResult,
} from '../types/game';

export function createDefaultInfrastructureProjects(): InfrastructureProject[] {
  return [
    {
      id: 'metro_corridor',
      name: 'Mumbai Metro Aqua & Green Extension',
      category: 'Transit & Rail',
      districtFocus: 'Mumbai Suburban',
      regionFocus: 'Mumbai',
      stateCostCr: 3400,
      partyCoFundCr: 8,
      civicIssueBoost: 'Public Transport',
      issueBoostAmount: 18,
      regionalSwingBoost: 5.5,
      trustBoost: 3.5,
      status: 'planned',
      progressPct: 0,
      description: 'Elevated viaduct & live driverless metro corridor linking South Mumbai to suburban hubs.',
    },
    {
      id: 'coastal_road',
      name: 'Mumbai Coastal Road & Worli Flyover',
      category: 'Expressways & Bridges',
      districtFocus: 'Mumbai City',
      regionFocus: 'Mumbai',
      stateCostCr: 2900,
      partyCoFundCr: 7,
      civicIssueBoost: 'Roads',
      issueBoostAmount: 20,
      regionalSwingBoost: 5.0,
      trustBoost: 3.0,
      status: 'planned',
      progressPct: 0,
      description: 'Signal-free coastal expressway viaduct relieving Marine Drive & South-Central traffic.',
    },
    {
      id: 'sea_link',
      name: 'Atal Setu Harbour Cable-Stayed Sea Link',
      category: 'Expressways & Bridges',
      districtFocus: 'Raigad',
      regionFocus: 'Konkan',
      stateCostCr: 4200,
      partyCoFundCr: 10,
      civicIssueBoost: 'Roads',
      issueBoostAmount: 16,
      regionalSwingBoost: 5.5,
      trustBoost: 3.5,
      status: 'planned',
      progressPct: 0,
      description: 'Twin-pylon cable-stayed sea bridge extending over the Arabian Sea toward Navi Mumbai & Konkan.',
    },
    {
      id: 'civic_hospital',
      name: 'Maharashtra Super-Specialty Civic Hospital',
      category: 'Healthcare & Civic',
      districtFocus: 'Mumbai City',
      regionFocus: 'Mumbai',
      stateCostCr: 2100,
      partyCoFundCr: 6,
      civicIssueBoost: 'Healthcare',
      issueBoostAmount: 22,
      regionalSwingBoost: 4.5,
      trustBoost: 4.0,
      status: 'planned',
      progressPct: 0,
      description: 'Multi-specialty public trauma & medical college campus with helipad and cashless citizen care.',
    },
    {
      id: 'water_solar_grid',
      name: '24x7 Water Supply Grid & Solar Park',
      category: 'Water & Clean Energy',
      districtFocus: 'Chhatrapati Sambhajinagar',
      regionFocus: 'Marathwada',
      stateCostCr: 2500,
      partyCoFundCr: 7,
      civicIssueBoost: 'Water Supply',
      issueBoostAmount: 20,
      regionalSwingBoost: 6.0,
      trustBoost: 3.5,
      status: 'planned',
      progressPct: 0,
      description: 'Clean water storage reservoirs, drought-resilient pipeline network & solar energy generation.',
    },
    {
      id: 'it_industrial_hub',
      name: 'Maharashtra IT & Industrial Innovation Hub',
      category: 'Industry & Jobs',
      districtFocus: 'Pune',
      regionFocus: 'Western Maharashtra',
      stateCostCr: 3600,
      partyCoFundCr: 9,
      civicIssueBoost: 'Employment',
      issueBoostAmount: 22,
      regionalSwingBoost: 5.5,
      trustBoost: 3.5,
      status: 'planned',
      progressPct: 0,
      description: 'Twin-tower tech & manufacturing corridor generating youth jobs and +₹12 Cr tax/treasury returns.',
    },
  ];
}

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
  startAsChiefMinister?: boolean;
}

export function createDefaultElectionSchedule(electionType: ElectionType, startDay = 1): ElectionScheduleState {
  const limitCr =
    electionType === 'lok_sabha'
      ? 42
      : electionType === 'vidhan_sabha'
      ? 28
      : electionType === 'bmc'
      ? 16
      : electionType === 'municipal_corp'
      ? 12
      : 6;
  return {
    electionType,
    stage: 'mcc_campaign',
    nominationDeadlineDay: startDay + 4,
    scrutinyDay: startDay + 6,
    withdrawalDeadlineDay: startDay + 8,
    pollingDay: startDay + 22,
    countingDay: startDay + 24,
    mccActive: true,
    mccViolationsCount: 0,
    campaignExpenditureCr: 0,
    expenditureLimitCr: limitCr,
    nominationsFiled: 0,
    nominationsScrutinized: false,
    withdrawnCount: 0,
  };
}

export function advanceElectionScheduleStage(state: GameState): { nextState: GameState; summary: string } {
  const next = structuredClone(state);
  const sch = next.electionSchedule || createDefaultElectionSchedule(next.activeElectionType, next.day);
  const order: ElectionScheduleState['stage'][] = [
    'notification',
    'nominations',
    'scrutiny',
    'withdrawals',
    'mcc_campaign',
    'polling_day',
  ];
  const curIdx = order.indexOf(sch.stage);
  const nextStage = order[Math.min(order.length - 1, curIdx + 1)];
  sch.stage = nextStage;
  if (nextStage === 'nominations') {
    sch.nominationsFiled = Math.max(
      Object.keys(next.tickets[next.activeElectionType] || {}).length,
      Math.round(next.constituencies[next.activeElectionType].length * 0.85)
    );
  }
  if (nextStage === 'scrutiny') sch.nominationsScrutinized = true;
  if (nextStage === 'withdrawals') {
    sch.withdrawnCount = Math.max(4, Math.round(next.constituencies[next.activeElectionType].length * 0.06));
  }
  if (nextStage === 'mcc_campaign') sch.mccActive = true;
  next.electionSchedule = sch;
  return {
    nextState: next,
    summary: `Election Commission Stage updated: ${nextStage.replace('_', ' ').toUpperCase()}.`,
  };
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
  const mcWards = generateMunicipalCorpWards(partyIds, 120);
  const npWards = generateMunicipalCouncilWards(partyIds, 45);

  // Give custom party realistic base strength if custom
  if (config.mode === 'custom') {
    for (const list of [vsSeats, lsSeats, bmcWards, mcWards, npWards]) {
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
    satisfaction: 95,
    trust: 95,
    ambition: 90,
    corruptionRisk: 5,
    defectionProbability: 0,
    houseRole: 'MLA',
  };

  // Pre-seed AI party tickets for all constituencies so simulation is always ready
  const allPartyTickets = {
    vidhan_sabha: {} as Record<string, Record<string, string>>,
    lok_sabha: {} as Record<string, Record<string, string>>,
    bmc: {} as Record<string, Record<string, string>>,
    municipal_corp: {} as Record<string, Record<string, string>>,
    municipal_council: {} as Record<string, Record<string, string>>,
  };

  const initialElecType: ElectionType = config.initialElectionType || 'vidhan_sabha';

  const state: GameState = {
    started: true,
    cycleYear: 2026,
    day: 1,
    activeElectionType: initialElecType,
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
      municipal_corp: mcWards,
      municipal_council: npWards,
    },
    tickets: {
      vidhan_sabha: {},
      lok_sabha: {},
      bmc: {},
      municipal_corp: {},
      municipal_council: {},
    },
    allPartyTickets,
    supportedIndependents: {},
    alliances: [],
    activeNegotiation: null,
    campaignLogs: [],
    liveElection: null,
    electionSchedule: createDefaultElectionSchedule(initialElecType, 1),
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
    security: createDefaultSecurityTelemetry(),
    corruptionCases: [],
    dissatisfiedMeeting: createDefaultDissatisfiedMeeting(),
    oppositionMode: createDefaultOppositionMode(),
    graphicsQuality: 'medium',
    nextElectionSwingPenalty: 0,
    publicOrderHistory: [],
    candidateMessages: [],
    socialFeed: [],
    criminalCase: null,
    criminalHistory: [],
    partySplits: [],
    visitingLeader: null,
    infrastructureProjects: createDefaultInfrastructureProjects(),
    poachedWinners: [],
    houseWinners: {},
    loans: [],
    internalVoteHistory: [],
    worldZone: 'mumbai_city',
  };

  // Auto-seed initial AI party candidates & some default player tickets in home district
  seedAiTicketsForAllElections(state);
  state.corruptionCases = createInitialCorruptionCases(state);

  // Optional Chief Minister Crisis Preset: Player starts directly as sworn Chief Minister with 154-seat coalition, cabinet, corruption files, and 22 dissatisfied MLAs
  if (config.startAsChiefMinister) {
    const allyParty = Object.values(state.parties).find(
      (p) => p.id !== playerPartyId && !p.isIndependentGroup
    );
    const rulingIds = allyParty ? [playerPartyId, allyParty.id] : [playerPartyId];
    const allySeats = allyParty ? 42 : 0;
    const playerSeats = allyParty ? 114 : 154;
    const seatResults: Record<string, number> = {
      [playerPartyId]: playerSeats,
    };
    if (allyParty) seatResults[allyParty.id] = allySeats;
    let remaining = 288 - playerSeats - allySeats;
    for (const p of Object.values(state.parties)) {
      if (p.id === playerPartyId || p.id === allyParty?.id) continue;
      const take = Math.min(remaining, Math.max(0, Math.round(p.baseVoteShare * 1.4)));
      seatResults[p.id] = take;
      remaining -= take;
    }
    if (remaining > 0) seatResults['ind'] = (seatResults['ind'] || 0) + remaining;

    state.phase = 'governance';
    state.electionHistory.unshift({
      id: 'hist_cm_init',
      cycleNumber: 1,
      year: 2026,
      electionType: 'vidhan_sabha',
      totalSeats: 288,
      seatResults,
      voteSharePct: { [playerPartyId]: 36.2 },
      winnerPartyId: playerPartyId,
      chiefMinisterName: presidentName,
      summary: `${partiesMap[playerPartyId].shortName} led coalition formed Government (${playerSeats + allySeats}/288).`,
    });
    state.stateGovernment.formed = true;
    state.stateGovernment.rulingCoalitionPartyIds = rulingIds;
    state.stateGovernment.chiefMinisterId = playerPolId;
    state.stateGovernment.floorTestPassed = true;
    state.stateGovernment.floorTestVotesFor = playerSeats + allySeats;
    state.stateGovernment.floorTestVotesAgainst = 288 - (playerSeats + allySeats);
    state.stateGovernment.stability = 68;
    const partyPool = Object.values(state.politicians).filter(
      (p) => rulingIds.includes(p.partyId) && p.id !== playerPolId
    );
    state.stateGovernment.ministries.forEach((m, idx) => {
      if (partyPool[idx]) m.ministerId = partyPool[idx].id;
    });
    const seeded = seedDissatisfiedMembers(state, 22);
    state.politicians = seeded.politicians;
    state.dissatisfiedMeeting = seeded.dissatisfiedMeeting;

    // Populate sitting 288 Vidhan Sabha MLA winners for CM preset so "View All MLA/MP Winners" works immediately
    const vsWinners: HouseWinnerRecord[] = [];
    const partySeatQuota = { ...seatResults };
    const partyOrder = Object.entries(partySeatQuota)
      .filter(([, cnt]) => cnt > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([pid]) => pid);
    const usedPolForWin = new Set<string>();
    const partyPools: Record<string, Politician[]> = {};
    for (const pid of Object.keys(state.parties)) {
      partyPools[pid] = Object.values(state.politicians).filter((p) => p.partyId === pid && p.status === 'active');
    }
    let seatAssignCursor = 0;
    for (const c of state.constituencies.vidhan_sabha) {
      let chosenPid = partyOrder.find((pid) => (partySeatQuota[pid] || 0) > 0) || playerPartyId;
      // Distribute proportionally rather than all of one party first
      for (let step = 0; step < partyOrder.length; step++) {
        const candidatePid = partyOrder[(seatAssignCursor + step) % partyOrder.length];
        if ((partySeatQuota[candidatePid] || 0) > 0) {
          chosenPid = candidatePid;
          break;
        }
      }
      seatAssignCursor++;
      partySeatQuota[chosenPid] = Math.max(0, (partySeatQuota[chosenPid] || 1) - 1);

      const ticketPolId =
        chosenPid === playerPartyId
          ? state.tickets.vidhan_sabha[c.id]
          : state.allPartyTickets.vidhan_sabha[c.id]?.[chosenPid];
      const pool = partyPools[chosenPid] || [];
      const winnerPol =
        (ticketPolId && !usedPolForWin.has(ticketPolId) ? state.politicians[ticketPolId] : undefined) ||
        pool.find((p) => !usedPolForWin.has(p.id) && p.district === c.district) ||
        pool.find((p) => !usedPolForWin.has(p.id)) ||
        pool[0];
      if (winnerPol) {
        usedPolForWin.add(winnerPol.id);
        winnerPol.houseRole = 'MLA';
        vsWinners.push({
          constituencyId: c.id,
          constituencyName: c.name,
          district: c.district,
          region: c.region,
          electionType: 'vidhan_sabha',
          houseRole: 'MLA',
          politicianId: winnerPol.id,
          politicianName: winnerPol.fullName,
          originalPartyId: chosenPid,
          currentPartyId: chosenPid,
          votes: 92400 + ((c.number * 417) % 34000),
          votePct: Number((43.5 + ((c.number * 7) % 12)).toFixed(1)),
          margin: 8200 + ((c.number * 613) % 19000),
          electedDay: 1,
          electedYear: state.cycleYear,
        });
      }
    }
    state.houseWinners = { vidhan_sabha: vsWinners };
  }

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
  const types: ElectionType[] = ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'];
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

  // Recruit from another party if needed (strictly respect Alliance Anti-Poaching Pact!)
  let recruitedBoost = false;
  if (candidate.partyId !== next.playerPartyId && candidate.partyId !== 'ind') {
    const antiPoach = isPartyAlliedAntiPoaching(next, candidate.partyId);
    if (antiPoach.blocked) {
      return {
        nextState: state,
        result: {
          constituencyId,
          assignedPoliticianId: politicianId,
          reactionType: 'dissatisfaction',
          message: `Alliance Anti-Poaching Rule: Cannot poach ${candidate.fullName} from active coalition partner ${next.parties[candidate.partyId]?.shortName}. Break the alliance first if you intend to recruit their leaders.`,
        },
      };
    }
    const oldPartyId = candidate.partyId;
    candidate.partyId = next.playerPartyId;
    candidate.loyalty = Math.max(45, candidate.loyalty - 12);
    syncWinnerPartyChange(
      next,
      candidate.id,
      next.playerPartyId,
      `Switched from ${next.parties[oldPartyId]?.shortName || oldPartyId} to accept ${constituency.name} ticket`
    );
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
    displaced.deniedTicketAtDay = next.day;
    displaced.deniedTicketConstituency = constituency.name;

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
        `You dropped my name from ${constituency.name} for ${candidate.fullName}. Give me a major party post or urgent resolution, or I am joining a rival Maharashtra party.`,
        `Dropped from ${constituency.name} ticket`
      );
    } else {
      reactionType = 'dissatisfaction';
      message = `${candidate.fullName} replaces ${displaced.fullName} in ${constituency.name}. ${displaced.fullName} expressed displeasure.`;
      queueCandidateGrievance(
        next,
        displaced,
        `Unhappy Over ${constituency.name} Ticket Decision`,
        `I worked hard in ${constituency.name}, yet you have not given me the election ticket and chose ${candidate.fullName}. How will you accommodate my leadership (like Spokesperson or General Secretary)?`,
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
      sidelined.deniedTicketAtDay = next.day;
      sidelined.deniedTicketConstituency = constituency.name;
      queueCandidateGrievance(
        next,
        sidelined,
        `Passed Over for ${constituency.name} Nomination`,
        `Our ${sidelined.district} cadres expected my nomination for ${constituency.name} instead of ${candidate.fullName}. You have not given me the ticket — please give me a big party responsibility or fair solution.`,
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
      crowdCount: 24,
      personality: 'angry',
      aggressionLevel: 54,
      armedLathiCount: 4,
      policeCalled: true,
      policeOfficersDeployed: 10,
      policeExitingVehicle: true,
      responseLevel: 'low',
      currentOrder: 'cordon',
      startedDay: next.day,
      durationSec: 0,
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
    commonStrategy: 'Joint statewide rallies, unified booth management, strict anti-poaching pact, and common minimum agenda.',
    postElectionTerms: `Binding Coalition Dharma: ${
      negotiation.offeredDeputyCm ? `${targetParty.shortName} receives Deputy CM post` : 'Cabinet berths as agreed'
    }; zero poaching of partner leaders/MLAs/MPs permitted.`,
    stability: 84,
    active: true,
    cohesion: 84,
    breachesCount: 0,
    antiPoachingPact: true,
    seatDisciplineStrict: !negotiation.allowFriendlyContests,
    jointManifestoLocked: true,
    promisedPostHonored: true,
    lastRuleEvent: `Binding pact signed with strict Anti-Poaching & Seat-Sharing rules (${targetSeats.length} partner seats).`,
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
    headline: `Binding Alliance Signed: ${agreement.name}`,
    summary: `${playerParty.shortName} (${playerSeats.length} seats) and ${targetParty.shortName} (${targetSeats.length} seats) seal pre-election seat-sharing & anti-poaching pact. (Fictional)`,
    isFictionalDisclaimer: true,
  });

  return next;
}

export function isPartyAlliedAntiPoaching(
  state: GameState,
  targetPartyId: string
): { blocked: boolean; alliance?: AllianceAgreement } {
  if (!targetPartyId || targetPartyId === state.playerPartyId || targetPartyId === 'ind') {
    return { blocked: false };
  }
  const ally = (state.alliances || []).find(
    (a) =>
      a.active &&
      a.antiPoachingPact !== false &&
      a.partnerPartyIds.includes(state.playerPartyId) &&
      a.partnerPartyIds.includes(targetPartyId)
  );
  return ally ? { blocked: true, alliance: ally } : { blocked: false };
}

export function getAllianceTransferFactor(ally: AllianceAgreement): number {
  const cohesion = ally.cohesion ?? ally.stability ?? 80;
  if (cohesion >= 75) return 0.84;
  if (cohesion >= 50) return 0.72;
  if (cohesion >= 30) return 0.46;
  return 0.24;
}

export function holdJointAllianceSummit(
  state: GameState,
  allianceId: string
): { nextState: GameState; summary: string; error?: string } {
  const next = structuredClone(state);
  const ally = next.alliances.find((a) => a.id === allianceId && a.active);
  const playerParty = next.parties[next.playerPartyId];
  if (!ally || !playerParty) {
    return { nextState: state, summary: '', error: 'Active alliance agreement not found.' };
  }
  const costCr = 2.0;
  if (playerParty.treasuryCr < costCr) {
    return { nextState: state, summary: '', error: `Requires ₹${costCr} Cr to host Joint Coalition Coordination Summit.` };
  }

  playerParty.treasuryCr = Number((playerParty.treasuryCr - costCr).toFixed(1));
  ally.cohesion = Math.min(100, (ally.cohesion ?? ally.stability ?? 75) + 16);
  ally.stability = Math.min(100, ally.stability + 12);
  ally.lastRuleEvent = `Joint Coordination Summit held on Day ${next.day} (+16% Cohesion, stronger vote transfer).`;
  playerParty.publicTrust = Math.min(99, Number((playerParty.publicTrust + 0.9).toFixed(1)));
  if (next.stateGovernment.formed) {
    next.stateGovernment.stability = Math.min(100, next.stateGovernment.stability + 6);
  }

  next.news.unshift({
    id: `news_summit_${Date.now()}`,
    day: next.day,
    category: 'ALLIANCE',
    headline: `Coalition Unity Summit Strengthens ${ally.name}`,
    summary: `Partners reaffirm joint manifesto, booth-level vote transfer, and anti-poaching discipline (${ally.cohesion}% cohesion). (Fictional)`,
    isFictionalDisclaimer: true,
  });

  return {
    nextState: next,
    summary: `Joint Summit held with ${ally.name}! Cohesion rose to ${ally.cohesion}% (Transfer Synergy ${Math.round(
      getAllianceTransferFactor(ally) * 100
    )}%).`,
  };
}

export function dissolveAlliance(state: GameState, allianceId: string): GameState {
  const next = structuredClone(state);
  const target = next.alliances.find((a) => a.id === allianceId);
  if (target && target.active) {
    target.active = false;
    target.cohesion = 0;
    target.stability = 0;
    target.lastRuleEvent = `Alliance broken on Day ${next.day} — betrayal penalty triggered.`;

    const playerParty = next.parties[next.playerPartyId];
    if (playerParty) {
      playerParty.publicTrust = Math.max(8, Number((playerParty.publicTrust - 4.5).toFixed(1)));
    }
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 2.0).toFixed(1));

    const droppedPartners = target.partnerPartyIds.filter((pid) => pid !== next.playerPartyId);
    let lostGovMajority = false;

    if (next.stateGovernment.formed && droppedPartners.some((pid) => next.stateGovernment.rulingCoalitionPartyIds.includes(pid) || next.stateGovernment.outsideSupportPartyIds.includes(pid))) {
      next.stateGovernment.rulingCoalitionPartyIds = next.stateGovernment.rulingCoalitionPartyIds.filter(
        (pid) => !droppedPartners.includes(pid)
      );
      next.stateGovernment.outsideSupportPartyIds = next.stateGovernment.outsideSupportPartyIds.filter(
        (pid) => !droppedPartners.includes(pid)
      );
      next.stateGovernment.deputyCmIds = next.stateGovernment.deputyCmIds.filter(
        (id) => !droppedPartners.includes(next.politicians[id]?.partyId || '')
      );
      const tally = getLatestElectionSeatTally(next, 'vidhan_sabha');
      const totalSeats = next.constituencies.vidhan_sabha.length;
      const majorityMark = getMajorityMark(totalSeats);
      const coalitionSet = new Set([
        ...next.stateGovernment.rulingCoalitionPartyIds,
        ...next.stateGovernment.outsideSupportPartyIds,
      ]);
      let newFor = 0;
      coalitionSet.forEach((pid) => {
        newFor += tally[pid] || 0;
      });
      next.stateGovernment.floorTestVotesFor = newFor;
      next.stateGovernment.floorTestVotesAgainst = Math.max(0, totalSeats - newFor);
      next.stateGovernment.stability = Math.max(12, next.stateGovernment.stability - 28);
      if (newFor < majorityMark) {
        next.stateGovernment.noConfidenceActive = true;
        next.stateGovernment.noConfidenceReason = `Coalition partner withdrew MLAs after ${target.name} collapsed (${newFor}/${majorityMark} needed)!`;
        lostGovMajority = true;
      }
    }

    if (next.municipalGovernment.formed && droppedPartners.some((pid) => next.municipalGovernment.rulingPartyIds.includes(pid))) {
      next.municipalGovernment.rulingPartyIds = next.municipalGovernment.rulingPartyIds.filter(
        (pid) => !droppedPartners.includes(pid)
      );
    }

    next.news.unshift({
      id: `news_break_${Date.now()}`,
      day: next.day,
      category: 'ALLIANCE',
      headline: `Alliance Collapse: ${target.name} Splits (-4.5% Trust${lostGovMajority ? ', Govt in Minority!' : ''})`,
      summary: `Breaking the coalition pact triggered betrayal backlash (-4.5% Trust, -2.0 swing)${
        lostGovMajority ? ' and stripped majority support in Vidhan Bhavan!' : ' as partners walk away.'
      } (Fictional)`,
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
  processLoanDailyInstallments(next);

  // Track official Election Commission campaign expenditure & MCC rules
  if (!next.electionSchedule) {
    next.electionSchedule = createDefaultElectionSchedule(electionType, next.day);
  }
  next.electionSchedule.campaignExpenditureCr = Number(
    (next.electionSchedule.campaignExpenditureCr + cfg.costCr).toFixed(1)
  );
  if (next.electionSchedule.campaignExpenditureCr > next.electionSchedule.expenditureLimitCr) {
    next.electionSchedule.mccViolationsCount += 1;
    party.publicTrust = Math.max(10, Number((party.publicTrust - 1.5).toFixed(1)));
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 0.8).toFixed(1));
  }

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

    // Alliance transfer bonus scaled dynamically by Coalition Cohesion & Friendly Contest Rules
    let allianceTransfer = 0;
    for (const ally of activeAlliances) {
      if (
        !ally.friendlyContestSeats.includes(c.id) &&
        ally.partnerPartyIds.includes(pid) &&
        ally.seatAllocation[pid]?.includes(c.id)
      ) {
        const factor = getAllianceTransferFactor(ally);
        for (const partnerId of ally.partnerPartyIds) {
          if (partnerId !== pid) {
            allianceTransfer += (c.partyStrengths[partnerId] || 0) * factor;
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

  let totalBallotsPool = 0;

  for (const c of seats) {
    const scores = computeConstituencyEffectiveScores(next, c, electionType);
    const totalScore = Object.values(scores).reduce((s, v) => s + v, 0) || 1;
    const turnoutPct = Math.min(78, Math.max(44, c.baseTurnoutPct + (Math.random() * 6 - 3)));
    const totalValidBallots = Math.round((c.totalVoters * turnoutPct) / 100);
    totalBallotsPool += totalValidBallots;

    // Realistic NOTA allocation (0.8% - 2.4%) subtracted cleanly from valid ballots pool
    const notaShare = 0.008 + Math.random() * 0.014;
    const totalNotaVotes = Math.max(120, Math.round(totalValidBallots * notaShare));
    const candidatePoolBallots = Math.max(500, totalValidBallots - totalNotaVotes);

    const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const candidates: CandidateCountingRecord[] = [];
    let allocatedBallots = 0;

    entries.forEach(([pid, score], idx) => {
      // Competitive election variability (+/-14% ground wave) — victory is never guaranteed!
      const waveNoise = 0.86 + Math.random() * 0.28;
      const rawShare = (score * waveNoise) / totalScore;
      let targetVotes =
        idx === entries.length - 1
          ? Math.max(100, candidatePoolBallots - allocatedBallots)
          : Math.round(candidatePoolBallots * rawShare);
      if (idx < entries.length - 1 && allocatedBallots + targetVotes >= candidatePoolBallots) {
        targetVotes = Math.max(50, candidatePoolBallots - allocatedBallots - (entries.length - idx));
      }
      allocatedBallots += targetVotes;

      const roundVotes: number[] = [];
      let assigned = 0;
      const lateSurgeFactor = idx % 2 === 0 ? 0.85 : 1.15;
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

    // Append NOTA candidate across 20 rounds
    const notaRoundVotes: number[] = [];
    let notaAssigned = 0;
    const perRoundNota = Math.floor(totalNotaVotes / 20);
    for (let r = 0; r < 20; r++) {
      const val = r === 19 ? Math.max(0, totalNotaVotes - notaAssigned) : perRoundNota;
      notaRoundVotes.push(val);
      notaAssigned += val;
    }
    candidates.push({
      candidateId: `nota_${c.id}`,
      candidateName: 'NOTA (None of the Above)',
      partyId: 'nota',
      isNota: true,
      roundVotes: notaRoundVotes,
      cumulativeVotes: 0,
      votePct: 0,
      status: 'TRAILING',
    });

    constituenciesMap[c.id] = {
      constituencyId: c.id,
      name: c.name,
      district: c.district,
      region: c.region,
      reservedCategory: c.reservedCategory,
      totalValidBallots,
      notaVotes: 0,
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
  if (next.electionSchedule) {
    next.electionSchedule.stage = 'counting';
  }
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
    notaTotalVotes: 0,
    totalBallotsPool,
    lastLeadChangeHeadline: `EVM Counting begins across ${totalSeats} seats. Majority mark: ${majorityMark}.`,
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

        const leader = cState.candidates.find((cand) => !cand.isNota) || cState.candidates[0];
        const runner = cState.candidates.filter((cand) => !cand.isNota)[1];
        const notaCand = cState.candidates.find((cand) => cand.isNota);
        cState.notaVotes = notaCand?.cumulativeVotes || 0;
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
  let notaSum = 0;

  let leadFlipNote = '';
  for (const cState of Object.values(live.constituencies)) {
    notaSum += cState.notaVotes || 0;
    for (const cand of cState.candidates) {
      if (cand.isNota) continue;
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
  live.notaTotalVotes = notaSum;

  if (leadFlipNote) {
    live.lastLeadChangeHeadline = leadFlipNote;
  }

  if (live.globalRound >= 20) {
    live.completed = true;
    live.isRunning = false;
    if (next.electionSchedule) next.electionSchedule.stage = 'results_declared';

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

    // Persist FULL Elected MLA / MP / Corporator Winners Directory until the next election of THIS house!
    const houseRole: 'MLA' | 'MP' | 'Corporator' =
      live.electionType === 'lok_sabha' ? 'MP' : live.electionType === 'vidhan_sabha' ? 'MLA' : 'Corporator';
    const winnerRecords: HouseWinnerRecord[] = [];
    for (const cState of Object.values(live.constituencies)) {
      const winnerCand = cState.candidates[0];
      const winPid = cState.declaredWinnerPartyId;
      if (!winnerCand || !winPid) continue;
      const pol = next.politicians[winnerCand.candidateId];
      if (pol) {
        pol.houseRole = houseRole;
        pol.previousWins = (pol.previousWins || 0) + 1;
      }
      winnerRecords.push({
        constituencyId: cState.constituencyId,
        constituencyName: cState.name,
        district: cState.district,
        region: cState.region,
        electionType: live.electionType,
        houseRole,
        politicianId: winnerCand.candidateId,
        politicianName: pol?.fullName || winnerCand.candidateName,
        originalPartyId: winPid,
        currentPartyId: winPid,
        votes: winnerCand.cumulativeVotes,
        votePct: winnerCand.votePct,
        margin: cState.margin,
        electedDay: next.day,
        electedYear: next.cycleYear,
      });
    }
    if (!next.houseWinners) next.houseWinners = {};
    next.houseWinners[live.electionType] = winnerRecords;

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
    if (
      live.electionType === 'vidhan_sabha' ||
      live.electionType === 'bmc' ||
      live.electionType === 'municipal_corp' ||
      live.electionType === 'municipal_council'
    ) {
      next.phase = 'governance';
    }

    // Backlash penalty has now taken effect on this election; retain 35% residual memory
    next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) * 0.35).toFixed(1));
  }

  return next;
}

// ==================================================
// PERSISTENT HOUSE WINNERS DIRECTORY & PARTY-CHANGE SYNC
// ==================================================

export function getHouseWinnersDirectory(state: GameState, electionType: ElectionType): HouseWinnerRecord[] {
  const persisted = state.houseWinners?.[electionType];
  if (Array.isArray(persisted) && persisted.length > 0) {
    return persisted;
  }
  const live = state.liveElection;
  if (live && live.completed && live.electionType === electionType) {
    const role: 'MLA' | 'MP' | 'Corporator' =
      electionType === 'lok_sabha' ? 'MP' : electionType === 'vidhan_sabha' ? 'MLA' : 'Corporator';
    return Object.values(live.constituencies)
      .map((c) => {
        const w = c.candidates[0];
        if (!w || !c.declaredWinnerPartyId) return null;
        return {
          constituencyId: c.constituencyId,
          constituencyName: c.name,
          district: c.district,
          region: c.region,
          electionType,
          houseRole: role,
          politicianId: w.candidateId,
          politicianName: state.politicians[w.candidateId]?.fullName || w.candidateName,
          originalPartyId: c.declaredWinnerPartyId,
          currentPartyId: c.declaredWinnerPartyId,
          votes: w.cumulativeVotes,
          votePct: w.votePct,
          margin: c.margin,
          electedDay: state.day,
          electedYear: state.cycleYear,
        } as HouseWinnerRecord;
      })
      .filter((x): x is HouseWinnerRecord => x !== null);
  }
  return [];
}

export function syncWinnerPartyChange(
  next: GameState,
  politicianId: string,
  newPartyId: string,
  note: string
): { mla: number; mp: number; corporator: number } {
  const flipped = { mla: 0, mp: 0, corporator: 0 };

  if (next.houseWinners) {
    for (const [etKey, list] of Object.entries(next.houseWinners)) {
      const et = etKey as ElectionType;
      if (!Array.isArray(list)) continue;
      for (const rec of list) {
        if (rec.politicianId === politicianId && rec.currentPartyId !== newPartyId) {
          const oldPid = rec.currentPartyId;
          // Preserve exact same politicianName & originalPartyId while updating currentPartyId to new/split party!
          rec.currentPartyId = newPartyId;
          rec.switchedOrSplitAtDay = next.day;
          rec.statusNote = note;
          if (et === 'vidhan_sabha') flipped.mla += 1;
          else if (et === 'lok_sabha') flipped.mp += 1;
          else flipped.corporator += 1;

          const histMatch = next.electionHistory.find((h) => h.electionType === et);
          if (histMatch) {
            histMatch.seatResults[oldPid] = Math.max(0, (histMatch.seatResults[oldPid] || 1) - 1);
            histMatch.seatResults[newPartyId] = (histMatch.seatResults[newPartyId] || 0) + 1;
          }
        }
      }
    }
  }

  if (next.liveElection?.completed) {
    const live = next.liveElection;
    for (const cState of Object.values(live.constituencies)) {
      const winnerCand = cState.candidates[0];
      if (winnerCand && winnerCand.candidateId === politicianId && cState.declaredWinnerPartyId !== newPartyId) {
        const oldPid = cState.declaredWinnerPartyId;
        if (oldPid && live.seatTally[oldPid]) {
          live.seatTally[oldPid].won = Math.max(0, live.seatTally[oldPid].won - 1);
        }
        if (!live.seatTally[newPartyId]) {
          live.seatTally[newPartyId] = { leading: 0, won: 0 };
        }
        live.seatTally[newPartyId].won += 1;
        winnerCand.partyId = newPartyId;
        cState.declaredWinnerPartyId = newPartyId;
        cState.leadingPartyId = newPartyId;
      }
    }
  }

  return flipped;
}

// ==================================================
// GOVERNMENT FORMATION (CM & CABINET) & BMC MAYOR
// ==================================================

export function getLatestElectionSeatTally(state: GameState, electionType: ElectionType): Record<string, number> {
  const persisted = state.houseWinners?.[electionType];
  if (Array.isArray(persisted) && persisted.length > 0) {
    const out: Record<string, number> = {};
    for (const w of persisted) {
      out[w.currentPartyId] = (out[w.currentPartyId] || 0) + 1;
    }
    return out;
  }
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
  const persisted = state.houseWinners?.[electionType];
  if (Array.isArray(persisted) && persisted.length > 0) {
    const list = persisted
      .filter((w) => w.currentPartyId === partyId)
      .map((w) => state.politicians[w.politicianId])
      .filter((p): p is Politician => Boolean(p));
    if (list.length > 0) return list;
  }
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

    // Strong Coalition Dharma Check: Verify pre-poll Vidhan Sabha alliance promises!
    for (const ally of next.alliances || []) {
      if (!ally.active || ally.electionType !== 'vidhan_sabha' || !ally.partnerPartyIds.includes(next.playerPartyId)) {
        continue;
      }
      const partnerIds = ally.partnerPartyIds.filter((pid) => pid !== next.playerPartyId);
      for (const partnerId of partnerIds) {
        const partnerName = next.parties[partnerId]?.shortName || partnerId;
        const included = params.rulingCoalitionPartyIds.includes(partnerId);
        if (!included) {
          ally.breachesCount = (ally.breachesCount || 0) + 1;
          ally.cohesion = Math.max(0, (ally.cohesion ?? ally.stability ?? 80) - 36);
          ally.stability = Math.max(0, ally.stability - 30);
          ally.promisedPostHonored = false;
          ally.lastRuleEvent = `BREACH: ${partnerName} excluded from Ruling Coalition despite pre-poll alliance!`;
        } else {
          const promisedDyCm = ally.deputyCmParties.includes(partnerId);
          const gotDyCm = params.deputyCmIds.some((id) => next.politicians[id]?.partyId === partnerId);
          if (promisedDyCm && !gotDyCm) {
            ally.breachesCount = (ally.breachesCount || 0) + 1;
            ally.cohesion = Math.max(0, (ally.cohesion ?? ally.stability ?? 80) - 22);
            ally.stability = Math.max(0, ally.stability - 16);
            ally.promisedPostHonored = false;
            ally.lastRuleEvent = `Coalition Rule Violation: Promised Deputy CM denied to ${partnerName}!`;
          } else {
            ally.cohesion = Math.min(100, (ally.cohesion ?? ally.stability ?? 80) + 8);
            ally.promisedPostHonored = true;
            ally.lastRuleEvent = `Coalition Dharma honored with ${partnerName} (+8% Cohesion).`;
          }
        }
        if ((ally.cohesion ?? 80) < 30 || (ally.breachesCount || 0) >= 3) {
          ally.active = false;
          next.stateGovernment.rulingCoalitionPartyIds = next.stateGovernment.rulingCoalitionPartyIds.filter(
            (pid) => pid !== partnerId
          );
          const partnerSeats = tally[partnerId] || 0;
          next.stateGovernment.floorTestVotesFor = Math.max(0, next.stateGovernment.floorTestVotesFor - partnerSeats);
          if (next.stateGovernment.floorTestVotesFor < majorityMark) {
            next.stateGovernment.noConfidenceActive = true;
            next.stateGovernment.noConfidenceReason = `${partnerName} withdrew MLAs after repeated Coalition Rule breaches!`;
          }
          next.news.unshift({
            id: `news_dharma_${Date.now()}`,
            day: next.day,
            category: 'BREAKING',
            headline: `Coalition Pact Broken: ${partnerName} Pulls Support Over Denied Berths!`,
            summary: `Repeated breaches of pre-poll alliance terms pushed ${ally.name} below breaking point. (Fictional Simulation)`,
            isFictionalDisclaimer: true,
          });
        }
      }
    }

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

    // Check promised cabinet quota for active Vidhan Sabha coalition allies
    for (const ally of next.alliances || []) {
      if (!ally.active || ally.electionType !== 'vidhan_sabha' || !ally.partnerPartyIds.includes(next.playerPartyId)) {
        continue;
      }
      for (const partnerId of ally.partnerPartyIds) {
        if (partnerId === next.playerPartyId) continue;
        const promised = ally.promisedMinistriesCount[partnerId] || 0;
        if (promised <= 0) continue;
        const held = next.stateGovernment.ministries.filter(
          (m) => m.ministerId && next.politicians[m.ministerId]?.partyId === partnerId
        ).length;
        if (pol.partyId === partnerId) {
          ally.cohesion = Math.min(100, (ally.cohesion ?? ally.stability ?? 78) + 3);
          ally.lastRuleEvent = `${next.parties[partnerId]?.shortName} holds ${held}/${promised} promised Cabinet ministries.`;
          if (held >= promised) {
            ally.promisedPostHonored = true;
          }
        }
      }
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

  // Positive governance decision calms any active Vidhan Bhavan protest
  if (
    opt.trustDelta > 0 &&
    next.protest?.active &&
    next.protest.location === 'vidhan_bhavan' &&
    !next.protest.againstPlayer
  ) {
    next.protest.currentOrder = 'dialogue';
    next.protest.dispersalProgressSec = 0;
    next.protest.lastTacticalAction = `Vidhan Bhavan action "${evt.title}" resolved public demands — protesters dispersing!`;
  }

  // Unpopular governance decision brings protesters right outside Vidhan Bhavan + Candidate Grievance + Social Outcry!
  if (opt.trustDelta < 0) {
    next.protest = {
      active: true,
      location: 'vidhan_bhavan',
      title: `Public Protest Outside Vidhan Bhavan: ${evt.title}`,
      reason: opt.outcomeText,
      crowdCount: 28,
      personality: 'angry',
      aggressionLevel: 56,
      armedLathiCount: 5,
      policeCalled: true,
      policeOfficersDeployed: 12,
      policeExitingVehicle: true,
      responseLevel: 'low',
      currentOrder: 'cordon',
      startedDay: next.day,
      durationSec: 0,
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
    bodyType?: 'bmc' | 'municipal_corp' | 'municipal_council';
  }
): { nextState: GameState; elected: boolean; votesFor: number; votesAgainst: number } {
  const next = structuredClone(state);
  const bodyType: 'bmc' | 'municipal_corp' | 'municipal_council' =
    params.bodyType ||
    (next.activeElectionType === 'municipal_corp' || next.activeElectionType === 'municipal_council'
      ? next.activeElectionType
      : 'bmc');
  const tally = getLatestElectionSeatTally(next, bodyType);
  const totalWards = next.constituencies[bodyType].length;
  const majority = getMajorityMark(totalWards);

  let votesFor = 0;
  params.rulingPartyIds.forEach((pid) => {
    votesFor += tally[pid] || 0;
  });
  const votesAgainst = Math.max(0, totalWards - votesFor);
  const elected = votesFor >= majority;

  next.municipalGovernment.formed = elected;
  next.municipalGovernment.bodyType = bodyType;
  next.municipalGovernment.totalWards = totalWards;
  next.municipalGovernment.majorityMark = majority;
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
    if (next.electionHistory[0]?.electionType === bodyType) {
      next.electionHistory[0].mayorName = mayorName;
    }

    const bodyTitle =
      bodyType === 'bmc'
        ? 'Mumbai Mayor (BMC)'
        : bodyType === 'municipal_corp'
        ? 'Municipal Corporation Mayor'
        : 'Municipal Council President';

    next.news.unshift({
      id: `news_mayor_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `${mayorName} elected ${bodyTitle} (${votesFor}/${totalWards} corporators)`,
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
  next.electionSchedule = createDefaultElectionSchedule(nextElectionType, next.day);
  if (next.oppositionMode) {
    next.oppositionMode.active = false;
  }

  // Reset campaign boosts for fresh election cycle
  for (const c of next.constituencies[nextElectionType]) {
    c.campaignBoostByParty = {};
  }

  const label =
    nextElectionType === 'vidhan_sabha'
      ? 'Maharashtra Vidhan Sabha (288 Seats)'
      : nextElectionType === 'lok_sabha'
      ? 'Maharashtra Lok Sabha (48 Seats)'
      : nextElectionType === 'bmc'
      ? `BMC Municipal Corporation (${next.constituencies.bmc.length} Wards)`
      : nextElectionType === 'municipal_corp'
      ? `Municipal Corporations (${next.constituencies.municipal_corp.length} Wards)`
      : `Municipal Councils (${next.constituencies.municipal_council.length} Wards)`;

  next.news.unshift({
    id: `news_cycle_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `Election Schedule Announced for ${label}`,
    summary: `Parties begin nominations, Model Code of Conduct compliance, seat-sharing negotiations, and campaign preparations. (Fictional Simulation)`,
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

  // Positive HQ ruling calms cadre agitation outside Party HQ
  if (
    (choice.trustDelta > 0 || choice.loyaltyDelta > 0) &&
    next.protest?.active &&
    next.protest.location === 'party_hq' &&
    !next.protest.againstPlayer
  ) {
    next.protest.currentOrder = 'dialogue';
    next.protest.dispersalProgressSec = 0;
    next.protest.lastTacticalAction = `HQ decision "${evt.title}" satisfied workers — protesters dispersing!`;
  }

  // Harsh internal action sparks demonstration outside Party HQ + Candidate Message
  if (choice.trustDelta < 0 || choice.loyaltyDelta < 0) {
    next.protest = {
      active: true,
      location: 'party_hq',
      title: `Cadre Agitation Outside Party HQ: ${evt.title}`,
      reason: choice.outcome,
      crowdCount: 22,
      personality: 'organised',
      aggressionLevel: 50,
      armedLathiCount: 3,
      policeCalled: true,
      policeOfficersDeployed: 10,
      policeExitingVehicle: true,
      responseLevel: 'low',
      currentOrder: 'cordon',
      startedDay: next.day,
      durationSec: 0,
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
  residence: 'CM / Leader Residence',
  mla_office: 'MLA / MP Constituency Office',
  rally_ground: 'Azad Maidan Rally Ground',
  opposition_hq: 'Opposition Party HQ',
};

export function triggerProtestScenario(
  state: GameState,
  location: ProtestLocationId,
  title: string,
  reason: string
): GameState {
  const next = structuredClone(state);
  if (!next.security) next.security = createDefaultSecurityTelemetry();
  next.protest = {
    active: true,
    location,
    title,
    reason,
    crowdCount: 28,
    personality: 'angry',
    aggressionLevel: 58,
    armedLathiCount: 6,
    policeCalled: true,
    policeOfficersDeployed: 12,
    policeExitingVehicle: true,
    responseLevel: 'low',
    currentOrder: 'cordon',
    startedDay: next.day,
    durationSec: 0,
    journalistsCount: 2,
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

  if (!next.security) next.security = createDefaultSecurityTelemetry();
  next.security.crowdPressure = 48;
  next.security.securityPerimeterM = 60;
  next.protest = {
    active: true,
    location,
    title: `100 Protesters Surround Your VIP Car`,
    reason: `${policyTitle}: ${protestReason}`,
    crowdCount: 100,
    personality: 'aggressive',
    aggressionLevel: 74,
    armedLathiCount: 22,
    policeCalled: true,
    policeOfficersDeployed: 14,
    policeExitingVehicle: true,
    responseLevel: 'medium',
    militaryCalled: false,
    currentOrder: 'cordon',
    startedDay: next.day,
    durationSec: 0,
    surroundCar: true,
    journalistsCount: 4,
  };

  next.news.unshift({
    id: `news_exec_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `100 Protesters Surround VIP Car Over "${policyTitle}" — Police Hold Lathi Perimeter`,
    summary: `${protestReason} Party funds rose by ₹${treasuryGainCr} Cr, but public trust fell (-4.5%). All car police stepped out around your SUV using lathis purely to block the crowd without hitting anyone. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Citizen Action Mumbai',
    handle: '@VoiceOfMumbai',
    authorType: 'citizen',
    content: `Massive outrage over "${policyTitle}"! 100 protesters have blocked the VIP SUV on Mumbai boulevard while car police hold a protective lathi ring around the leader.`,
    hashtags: ['#MumbaiProtest', '#CarBlockade', `#${PROTEST_LOCATION_LABELS[location].replace(/\s+/g, '')}`],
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
    summary: `Police officers armed with wooden lathis take positions holding a defensive ring awaiting leadership orders. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });
  return next;
}

export function callMilitaryProtection(state: GameState): GameState {
  if (!state.protest || !state.protest.active) return state;
  const next = structuredClone(state);
  if (!next.publicOrderHistory) next.publicOrderHistory = [];
  if (!next.news) next.news = [];
  if (!next.socialFeed) next.socialFeed = [];

  const protest = next.protest!;
  if (protest.againstPlayer) {
    return executeForcedResignation(
      next,
      'Attempted to summon armed military convoy against citizens protesting a criminal offense — Governor & Party Board forced immediate resignation!'
    );
  }

  const party = next.parties[next.playerPartyId];
  if (!party) return state;

  if (!next.security) next.security = createDefaultSecurityTelemetry();
  next.security.militaryAuthorized = true;
  next.security.militaryActive = true;
  next.security.militarySoldiersDeployed = 12;
  next.security.crowdPressure = Math.min(100, next.security.crowdPressure + 30);
  next.security.securityPerimeterM = computeRecommendedPerimeter(next.security.crowdPressure);

  protest.policeCalled = true;
  protest.militaryCalled = true;
  protest.currentOrder = 'military_protection';
  protest.lastTacticalAction =
    'Military vehicles arrived, soldiers exited & formed Protective Square holding protesters outside perimeter.';

  party.publicTrust = Math.max(10, Number((party.publicTrust - 2.0).toFixed(1)));
  next.nextElectionSwingPenalty = Number(((next.nextElectionSwingPenalty || 0) - 1.2).toFixed(1));
  if (next.stateGovernment.formed) {
    next.stateGovernment.publicSatisfaction = Math.max(10, next.stateGovernment.publicSatisfaction - 2);
  }

  const locName = PROTEST_LOCATION_LABELS[protest.location] || 'Civic Boulevard';
  next.publicOrderHistory.unshift({
    id: `poh_${Date.now()}`,
    day: next.day,
    title: protest.title,
    decision: 'military_protection',
    nextElectionImpact: -1.2,
    trustDelta: -2.0,
    summary: `Deployed Military Convoy & Soldiers to protect VIP & hold ${protest.crowdCount} protesters safely outside the ${next.security.securityPerimeterM}m Protective Square.`,
  });

  next.news.unshift({
    id: `news_mil_${Date.now()}`,
    day: next.day,
    category: 'GOVERNMENT',
    headline: `Military Protection Convoy Deployed Near ${locName} — ${protest.crowdCount} Protesters Held Outside Square`,
    summary: `Armored Army vehicles and soldiers arrived near ${locName}, locking down a ${next.security.securityPerimeterM}m Protective Square and holding protesters back without baton violence. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Mumbai Live Traffic & Civic',
    handle: '@MumbaiCivicLive',
    authorType: 'journalist',
    content: `Military protection trucks and soldiers just formed a Protective Square near ${locName}, holding back ${protest.crowdCount} protesters outside the perimeter without baton clashes.`,
    hashtags: ['#MilitaryProtection', '#Mumbai', '#CivicOrder'],
    sentiment: 'neutral',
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
  if (!state.protest && !state.security?.militaryActive) return state;
  const next = structuredClone(state);
  next.protest = null;
  if (next.security) {
    next.security.militaryActive = false;
    next.security.militarySoldiersDeployed = 0;
    next.security.residenceBreached = false;
  }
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
  for (const et of ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'] as ElectionType[]) {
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

  // Preserve exact same politicianName while moving any elected seat in houseWinners to newPartyId
  syncWinnerPartyChange(next, pol.id, newPartyId, `Defected from ${oldPartyShort} to ${newPartyShort}`);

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

export const BIG_PARTY_POSTS: PartyPosition[] = [
  'State President',
  'State Vice President',
  'Chief Spokesperson',
  'General Secretary',
  'Campaign Chief',
  'Legislative Whip',
  'Youth Wing Leader',
  'Spokesperson',
];

export function appointLeaderToPartyPost(
  state: GameState,
  politicianId: string,
  newPosition: PartyPosition
): { nextState: GameState; sentThankYou: boolean; summary: string } {
  const next = structuredClone(state);
  const pol = next.politicians[politicianId];
  const party = next.parties[next.playerPartyId];
  if (!pol || !party) {
    return { nextState: state, sentThankYou: false, summary: 'Politician not found.' };
  }

  const isBigPost = BIG_PARTY_POSTS.includes(newPosition);
  const hadPriorGrievance = (next.candidateMessages || []).some(
    (m) => m.politicianId === pol.id && m.messageType !== 'appreciation'
  );
  const wasTicketDenied =
    Boolean(pol.deniedTicketAtDay) ||
    Boolean(pol.deniedTicketConstituency) ||
    (next.candidateMessages || []).some(
      (m) => m.politicianId === pol.id && /ticket|passed over|replaced/i.test(`${m.subject} ${m.triggerReason}`)
    );
  const wasUnhappy =
    wasTicketDenied ||
    hadPriorGrievance ||
    pol.loyalty < 65 ||
    pol.relationshipWithPlayer < 25 ||
    (pol.satisfaction ?? 70) < 55 ||
    pol.status === 'resigned';

  pol.position = newPosition;
  pol.status = 'active';
  pol.loyalty = Math.min(100, pol.loyalty + (isBigPost ? 22 : 8));
  pol.relationshipWithPlayer = Math.min(100, pol.relationshipWithPlayer + (isBigPost ? 26 : 12));
  pol.satisfaction = Math.min(98, (pol.satisfaction ?? 55) + (isBigPost ? 30 : 12));
  pol.defectionProbability = Math.max(2, (pol.defectionProbability ?? 25) - (isBigPost ? 28 : 10));

  let sentThankYou = false;
  if (isBigPost && wasUnhappy && pol.partyId === next.playerPartyId) {
    sentThankYou = true;
    // Mark any open grievance from this leader as resolved
    for (const m of next.candidateMessages || []) {
      if (m.politicianId === pol.id && m.status === 'unread' && m.messageType !== 'appreciation') {
        m.status = 'resolved_stayed';
        m.resolutionSummary = `Pacified after appointing ${pol.fullName} as ${newPosition}.`;
      }
    }

    const ticketLabel = pol.deniedTicketConstituency ? ` for ${pol.deniedTicketConstituency}` : '';
    const daysElapsed = pol.deniedTicketAtDay ? Math.max(0, next.day - pol.deniedTicketAtDay) : 0;
    const messageBody = wasTicketDenied
      ? `President, you have not given me the election ticket${ticketLabel}${
          daysElapsed > 0 ? ` (${daysElapsed} days ago)` : ''
        }, and I was deeply hurt — but appointing me as ${newPosition} has made me happy now! I stand completely loyal with ${party.shortName} and will rally ${pol.district} for our victory.`
      : `President, I had messaged you earlier when I was unhappy — but giving me the big party responsibility of ${newPosition} has made me happy now! My supporters across ${pol.district} and I are fully loyal to ${party.shortName}.`;

    const appreciationMsg: CandidateGrievanceMessage = {
      id: `cmsg_thanks_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      day: next.day,
      politicianId: pol.id,
      senderName: pol.fullName,
      senderPosition: newPosition,
      district: pol.district,
      subject: `Happy & Loyal Now — Thank You for ${newPosition}!`,
      messageText: messageBody,
      triggerReason: `Elevated to ${newPosition}${wasTicketDenied ? ' after ticket denial' : ''}`,
      status: 'unread',
      messageType: 'appreciation',
      grantedPost: newPosition,
      deniedTicketConstituency: pol.deniedTicketConstituency,
      options: [
        {
          id: 'opt_acknowledge_thanks',
          label: 'Acknowledge Loyalty & Welcome to Core Team',
          description: `Mark ${pol.fullName}'s thank-you note as read (+0.4% Public Trust).`,
          costCr: 0,
          loyaltyDelta: 4,
          trustDelta: 0.4,
          acceptProbability: 1,
        },
      ],
    };

    if (!next.candidateMessages) next.candidateMessages = [];
    next.candidateMessages.unshift(appreciationMsg);
    pol.deniedTicketAtDay = undefined;

    party.publicTrust = Math.min(99, Number((party.publicTrust + 0.8).toFixed(1)));
    next.news.unshift({
      id: `news_post_${Date.now()}`,
      day: next.day,
      category: 'PARTY',
      headline: `${party.shortName} Appoints ${pol.fullName} as ${newPosition} — Discontent Ends!`,
      summary: `Previously disappointed over ticket decisions, ${pol.fullName} thanked Party President and pledged full loyalty as ${newPosition}. (Fictional)`,
      isFictionalDisclaimer: true,
    });

    pushSocialPost(next, {
      authorName: pol.fullName,
      handle: `@${pol.fullName.replace(/\s+/g, '')}`,
      authorType: 'player_party',
      partyId: next.playerPartyId,
      content: `Grateful to our Party President for trusting me as ${newPosition} of ${party.shortName}! Even without an election ticket, organizational service to Maharashtra comes first. Happy and united!`,
      hashtags: [`#${party.shortName}United`, `#${newPosition.replace(/\s+/g, '')}`],
      sentiment: 'positive',
    });
  }

  return {
    nextState: next,
    sentThankYou,
    summary: sentThankYou
      ? `Appointed ${pol.fullName} as ${newPosition}! They sent you a thank-you message in Candidate Messages.`
      : `Appointed ${pol.fullName} as ${newPosition}.`,
  };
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

  if (msg.messageType === 'appreciation' || optionId === 'opt_acknowledge_thanks') {
    pol.loyalty = Math.min(100, pol.loyalty + opt.loyaltyDelta);
    playerParty.publicTrust = Math.min(99, Number((playerParty.publicTrust + opt.trustDelta).toFixed(1)));
    msg.status = 'resolved_stayed';
    msg.resolutionSummary = `Acknowledged ${pol.fullName}'s appreciation message as ${msg.grantedPost || pol.position}.`;
    return { nextState: next, agreed: true, summary: msg.resolutionSummary };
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
    crowdCount: 48,
    personality: 'aggressive',
    aggressionLevel: 76,
    armedLathiCount: 6,
    policeCalled: true,
    policeOfficersDeployed: 10,
    responseLevel: 'medium',
    currentOrder: 'cordon',
    startedDay: next.day,
    durationSec: 0,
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
    // Keep exact same politicianName in MLA/MP/BMC Winners Directory under the new split party name!
    syncWinnerPartyChange(next, pol.id, newPartyId, `Split from ${oldParty.shortName} to ${newPartyName}`);
  }

  // Transfer tickets held by defecting candidates directly to the breakaway faction!
  for (const et of ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'] as ElectionType[]) {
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
    crowdCount: 42,
    personality: 'organised',
    aggressionLevel: 64,
    armedLathiCount: 6,
    policeCalled: true,
    policeOfficersDeployed: 12,
    policeExitingVehicle: true,
    responseLevel: 'low',
    currentOrder: 'cordon',
    startedDay: next.day,
    durationSec: 0,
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

// ==================================================
// PRE-ELECTION ALL-PARTY CANDIDATE INTEL & COUNTER-DEPLOY
// ==================================================

export interface AllPartyCandidateSearchItem {
  politician: Politician;
  party: Party;
  constituency: Constituency;
  powerScore: number;
  playerNominee: Politician | null;
  partnerAllocatedParty: Party | null;
}

export function computePoliticianPowerScore(pol: Politician): number {
  return Math.round(
    pol.popularity * 0.35 + pol.localInfluence * 0.3 + pol.campaignStrength * 0.2 + pol.leadership * 0.15
  );
}

export function searchAllPartyElectionCandidates(
  state: GameState,
  electionType: ElectionType,
  query: string,
  partyFilter = 'ALL'
): AllPartyCandidateSearchItem[] {
  const q = query.trim().toLowerCase();
  const seats = state.constituencies[electionType];
  const results: AllPartyCandidateSearchItem[] = [];

  for (const c of seats) {
    const seatTickets = state.allPartyTickets[electionType]?.[c.id] || {};
    const playerTicketId = state.tickets[electionType]?.[c.id];
    const playerNominee = playerTicketId ? state.politicians[playerTicketId] || null : null;
    const partnerPartyId = getAllianceAllocatedPartyForSeat(state, electionType, c.id);
    const partnerAllocatedParty = partnerPartyId ? state.parties[partnerPartyId] || null : null;

    for (const [pid, polId] of Object.entries(seatTickets)) {
      if (partyFilter !== 'ALL' && pid !== partyFilter) continue;
      const pol = state.politicians[polId];
      const party = state.parties[pid];
      if (!pol || !party) continue;

      if (q) {
        const hay = `${pol.fullName} ${party.shortName} ${party.name} ${c.name} ${c.district} ${c.region}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      results.push({
        politician: pol,
        party,
        constituency: c,
        powerScore: computePoliticianPowerScore(pol),
        playerNominee,
        partnerAllocatedParty,
      });
    }
  }

  return results.sort((a, b) => b.powerScore - a.powerScore);
}

export function deployStrongCounterCandidate(
  state: GameState,
  electionType: ElectionType,
  constituencyId: string
): { nextState: GameState; candidateName: string; seatName: string; message: string } {
  const constituency = state.constituencies[electionType].find((c) => c.id === constituencyId);
  if (!constituency) {
    return { nextState: state, candidateName: '', seatName: '', message: 'Constituency not found.' };
  }

  const allocated = getAllianceAllocatedPartyForSeat(state, electionType, constituencyId);
  if (allocated && allocated !== state.playerPartyId) {
    return {
      nextState: state,
      candidateName: '',
      seatName: constituency.name,
      message: `Seat allocated to alliance partner ${state.parties[allocated]?.shortName}. Renegotiate alliance first.`,
    };
  }

  const usedInElection = new Set<string>(Object.values(state.tickets[electionType]));
  const currentId = state.tickets[electionType][constituencyId];
  const currentScore =
    currentId && state.politicians[currentId] ? computePoliticianPowerScore(state.politicians[currentId]) : 0;

  const candidates = Object.values(state.politicians)
    .filter(
      (p) =>
        p.partyId === state.playerPartyId &&
        p.id !== 'pol_player_president' &&
        p.status === 'active' &&
        (!usedInElection.has(p.id) || p.id === currentId)
    )
    .sort((a, b) => {
      const aScore = computePoliticianPowerScore(a) + (a.district === constituency.district ? 14 : 0);
      const bScore = computePoliticianPowerScore(b) + (b.district === constituency.district ? 14 : 0);
      return bScore - aScore;
    });

  let chosen = candidates[0];
  const workingState = structuredClone(state);

  // If all existing party leaders are already fielded or stronger candidate needed, promote a fresh district heavyweight!
  if (!chosen || computePoliticianPowerScore(chosen) <= currentScore) {
    const usedNames = new Set<string>(Object.values(workingState.politicians).map((p) => p.fullName));
    const minted = mintUniqueCandidate(
      workingState,
      usedNames,
      workingState.playerPartyId,
      constituency.district,
      constituency.id,
      88000 + workingState.day * 97 + constituency.number * 13,
      electionType
    );
    minted.popularity = Math.min(96, Math.max(78, currentScore + 10));
    minted.localInfluence = Math.min(95, Math.max(76, currentScore + 8));
    minted.campaignStrength = Math.min(95, Math.max(77, currentScore + 9));
    minted.leadership = Math.min(92, Math.max(72, currentScore + 6));
    minted.bio = `Star district contender drafted by Party President specifically for ${constituency.name}.`;
    chosen = minted;
  }

  const { nextState, result } = assignPlayerTicket(workingState, electionType, constituencyId, chosen.id);
  return {
    nextState,
    candidateName: chosen.fullName,
    seatName: constituency.name,
    message: `Deployed strong contender ${chosen.fullName} (Power ${computePoliticianPowerScore(chosen)}) to contest ${constituency.name}! ${result.message}`,
  };
}

// ==================================================
// REAL INFRASTRUCTURE DEVELOPMENT SYSTEM
// ==================================================

export function startOrAdvanceInfrastructureProject(
  state: GameState,
  projectId: InfrastructureProjectId,
  fundingMode: 'govt_budget' | 'party_fund'
): { nextState: GameState; summary: string; error?: string } {
  const next = structuredClone(state);
  const proj = (next.infrastructureProjects || []).find((p) => p.id === projectId);
  const party = next.parties[next.playerPartyId];
  if (!proj || !party) {
    return { nextState: state, summary: '', error: 'Infrastructure project unavailable.' };
  }
  if (proj.status === 'completed') {
    return { nextState: state, summary: '', error: `${proj.name} is already completed and operational.` };
  }

  const isStarting = proj.status === 'planned';
  const govtFormed = next.stateGovernment.formed || next.municipalGovernment.formed;
  const stateStageCost = Math.round(proj.stateCostCr * 0.5);
  const partyStageCost = Number((proj.partyCoFundCr * 0.5).toFixed(1));

  if (fundingMode === 'govt_budget') {
    if (!govtFormed) {
      return {
        nextState: state,
        summary: '',
        error: 'Form State Government or BMC Mayor administration first to spend Capital Govt Budget, or use Party Civic Seed Fund.',
      };
    }
    if (next.stateGovernment.formed) {
      if (next.stateGovernment.stateBudgetCr < stateStageCost) {
        return {
          nextState: state,
          summary: '',
          error: `Insufficient State Budget (needs ₹${stateStageCost.toLocaleString()} Cr).`,
        };
      }
      next.stateGovernment.stateBudgetCr -= stateStageCost;
    } else {
      if (next.municipalGovernment.municipalBudgetCr < stateStageCost) {
        return {
          nextState: state,
          summary: '',
          error: `Insufficient BMC Budget (needs ₹${stateStageCost.toLocaleString()} Cr).`,
        };
      }
      next.municipalGovernment.municipalBudgetCr -= stateStageCost;
    }
  } else {
    if (party.treasuryCr < partyStageCost) {
      return {
        nextState: state,
        summary: '',
        error: `Insufficient Party Treasury (needs ₹${partyStageCost} Cr for CSR & Civic Works mobilization).`,
      };
    }
    party.treasuryCr = Number((party.treasuryCr - partyStageCost).toFixed(1));
  }

  if (isStarting) {
    proj.status = 'under_construction';
    proj.progressPct = 50;
    proj.startedDay = next.day;

    const issueGain = Math.round(proj.issueBoostAmount * 0.4);
    next.municipalGovernment.civicScores[proj.civicIssueBoost] = Math.min(
      99,
      (next.municipalGovernment.civicScores[proj.civicIssueBoost] || 55) + issueGain
    );
    party.publicTrust = Math.min(99, Number((party.publicTrust + proj.trustBoost * 0.4).toFixed(1)));

    for (const type of ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'] as ElectionType[]) {
      for (const c of next.constituencies[type]) {
        if (c.region === proj.regionFocus || c.district === proj.districtFocus) {
          c.campaignBoostByParty[party.id] =
            (c.campaignBoostByParty[party.id] || 0) + proj.regionalSwingBoost * 0.4;
        }
      }
    }

    next.news.unshift({
      id: `news_infra_start_${Date.now()}`,
      day: next.day,
      category: 'GOVERNMENT',
      headline: `Construction Launched: ${proj.name}`,
      summary: `${party.shortName} breaks ground on ${proj.name} in ${proj.districtFocus}, deploying cranes and civil engineers on site. (Fictional Simulation)`,
      isFictionalDisclaimer: true,
    });

    pushSocialPost(next, {
      authorName: `${party.shortName} Development Cell`,
      handle: `@${party.shortName}Infra`,
      authorType: 'player_party',
      partyId: party.id,
      content: `Bhoomi Pujan done! Work is now live on ${proj.name} (${proj.districtFocus}). Real 3D Mumbai transformation underway!`,
      hashtags: ['#MaharashtraInfra', `#${proj.category.replace(/[^A-Za-z]/g, '')}`],
      sentiment: 'positive',
    });

    return {
      nextState: next,
      summary: `${proj.name} construction started (50%) — visible in 3D Mumbai!`,
    };
  }

  // Advance 'under_construction' -> 'completed' (100%)
  proj.status = 'completed';
  proj.progressPct = 100;
  proj.completedDay = next.day;

  const remIssueGain = Math.ceil(proj.issueBoostAmount * 0.6);
  next.municipalGovernment.civicScores[proj.civicIssueBoost] = Math.min(
    100,
    (next.municipalGovernment.civicScores[proj.civicIssueBoost] || 55) + remIssueGain
  );
  party.publicTrust = Math.min(99, Number((party.publicTrust + proj.trustBoost * 0.65).toFixed(1)));
  next.stateGovernment.publicSatisfaction = Math.min(100, next.stateGovernment.publicSatisfaction + 4);

  for (const type of ['vidhan_sabha', 'lok_sabha', 'bmc', 'municipal_corp', 'municipal_council'] as ElectionType[]) {
    for (const c of next.constituencies[type]) {
      const mult = c.district === proj.districtFocus ? 0.9 : c.region === proj.regionFocus ? 0.65 : 0.2;
      c.campaignBoostByParty[party.id] =
        (c.campaignBoostByParty[party.id] || 0) + proj.regionalSwingBoost * mult;
    }
  }

  if (proj.id === 'it_industrial_hub') {
    party.treasuryCr = Number((party.treasuryCr + 12).toFixed(1));
    next.stateGovernment.stateBudgetCr += 8500;
  }

  next.news.unshift({
    id: `news_infra_done_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `Inaugurated: ${proj.name} Now Operational in 3D Mumbai!`,
    summary: `Citizens welcome completion of ${proj.name}. ${proj.civicIssueBoost} score surges +${proj.issueBoostAmount} and voter support jumps across ${proj.regionFocus}. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Mumbai Infrastructure Tracker',
    handle: '@MahaInfraLive',
    authorType: 'citizen',
    content: `What a landmark day! ${proj.name} is open to the public — commute & ${proj.civicIssueBoost.toLowerCase()} saw a massive upgrade under ${party.shortName}.`,
    hashtags: ['#MumbaiVikas', '#MaharashtraBuilds'],
    sentiment: 'positive',
  });

  return {
    nextState: next,
    summary: `${proj.name} inaugurated (100%)! Operational in 3D Mumbai with statewide public boost.`,
  };
}

// ==================================================
// POACH / BUY WINNING CANDIDATES TO INCREASE SEAT COUNT
// ==================================================

export interface SwitchableWinnerCandidate {
  electionType: ElectionType;
  constituencyId: string;
  constituencyName: string;
  district: string;
  region: MaharashtraRegion;
  politician: Politician;
  currentParty: Party;
  margin: number;
  baseCostCr: number;
  costWithPostCr: number;
  blockedByAlliance?: boolean;
}

export function getWinnerPoachCostCr(
  pol: Politician,
  fromPartyId: string,
  promiseCabinetPost: boolean
): number {
  const isInd = fromPartyId === 'ind';
  const raw = isInd
    ? 4.2 + pol.popularity * 0.03
    : 7.5 + pol.loyalty * 0.065 + pol.popularity * 0.045;
  const discounted = promiseCabinetPost ? raw * 0.72 : raw;
  return Number(Math.max(2.5, Math.min(22, discounted)).toFixed(1));
}

export function getSwitchableWinningCandidates(
  state: GameState,
  electionType: ElectionType
): SwitchableWinnerCandidate[] {
  const winners = getHouseWinnersDirectory(state, electionType);
  if (winners.length === 0) return [];

  const list: SwitchableWinnerCandidate[] = [];
  for (const w of winners) {
    const winPartyId = w.currentPartyId;
    if (!winPartyId || winPartyId === state.playerPartyId) continue;

    const currentParty = state.parties[winPartyId];
    const pol = state.politicians[w.politicianId];
    if (!currentParty || !pol) continue;

    const allianceCheck = isPartyAlliedAntiPoaching(state, winPartyId);

    list.push({
      electionType,
      constituencyId: w.constituencyId,
      constituencyName: w.constituencyName,
      district: w.district,
      region: w.region,
      politician: pol,
      currentParty,
      margin: w.margin,
      baseCostCr: getWinnerPoachCostCr(pol, winPartyId, false),
      costWithPostCr: getWinnerPoachCostCr(pol, winPartyId, true),
      blockedByAlliance: allianceCheck.blocked,
    });
  }

  return list.sort((a, b) => {
    const aInd = a.currentParty.id === 'ind' ? 0 : 1;
    const bInd = b.currentParty.id === 'ind' ? 0 : 1;
    if (aInd !== bInd) return aInd - bInd;
    if (Boolean(a.blockedByAlliance) !== Boolean(b.blockedByAlliance)) {
      return a.blockedByAlliance ? 1 : -1;
    }
    return a.baseCostCr - b.baseCostCr;
  });
}

export function poachWinningCandidate(
  state: GameState,
  electionType: ElectionType,
  constituencyId: string,
  promiseCabinetPost: boolean
): { nextState: GameState; summary: string; error?: string } {
  const next = structuredClone(state);
  const winners = getHouseWinnersDirectory(next, electionType);
  const winnerEntry = winners.find((w) => w.constituencyId === constituencyId);
  const live = next.liveElection;
  const cState = live && live.completed && live.electionType === electionType ? live.constituencies[constituencyId] : undefined;
  const fromPartyId = winnerEntry?.currentPartyId || cState?.declaredWinnerPartyId;
  const playerParty = next.parties[next.playerPartyId];

  if (!fromPartyId || !playerParty) {
    return {
      nextState: state,
      summary: '',
      error: 'Complete 20-round election counting for this house first before acquiring winning candidates.',
    };
  }
  if (fromPartyId === next.playerPartyId) {
    return { nextState: state, summary: '', error: `${winnerEntry?.politicianName || 'Representative'} is already in your party!` };
  }

  // Enforce Strong Alliance Anti-Poaching Pact
  const antiPoach = isPartyAlliedAntiPoaching(next, fromPartyId);
  if (antiPoach.blocked) {
    return {
      nextState: state,
      summary: '',
      error: `Alliance Anti-Poaching Rule: ${next.parties[fromPartyId]?.shortName} is bound under "${antiPoach.alliance?.name}". Break the alliance first to poach their elected members.`,
    };
  }

  const polId = winnerEntry?.politicianId || cState?.candidates[0]?.candidateId;
  const pol = polId ? next.politicians[polId] : undefined;
  if (!pol) {
    return { nextState: state, summary: '', error: 'Politician record missing.' };
  }

  const constName = winnerEntry?.constituencyName || cState?.name || 'Constituency';
  const constDistrict = winnerEntry?.district || cState?.district || pol.district;
  const costCr = getWinnerPoachCostCr(pol, fromPartyId, promiseCabinetPost);
  if (playerParty.treasuryCr < costCr) {
    return {
      nextState: state,
      summary: '',
      error: `Insufficient Party Treasury (needs ₹${costCr} Cr to seal deal with ${pol.fullName}).`,
    };
  }

  const oldPartyShort = next.parties[fromPartyId]?.shortName || fromPartyId;
  playerParty.treasuryCr = Number((playerParty.treasuryCr - costCr).toFixed(1));

  // Switch politician & keep exact same name in houseWinners + liveElection + history
  pol.partyId = next.playerPartyId;
  pol.loyalty = promiseCabinetPost ? 74 : 62;
  pol.relationshipWithPlayer = Math.min(100, Math.max(40, pol.relationshipWithPlayer + 25));
  pol.status = 'active';
  pol.bio = `Won ${constName} (${oldPartyShort}) and joined ${playerParty.shortName}.`;

  syncWinnerPartyChange(next, pol.id, next.playerPartyId, `Switched from ${oldPartyShort} to ${playerParty.shortName}`);

  next.tickets[electionType][constituencyId] = pol.id;
  if (!next.allPartyTickets[electionType][constituencyId]) {
    next.allPartyTickets[electionType][constituencyId] = {};
  }
  next.allPartyTickets[electionType][constituencyId][next.playerPartyId] = pol.id;

  const updatedTally = getLatestElectionSeatTally(next, electionType);
  const newTotal = updatedTally[next.playerPartyId] || 0;
  if (live && live.completed && live.electionType === electionType) {
    live.lastLeadChangeHeadline = `BREAKING SWITCH: Winning ${
      electionType === 'bmc' ? 'Corporator' : electionType === 'lok_sabha' ? 'MP' : 'MLA'
    } ${pol.fullName} (${constName}) joins ${playerParty.shortName}! Tally now ${newTotal}.`;
  }

  // Trust cost & public reaction
  const trustPenalty = fromPartyId === 'ind' ? 0.6 : 1.8;
  playerParty.publicTrust = Math.max(12, Number((playerParty.publicTrust - trustPenalty).toFixed(1)));

  const rec: PoachedWinnerRecord = {
    id: `poach_${Date.now()}_${constituencyId}`,
    day: next.day,
    electionType,
    constituencyId,
    constituencyName: constName,
    politicianId: pol.id,
    politicianName: pol.fullName,
    fromPartyId,
    toPartyId: next.playerPartyId,
    costCr,
    promisedCabinetPost: promiseCabinetPost,
  };
  next.poachedWinners = [rec, ...(next.poachedWinners || [])];

  next.news.unshift({
    id: `news_poach_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `Political Switch: Winning ${
      electionType === 'bmc' ? 'Corporator' : electionType === 'lok_sabha' ? 'MP' : 'MLA'
    } ${pol.fullName} Joins ${playerParty.shortName}`,
    summary: `Representing ${constName} (${constDistrict}), ${pol.fullName} switches from ${oldPartyShort} for ₹${costCr} Cr ${
      promiseCabinetPost ? 'with a ministerial assurance' : 'mobilization deal'
    }. ${playerParty.shortName} tally rises to ${newTotal}. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: 'Maharashtra Assembly Desk',
    handle: '@MHFloorWatch',
    authorType: 'journalist',
    content: `Number game heats up! ${pol.fullName} (winner of ${constName}) leaves ${oldPartyShort} and joins ${playerParty.shortName}. ${playerParty.shortName} strength climbs to ${newTotal}!`,
    hashtags: ['#NumberGame', '#MaharashtraPolitics', `#${playerParty.shortName}`],
    sentiment: 'neutral',
  });

  // Escalate protest if massive horse-trading (>= 4 poached winners)
  const poachedInCycle = next.poachedWinners.filter((p) => p.electionType === electionType).length;
  if (poachedInCycle >= 4 && !next.protest?.active) {
    next.protest = {
      active: true,
      location: electionType === 'bmc' ? 'bmc' : 'vidhan_bhavan',
      title: `Opposition Protests Floor-Crossing Deals Outside ${
        electionType === 'bmc' ? 'BMC HQ' : 'Vidhan Bhavan'
      }`,
      reason: `Rival parties accuse ${playerParty.shortName} of aggressive poaching after ${poachedInCycle} winning representatives switched sides.`,
      crowdCount: 38,
      personality: 'organised',
      aggressionLevel: 58,
      armedLathiCount: 4,
      policeCalled: true,
      policeOfficersDeployed: 12,
      policeExitingVehicle: true,
      responseLevel: 'low',
      currentOrder: 'cordon',
      startedDay: next.day,
      durationSec: 0,
    };
  }

  return {
    nextState: next,
    summary: `${pol.fullName} (${constName}) joined ${playerParty.shortName} for ₹${costCr} Cr! Your tally is now ${newTotal} seats.`,
  };
}

// ==================================================
// CROSS-PARTY MEGA OFFER TO ANY RIVAL LEADER (+ LOYAL MPs / MLAs)
// ==================================================

export interface RivalOfferPreview {
  target: Politician;
  party: Party;
  blockedByAlliance: boolean;
  allianceName?: string;
  entourageIds: string[];
  mlaCount: number;
  mpCount: number;
  corporatorCount: number;
  recommendedFundsCr: number;
}

export function previewRivalLeaderOffer(
  state: GameState,
  targetPoliticianId: string,
  extraStrength = 0
): RivalOfferPreview | null {
  const target = state.politicians[targetPoliticianId];
  if (!target || target.partyId === state.playerPartyId || target.partyId === 'ind') return null;
  const party = state.parties[target.partyId];
  if (!party) return null;

  const allianceCheck = isPartyAlliedAntiPoaching(state, target.partyId);

  const sittingMlaIds = new Set(
    (state.houseWinners?.vidhan_sabha || [])
      .filter((w) => w.currentPartyId === target.partyId)
      .map((w) => w.politicianId)
  );
  const sittingMpIds = new Set(
    (state.houseWinners?.lok_sabha || [])
      .filter((w) => w.currentPartyId === target.partyId)
      .map((w) => w.politicianId)
  );
  const sittingCorpIds = new Set([
    ...(state.houseWinners?.bmc || []),
    ...(state.houseWinners?.municipal_corp || []),
    ...(state.houseWinners?.municipal_council || []),
  ]
    .filter((w) => w.currentPartyId === target.partyId)
    .map((w) => w.politicianId));

  // Gather loyal bloc (prioritize sitting MPs & MLAs from the same party/district so they cross over together)
  const colleagues = Object.values(state.politicians)
    .filter(
      (p) =>
        p.partyId === target.partyId &&
        p.id !== target.id &&
        p.status === 'active'
    )
    .sort((a, b) => {
      const aElected = sittingMpIds.has(a.id) || sittingMlaIds.has(a.id) ? 1 : 0;
      const bElected = sittingMpIds.has(b.id) || sittingMlaIds.has(b.id) ? 1 : 0;
      if (aElected !== bElected) return bElected - aElected;
      const aDist = a.district === target.district ? 1 : 0;
      const bDist = b.district === target.district ? 1 : 0;
      if (aDist !== bDist) return bDist - aDist;
      return b.popularity - a.popularity;
    });

  const baseBlocSize = Math.min(
    colleagues.length,
    Math.max(1, Math.floor((target.leadership + target.popularity) / 48) + extraStrength)
  );
  const entourageIds = [target.id, ...colleagues.slice(0, baseBlocSize).map((c) => c.id)];

  let mlaCount = 0;
  let mpCount = 0;
  let corporatorCount = 0;
  for (const id of entourageIds) {
    if (sittingMlaIds.has(id)) mlaCount += 1;
    if (sittingMpIds.has(id)) mpCount += 1;
    if (sittingCorpIds.has(id)) corporatorCount += 1;
  }

  const recommendedFundsCr = Number(
    Math.max(4, Math.min(28, 3.5 + entourageIds.length * 1.8 + (mlaCount + mpCount) * 2.2)).toFixed(1)
  );

  return {
    target,
    party,
    blockedByAlliance: allianceCheck.blocked,
    allianceName: allianceCheck.alliance?.name,
    entourageIds,
    mlaCount,
    mpCount,
    corporatorCount,
    recommendedFundsCr,
  };
}

export function offerRivalLeaderToJoin(
  state: GameState,
  params: {
    targetPoliticianId: string;
    offeredFundsCr: number;
    offeredPosition: PartyPosition;
    promiseCabinetPost: boolean;
  }
): {
  nextState: GameState;
  accepted: boolean;
  joinedCount: number;
  flippedSeats: { mla: number; mp: number; corporator: number };
  summary: string;
  error?: string;
} {
  const next = structuredClone(state);
  const pol = next.politicians[params.targetPoliticianId];
  const playerParty = next.parties[next.playerPartyId];
  if (!pol || !playerParty) {
    return {
      nextState: state,
      accepted: false,
      joinedCount: 0,
      flippedSeats: { mla: 0, mp: 0, corporator: 0 },
      summary: '',
      error: 'Politician record not found.',
    };
  }
  if (pol.partyId === next.playerPartyId) {
    return {
      nextState: state,
      accepted: false,
      joinedCount: 0,
      flippedSeats: { mla: 0, mp: 0, corporator: 0 },
      summary: '',
      error: `${pol.fullName} is already in ${playerParty.shortName}.`,
    };
  }

  const antiPoach = isPartyAlliedAntiPoaching(next, pol.partyId);
  if (antiPoach.blocked) {
    return {
      nextState: state,
      accepted: false,
      joinedCount: 0,
      flippedSeats: { mla: 0, mp: 0, corporator: 0 },
      summary: '',
      error: `Alliance Anti-Poaching Rule: Cannot poach ${pol.fullName} or their MPs/MLAs from coalition ally ${next.parties[pol.partyId]?.shortName} ("${antiPoach.alliance?.name}"). Dissolve the alliance first.`,
    };
  }

  if (playerParty.treasuryCr < params.offeredFundsCr) {
    return {
      nextState: state,
      accepted: false,
      joinedCount: 0,
      flippedSeats: { mla: 0, mp: 0, corporator: 0 },
      summary: '',
      error: `Insufficient Party Treasury (needs ₹${params.offeredFundsCr} Cr).`,
    };
  }

  const isBigPost = BIG_PARTY_POSTS.includes(params.offeredPosition);
  const extraStrength = (isBigPost ? 1 : 0) + (params.promiseCabinetPost ? 2 : 0) + (params.offeredFundsCr >= 12 ? 1 : 0);
  const preview = previewRivalLeaderOffer(next, pol.id, extraStrength);
  const oldPartyId = pol.partyId;
  const oldPartyShort = next.parties[oldPartyId]?.shortName || oldPartyId;

  // Evaluate offer acceptance
  const offerScore =
    params.offeredFundsCr * 3.8 +
    (isBigPost ? 22 : 8) +
    (params.promiseCabinetPost ? 24 : 0) +
    (100 - pol.loyalty) * 0.65;
  const accepted = offerScore >= 48;

  if (!accepted) {
    pol.relationshipWithPlayer = Math.max(-100, pol.relationshipWithPlayer - 8);
    return {
      nextState: next,
      accepted: false,
      joinedCount: 0,
      flippedSeats: { mla: 0, mp: 0, corporator: 0 },
      summary: `${pol.fullName} (${oldPartyShort}) declined your offer — raise funds or promise a bigger Party Post / Cabinet berth!`,
    };
  }

  playerParty.treasuryCr = Number((playerParty.treasuryCr - params.offeredFundsCr).toFixed(1));
  const joinIds = preview?.entourageIds || [pol.id];
  const totalFlipped = { mla: 0, mp: 0, corporator: 0 };

  joinIds.forEach((id, idx) => {
    const member = next.politicians[id];
    if (!member) return;
    member.partyId = next.playerPartyId;
    member.status = 'active';
    member.loyalty = idx === 0 ? 78 : 70;
    member.relationshipWithPlayer = idx === 0 ? 78 : 66;
    if (idx === 0) {
      member.position = params.offeredPosition;
    }
    const f = syncWinnerPartyChange(
      next,
      member.id,
      next.playerPartyId,
      `Joined ${playerParty.shortName} with ${pol.fullName} from ${oldPartyShort}`
    );
    totalFlipped.mla += f.mla;
    totalFlipped.mp += f.mp;
    totalFlipped.corporator += f.corporator;

    for (const c of next.constituencies.vidhan_sabha) {
      if (c.district === member.district) {
        c.partyStrengths[next.playerPartyId] = (c.partyStrengths[next.playerPartyId] || 15) + 2.5;
      }
    }
  });

  const seatTxtParts: string[] = [];
  if (totalFlipped.mp > 0) seatTxtParts.push(`${totalFlipped.mp} MP${totalFlipped.mp > 1 ? 's' : ''}`);
  if (totalFlipped.mla > 0) seatTxtParts.push(`${totalFlipped.mla} MLA${totalFlipped.mla > 1 ? 's' : ''}`);
  if (totalFlipped.corporator > 0) seatTxtParts.push(`${totalFlipped.corporator} Corporator${totalFlipped.corporator > 1 ? 's' : ''}`);
  const seatsPhrase = seatTxtParts.length > 0 ? ` (bringing ${seatTxtParts.join(', ')} seats!)` : '';

  playerParty.publicTrust = Math.max(10, Number((playerParty.publicTrust - 1.2).toFixed(1)));
  playerParty.workersCount += joinIds.length * 450;

  next.news.unshift({
    id: `news_crossjoin_${Date.now()}`,
    day: next.day,
    category: 'BREAKING',
    headline: `MEGA INDUCTION: ${pol.fullName} + ${Math.max(0, joinIds.length - 1)} Colleagues Quit ${oldPartyShort}, Join ${playerParty.shortName}!`,
    summary: `Offered ${params.offeredPosition}${params.promiseCabinetPost ? ' & Ministerial berth' : ''} (₹${params.offeredFundsCr} Cr), ${pol.fullName} crossed over with loyal leaders${seatsPhrase}. (Fictional)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(next, {
    authorName: pol.fullName,
    handle: `@${pol.fullName.replace(/\s+/g, '')}`,
    authorType: 'player_party',
    partyId: next.playerPartyId,
    content: `Joining ${playerParty.shortName} today as ${params.offeredPosition} along with ${Math.max(0, joinIds.length - 1)} colleagues from ${oldPartyShort}! Ready to deliver development across ${pol.district} and Maharashtra!`,
    hashtags: [`#${playerParty.shortName}`, '#MaharashtraPolitics', '#MegaInduction'],
    sentiment: 'positive',
  });

  return {
    nextState: next,
    accepted: true,
    joinedCount: joinIds.length,
    flippedSeats: totalFlipped,
    summary: `${pol.fullName} accepted ${params.offeredPosition} & brought ${Math.max(0, joinIds.length - 1)} colleagues from ${oldPartyShort} into ${playerParty.shortName}${seatsPhrase}!`,
  };
}

// ==================================================
// PARTY CREDIT & LOAN FACILITY
// ==================================================

export interface LoanPackageConfig {
  id: LoanPackageId;
  lenderName: string;
  principalCr: number;
  interestRatePct: number;
  tenureDays: number;
  minTrust: number;
  description: string;
}

export const LOAN_PACKAGES: Record<LoanPackageId, LoanPackageConfig> = {
  coop_campaign: {
    id: 'coop_campaign',
    lenderName: 'Maharashtra Co-op Election Credit',
    principalCr: 25,
    interestRatePct: 8,
    tenureDays: 25,
    minTrust: 10,
    description: 'Fast working capital for booth mobilization, rallies, and candidate outreach.',
  },
  maharashtra_bond: {
    id: 'maharashtra_bond',
    lenderName: 'Mumbai Civic & Development Bond',
    principalCr: 60,
    interestRatePct: 10,
    tenureDays: 30,
    minTrust: 20,
    description: 'Medium-scale political & civic credit line for regional drives and infrastructure co-funding.',
  },
  mega_credit: {
    id: 'mega_credit',
    lenderName: 'Western India Syndicate Line',
    principalCr: 120,
    interestRatePct: 12,
    tenureDays: 35,
    minTrust: 30,
    description: 'High-limit strategic credit facility for statewide blitz, mega works, and coalition floor operations.',
  },
};

export function getTotalOutstandingDebtCr(state: GameState): number {
  return Number(
    (state.loans || [])
      .filter((l) => l.status === 'active')
      .reduce((sum, l) => sum + l.remainingCr, 0)
      .toFixed(1)
  );
}

export function processLoanDailyInstallments(next: GameState): void {
  const party = next.parties[next.playerPartyId];
  if (!party || !Array.isArray(next.loans)) return;

  for (const loan of next.loans) {
    if (loan.status !== 'active') continue;
    const due = Math.min(loan.remainingCr, loan.dailyInstallmentCr);
    if (party.treasuryCr >= due) {
      party.treasuryCr = Number((party.treasuryCr - due).toFixed(1));
      loan.remainingCr = Number(Math.max(0, loan.remainingCr - due).toFixed(1));
      loan.daysRemaining = Math.max(0, loan.daysRemaining - 1);
      if (loan.remainingCr <= 0.05) {
        loan.remainingCr = 0;
        loan.daysRemaining = 0;
        loan.status = 'repaid';
      }
    } else {
      // Missed EMI slightly dents party credibility
      party.publicTrust = Math.max(10, Number((party.publicTrust - 0.4).toFixed(1)));
    }
  }
}

export function takePartyLoan(
  state: GameState,
  packageId: LoanPackageId
): { nextState: GameState; summary: string; error?: string } {
  const cfg = LOAN_PACKAGES[packageId];
  if (!cfg) {
    return { nextState: state, summary: '', error: 'Unknown loan package.' };
  }

  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  if (!party) return { nextState: state, summary: '', error: 'Party not found.' };

  const activeLoans = (next.loans || []).filter((l) => l.status === 'active');
  if (activeLoans.length >= 4) {
    return {
      nextState: state,
      summary: '',
      error: 'Maximum 4 active loans allowed simultaneously. Repay an existing loan first.',
    };
  }

  const currentDebt = getTotalOutstandingDebtCr(next);
  if (currentDebt + cfg.principalCr > 280) {
    return {
      nextState: state,
      summary: '',
      error: `Credit limit exceeded (current debt ₹${currentDebt} Cr / ₹280 Cr max cap).`,
    };
  }

  if (party.publicTrust < cfg.minTrust) {
    return {
      nextState: state,
      summary: '',
      error: `${cfg.lenderName} requires at least ${cfg.minTrust}% Public Trust.`,
    };
  }

  const totalRepayableCr = Number((cfg.principalCr * (1 + cfg.interestRatePct / 100)).toFixed(1));
  const dailyInstallmentCr = Number((totalRepayableCr / cfg.tenureDays).toFixed(2));

  const loan: PartyLoan = {
    id: `loan_${Date.now()}_${packageId}`,
    packageId,
    lenderName: cfg.lenderName,
    principalCr: cfg.principalCr,
    interestRatePct: cfg.interestRatePct,
    totalRepayableCr,
    remainingCr: totalRepayableCr,
    dailyInstallmentCr,
    takenDay: next.day,
    daysRemaining: cfg.tenureDays,
    status: 'active',
  };

  next.loans = [loan, ...(next.loans || [])];
  party.treasuryCr = Number((party.treasuryCr + cfg.principalCr).toFixed(1));

  next.news.unshift({
    id: `news_loan_${Date.now()}`,
    day: next.day,
    category: 'PARTY',
    headline: `${party.shortName} Raises ₹${cfg.principalCr} Cr via ${cfg.lenderName}`,
    summary: `Credit line disbursed to Party Treasury at ${cfg.interestRatePct}% interest over ${cfg.tenureDays} campaign days. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  return {
    nextState: next,
    summary: `Approved! +₹${cfg.principalCr} Cr credited to ${party.shortName} Treasury from ${cfg.lenderName}.`,
  };
}

export function repayPartyLoan(
  state: GameState,
  loanId: string,
  fullPayoff: boolean
): { nextState: GameState; summary: string; error?: string } {
  const next = structuredClone(state);
  const party = next.parties[next.playerPartyId];
  const loan = (next.loans || []).find((l) => l.id === loanId);

  if (!party || !loan || loan.status !== 'active') {
    return { nextState: state, summary: '', error: 'Active loan record not found.' };
  }

  const payAmount = fullPayoff
    ? loan.remainingCr
    : Number(Math.min(loan.remainingCr, Math.max(loan.dailyInstallmentCr * 5, 5)).toFixed(1));

  if (party.treasuryCr < payAmount) {
    return {
      nextState: state,
      summary: '',
      error: `Insufficient Treasury (requires ₹${payAmount} Cr).`,
    };
  }

  party.treasuryCr = Number((party.treasuryCr - payAmount).toFixed(1));
  loan.remainingCr = Number(Math.max(0, loan.remainingCr - payAmount).toFixed(1));

  if (loan.remainingCr <= 0.05) {
    loan.remainingCr = 0;
    loan.daysRemaining = 0;
    loan.status = 'repaid';
    party.publicTrust = Math.min(99, Number((party.publicTrust + 1.2).toFixed(1)));
    return {
      nextState: next,
      summary: `Loan from ${loan.lenderName} fully repaid! Public Trust rose +1.2%.`,
    };
  }

  loan.daysRemaining = Math.max(1, Math.ceil(loan.remainingCr / Math.max(0.5, loan.dailyInstallmentCr)));
  return {
    nextState: next,
    summary: `Paid ₹${payAmount} Cr toward ${loan.lenderName} (₹${loan.remainingCr} Cr remaining).`,
  };
}

// ==================================================
// INTERNAL PARTY & COALITION VOTING (3 NOMINEES -> SECRET BALLOT)
// ==================================================

export const INTERNAL_POSITION_META: Record<
  InternalVotePositionId,
  {
    label: string;
    electionSource: 'vidhan_sabha' | 'bmc' | 'party_internal';
    requiresMajority: boolean;
    description: string;
  }
> = {
  chief_minister: {
    label: 'Chief Minister of Maharashtra',
    electionSource: 'vidhan_sabha',
    requiresMajority: true,
    description: 'Elected MLAs of the majority party or ruling alliance vote among 3 nominated CM candidates.',
  },
  deputy_cm: {
    label: 'Deputy Chief Minister',
    electionSource: 'vidhan_sabha',
    requiresMajority: true,
    description: 'Coalition & party MLAs vote on 3 candidates to appoint or add a Deputy Chief Minister.',
  },
  bmc_mayor: {
    label: 'Mayor of Mumbai (BMC)',
    electionSource: 'bmc',
    requiresMajority: true,
    description: 'Elected BMC Corporators (solo majority or alliance) cast secret ballots across 3 Mayoral nominees.',
  },
  bmc_deputy_mayor: {
    label: 'Deputy Mayor of Mumbai (BMC)',
    electionSource: 'bmc',
    requiresMajority: true,
    description: 'Elected BMC Corporators choose between 3 nominees for Deputy Mayor.',
  },
  state_president: {
    label: 'State Party President',
    electionSource: 'party_internal',
    requiresMajority: false,
    description: 'Party office-bearers & district delegates vote among 3 senior leaders for State President.',
  },
  legislative_leader: {
    label: 'Legislative Party / Floor Leader',
    electionSource: 'vidhan_sabha',
    requiresMajority: false,
    description: 'Party or alliance MLAs elect the Vidhan Bhavan Legislature Group Leader from 3 nominees.',
  },
};

export interface InternalVoteContext {
  positionId: InternalVotePositionId;
  unlocked: boolean;
  lockReason?: string;
  scope: 'solo_majority' | 'coalition_alliance' | 'party_internal';
  participatingPartyIds: string[];
  blocSeats: number;
  majorityMark: number;
  voters: Politician[];
  eligibleCandidates: Politician[];
}

export function getInternalVoteContext(
  state: GameState,
  positionId: InternalVotePositionId,
  customCoalitionPartyIds?: string[]
): InternalVoteContext {
  const meta = INTERNAL_POSITION_META[positionId];

  if (meta.electionSource === 'party_internal') {
    const leaders = Object.values(state.politicians)
      .filter((p) => p.partyId === state.playerPartyId && p.status === 'active' && p.id !== 'pol_player_president')
      .sort((a, b) => b.leadership + b.popularity - (a.leadership + a.popularity));

    return {
      positionId,
      unlocked: leaders.length >= 3,
      lockReason: leaders.length < 3 ? 'Need at least 3 active leaders in your party.' : undefined,
      scope: 'party_internal',
      participatingPartyIds: [state.playerPartyId],
      blocSeats: leaders.length,
      majorityMark: Math.floor(leaders.length / 2) + 1,
      voters: leaders,
      eligibleCandidates: leaders,
    };
  }

  const eType: ElectionType = meta.electionSource;
  const tally = getLatestElectionSeatTally(state, eType);
  const totalSeats = state.constituencies[eType].length;
  const majorityMark = getMajorityMark(totalSeats);
  const hasResults = Object.values(tally).some((v) => v > 0);

  let partyIds: string[] = [];
  if (customCoalitionPartyIds && customCoalitionPartyIds.length > 0) {
    partyIds = Array.from(new Set(customCoalitionPartyIds));
  } else if (eType === 'vidhan_sabha' && state.stateGovernment.rulingCoalitionPartyIds.length > 0) {
    partyIds = Array.from(
      new Set([...state.stateGovernment.rulingCoalitionPartyIds, ...state.stateGovernment.outsideSupportPartyIds])
    );
  } else if (eType === 'bmc' && state.municipalGovernment.rulingPartyIds.length > 0) {
    partyIds = [...state.municipalGovernment.rulingPartyIds];
  } else {
    const set = new Set<string>([state.playerPartyId]);
    state.alliances
      .filter((a) => a.active && a.electionType === eType && a.partnerPartyIds.includes(state.playerPartyId))
      .forEach((a) => a.partnerPartyIds.forEach((p) => set.add(p)));
    partyIds = Array.from(set);
  }

  let blocSeats = 0;
  partyIds.forEach((pid) => {
    blocSeats += tally[pid] || 0;
  });

  const scope: InternalVoteContext['scope'] =
    partyIds.length > 1 ? 'coalition_alliance' : 'solo_majority';

  const votersRaw = partyIds.flatMap((pid) => getElectedPoliticiansForParty(state, eType, pid));
  const seenVoterIds = new Set<string>();
  const voters = votersRaw.filter((p) => {
    if (!p || seenVoterIds.has(p.id)) return false;
    seenVoterIds.add(p.id);
    return true;
  });

  // Sort eligible candidates cleanly by leadership + popularity + cabinet experience
  const eligibleCandidates = [...voters].sort(
    (a, b) =>
      b.leadership + b.popularity + b.cabinetExperience - (a.leadership + a.popularity + a.cabinetExperience)
  );

  let unlocked = hasResults && eligibleCandidates.length >= 3;
  let lockReason: string | undefined;

  if (!hasResults) {
    unlocked = false;
    lockReason = `Complete ${eType === 'bmc' ? 'BMC Municipal' : 'Vidhan Sabha'} live counting first.`;
  } else if (meta.requiresMajority && blocSeats < majorityMark) {
    unlocked = false;
    lockReason = `Need majority (${blocSeats}/${majorityMark} seats). Add alliance partners or acquire winning candidates to reach majority.`;
  } else if (eligibleCandidates.length < 3) {
    unlocked = false;
    lockReason = `Need at least 3 elected ${eType === 'bmc' ? 'Corporators' : 'MLAs'} in your party or coalition bloc.`;
  }

  return {
    positionId,
    unlocked,
    lockReason,
    scope,
    participatingPartyIds: partyIds,
    blocSeats,
    majorityMark,
    voters,
    eligibleCandidates,
  };
}

export function conductInternalPositionVote(
  state: GameState,
  params: {
    positionId: InternalVotePositionId;
    candidateIds: string[];
    coalitionPartyIds?: string[];
    endorsedPoliticianId?: string;
  }
): { nextState: GameState; result: InternalPositionVoteResult | null; error?: string } {
  const uniqueCandIds = Array.from(new Set(params.candidateIds.filter(Boolean)));
  if (uniqueCandIds.length !== 3) {
    return {
      nextState: state,
      result: null,
      error: 'Please select exactly 3 different candidates for the internal secret ballot vote.',
    };
  }

  const ctx = getInternalVoteContext(state, params.positionId, params.coalitionPartyIds);
  if (!ctx.unlocked) {
    return {
      nextState: state,
      result: null,
      error: ctx.lockReason || 'Internal vote prerequisites are not met yet.',
    };
  }

  const next = structuredClone(state);
  const meta = INTERNAL_POSITION_META[params.positionId];
  const nominees = uniqueCandIds.map((id) => next.politicians[id]).filter(Boolean);
  if (nominees.length !== 3) {
    return { nextState: state, result: null, error: 'One or more nominated politicians could not be found.' };
  }

  // Tally votes across every voter (actual MLAs/Corporators or scaled electoral college if blocSeats > voters.length)
  const counts: Record<string, number> = {};
  const byPartyCounts: Record<string, Record<string, number>> = {};
  nominees.forEach((n) => {
    counts[n.id] = 0;
    byPartyCounts[n.id] = {};
    ctx.participatingPartyIds.forEach((pid) => {
      byPartyCounts[n.id][pid] = 0;
    });
  });

  // For solo/alliance legislative/BMC votes, ensure vote total aligns with blocSeats if voter objects are smaller
  const voterPool = ctx.voters.length > 0 ? ctx.voters : nominees;
  const totalVoters =
    meta.electionSource === 'party_internal' ? Math.max(voterPool.length, 36) : Math.max(ctx.blocSeats, voterPool.length);

  const tallyMap =
    meta.electionSource === 'party_internal'
      ? { [next.playerPartyId]: totalVoters }
      : getLatestElectionSeatTally(next, meta.electionSource);

  // Build weighted party voter roster matching exact seat shares in coalition
  const ballotVoters: { voter: Politician; partyId: string; ballotIdx: number }[] = [];
  if (meta.electionSource === 'party_internal') {
    for (let i = 0; i < totalVoters; i++) {
      ballotVoters.push({
        voter: voterPool[i % voterPool.length],
        partyId: next.playerPartyId,
        ballotIdx: i,
      });
    }
  } else {
    for (const pid of ctx.participatingPartyIds) {
      const partySeats = Math.max(0, tallyMap[pid] || 0);
      const partyReps = voterPool.filter((v) => v.partyId === pid);
      const fallbackPool = partyReps.length > 0 ? partyReps : voterPool;
      for (let i = 0; i < partySeats; i++) {
        ballotVoters.push({
          voter: fallbackPool[i % fallbackPool.length],
          partyId: pid,
          ballotIdx: i,
        });
      }
    }
  }

  const effectiveTotalVoters = Math.max(1, ballotVoters.length);

  for (let b = 0; b < ballotVoters.length; b++) {
    const { voter, partyId, ballotIdx } = ballotVoters[b];
    let bestId = nominees[0].id;
    let bestScore = -Infinity;

    for (let cIdx = 0; cIdx < nominees.length; cIdx++) {
      const cand = nominees[cIdx];
      let score =
        cand.leadership * 0.42 +
        cand.popularity * 0.32 +
        cand.experience * 0.24 +
        cand.cabinetExperience * 0.18 +
        cand.loyalty * 0.12;

      // Same-party solidarity (vital in Alliance voting!)
      if (cand.partyId === partyId) {
        score += 36;
      }

      // Same district / regional backing
      if (cand.district === voter.district) {
        score += 14;
      }

      // Party President's official preference / endorsement
      if (params.endorsedPoliticianId === cand.id) {
        score += partyId === next.playerPartyId ? 20 : 6;
      }

      // Deterministic pseudo-random preference per ballot & day
      const noise = (seededRandom(next.day * 7919 + ballotIdx * 101 + cIdx * 37 + b * 17)() - 0.5) * 28;
      score += noise;

      if (score > bestScore) {
        bestScore = score;
        bestId = cand.id;
      }
    }

    counts[bestId] += 1;
    byPartyCounts[bestId][partyId] = (byPartyCounts[bestId][partyId] || 0) + 1;
  }

  const sortedIds = [...uniqueCandIds].sort((a, b) => counts[b] - counts[a]);
  const winnerId = sortedIds[0];
  const winnerPol = next.politicians[winnerId];
  const winnerParty = next.parties[winnerPol.partyId];

  const nomineeResults: InternalVoteNomineeResult[] = sortedIds.map((id) => {
    const pol = next.politicians[id];
    const p = next.parties[pol.partyId];
    const votes = counts[id];
    return {
      politicianId: id,
      politicianName: pol.fullName,
      partyId: pol.partyId,
      partyShortName: p?.shortName || 'IND',
      votes,
      votePct: Number(((votes / effectiveTotalVoters) * 100).toFixed(1)),
      isWinner: id === winnerId,
      partyBreakdown: ctx.participatingPartyIds.map((pid) => ({
        partyId: pid,
        partyShortName: next.parties[pid]?.shortName || pid,
        votes: byPartyCounts[id][pid] || 0,
      })),
    };
  });

  // Apply winner directly to the targeted position
  let appliedNext = next;
  if (params.positionId === 'chief_minister') {
    const { nextState: govState } = formStateGovernment(next, {
      rulingCoalitionPartyIds: ctx.participatingPartyIds.filter(
        (pid) => !next.stateGovernment.outsideSupportPartyIds.includes(pid)
      ),
      outsideSupportPartyIds: next.stateGovernment.outsideSupportPartyIds,
      chiefMinisterId: winnerId,
      deputyCmIds: next.stateGovernment.deputyCmIds.filter((id) => id !== winnerId),
    });
    appliedNext = govState;
  } else if (params.positionId === 'deputy_cm') {
    if (!appliedNext.stateGovernment.deputyCmIds.includes(winnerId)) {
      appliedNext.stateGovernment.deputyCmIds = [...appliedNext.stateGovernment.deputyCmIds, winnerId];
    }
  } else if (params.positionId === 'bmc_mayor') {
    const dyId =
      appliedNext.municipalGovernment.deputyMayorId ||
      sortedIds.find((id) => id !== winnerId) ||
      winnerId;
    const { nextState: bmcState } = electBMCMayor(appliedNext, {
      rulingPartyIds: ctx.participatingPartyIds,
      mayorId: winnerId,
      deputyMayorId: dyId,
    });
    appliedNext = bmcState;
  } else if (params.positionId === 'bmc_deputy_mayor') {
    appliedNext.municipalGovernment.deputyMayorId = winnerId;
  } else if (params.positionId === 'state_president') {
    for (const pol of Object.values(appliedNext.politicians)) {
      if (pol.partyId === appliedNext.playerPartyId && pol.position === 'State President' && pol.id !== winnerId) {
        pol.position = 'Senior Leader';
      }
    }
    if (appliedNext.politicians[winnerId]) {
      appliedNext.politicians[winnerId].position = 'State President';
    }
  }

  // Loyalty & Trust effects from transparent internal democracy
  const winPolMut = appliedNext.politicians[winnerId];
  if (winPolMut) {
    winPolMut.loyalty = Math.min(100, winPolMut.loyalty + 10);
    winPolMut.relationshipWithPlayer = Math.min(100, winPolMut.relationshipWithPlayer + 14);
  }
  for (const loserId of sortedIds.slice(1)) {
    const lp = appliedNext.politicians[loserId];
    if (lp && lp.partyId === appliedNext.playerPartyId) {
      lp.loyalty = Math.max(25, lp.loyalty - 3);
    }
  }

  const playerPartyMut = appliedNext.parties[appliedNext.playerPartyId];
  playerPartyMut.publicTrust = Math.min(99, Number((playerPartyMut.publicTrust + 1.8).toFixed(1)));

  const runnerUp = nomineeResults[1];
  const summaryText = `${winnerPol.fullName} (${winnerParty?.shortName}) won the ${meta.label} internal ballot with ${counts[winnerId]}/${effectiveTotalVoters} votes (${nomineeResults[0].votePct}%), defeating ${runnerUp.politicianName} (${runnerUp.votes} votes).`;

  const voteRecord: InternalPositionVoteResult = {
    id: `ivote_${Date.now()}_${params.positionId}`,
    day: appliedNext.day,
    positionId: params.positionId,
    positionLabel: meta.label,
    scope: ctx.scope,
    participatingPartyIds: ctx.participatingPartyIds,
    totalVoters: effectiveTotalVoters,
    endorsedPoliticianId: params.endorsedPoliticianId,
    winnerPoliticianId: winnerId,
    winnerName: winnerPol.fullName,
    winnerPartyId: winnerPol.partyId,
    nominees: nomineeResults,
    summary: summaryText,
  };

  appliedNext.internalVoteHistory = [voteRecord, ...(appliedNext.internalVoteHistory || [])];

  appliedNext.news.unshift({
    id: `news_ivote_${Date.now()}`,
    day: appliedNext.day,
    category: 'GOVERNMENT',
    headline: `Internal Ballot Verdict: ${winnerPol.fullName} Elected ${meta.label}`,
    summary: `${summaryText} Democratic secret ballot among 3 nominees concludes smoothly. (Fictional Simulation)`,
    isFictionalDisclaimer: true,
  });

  pushSocialPost(appliedNext, {
    authorName: 'Maharashtra Political Desk',
    handle: '@MahaPolWatch',
    authorType: 'journalist',
    content: `Secret ballot result for ${meta.label}: ${winnerPol.fullName} (${winnerParty?.shortName}) secures ${counts[winnerId]}/${effectiveTotalVoters} votes over ${runnerUp.politicianName} (${runnerUp.votes})!`,
    hashtags: ['#InternalDemocracy', '#MaharashtraPolitics'],
    sentiment: 'positive',
  });

  return { nextState: appliedNext, result: voteRecord };
}

