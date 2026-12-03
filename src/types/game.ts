export type ElectionType = 'vidhan_sabha' | 'lok_sabha' | 'bmc';

export type MaharashtraRegion =
  | 'Mumbai'
  | 'Konkan'
  | 'Western Maharashtra'
  | 'Marathwada'
  | 'Vidarbha'
  | 'North Maharashtra';

export type IdeologyType =
  | 'Cultural Nationalism'
  | 'Secular Progressive'
  | 'Regional Pride'
  | 'Social Justice & Welfare'
  | 'Pro-Development & Infrastructure'
  | 'Agrarian & Cooperative';

export type PartySymbolId =
  | 'lotus'
  | 'hand'
  | 'bow_arrow'
  | 'flaming_torch'
  | 'clock'
  | 'man_blowing_turha'
  | 'railway_engine'
  | 'sun_wheel'
  | 'banyan_tree'
  | 'lion_emblem'
  | 'plough'
  | 'shield_star';

export type PartyPosition =
  | 'Party President'
  | 'State President'
  | 'District President'
  | 'City President'
  | 'General Secretary'
  | 'Youth Wing Leader'
  | 'Spokesperson'
  | 'MLA'
  | 'MP'
  | 'Corporator'
  | 'Senior Leader'
  | 'Party Worker';

export type PoliticianStatus = 'active' | 'rebel' | 'resigned' | 'suspended';

export interface Party {
  id: string;
  name: string;
  shortName: string;
  symbolId: PartySymbolId;
  primaryColor: string;
  secondaryColor: string;
  ideology: IdeologyType;
  baseVoteShare: number; // % baseline across Maharashtra
  strongRegions: MaharashtraRegion[];
  treasuryCr: number; // Funds in Crores
  workersCount: number;
  volunteersCount: number;
  publicTrust: number; // 0 - 100
  isPlayerParty?: boolean;
  isIndependentGroup?: boolean;
  officesDistricts: string[];
  description: string;
}

export interface Politician {
  id: string;
  fullName: string;
  photoDataUrl?: string; // Optional user-uploaded photo or empty for procedural SVG portrait
  avatarBg: string;
  avatarSkin: string;
  avatarAttire: 'kurta_jacket' | 'saree' | 'suit' | 'kurta_scarf';
  hasGlasses?: boolean;
  hasCap?: boolean;
  partyId: string;
  position: PartyPosition;
  district: string;
  constituencyId: string; // Assembly or Ward or Lok Sabha reference
  popularity: number; // 1 - 100
  experience: number; // Years / 1 - 100 scale
  leadership: number; // 1 - 100
  publicImage: number; // 1 - 100
  campaignStrength: number; // 1 - 100
  loyalty: number; // 1 - 100
  localInfluence: number; // 1 - 100
  cabinetExperience: number; // 0 - 100
  relationshipWithPlayer: number; // -100 to 100
  status: PoliticianStatus;
  isCustom?: boolean;
  previousWins: number;
  bio: string;
}

export type CivicIssue =
  | 'Water Supply'
  | 'Roads'
  | 'Garbage Management'
  | 'Drainage'
  | 'Housing'
  | 'Public Transport'
  | 'Employment'
  | 'Agriculture'
  | 'Healthcare';

export interface Constituency {
  id: string;
  number: number;
  name: string;
  electionType: ElectionType;
  district: string;
  region: MaharashtraRegion;
  lokSabhaId?: string;
  totalVoters: number;
  baseTurnoutPct: number;
  incumbentPartyId: string;
  partyStrengths: Record<string, number>; // Base relative score per partyId
  keyIssue: CivicIssue;
  isUrban: boolean;
  campaignBoostByParty: Record<string, number>;
}

export interface AllianceAgreement {
  id: string;
  name: string;
  electionType: ElectionType;
  partnerPartyIds: string[];
  seatAllocation: Record<string, string[]>; // partyId -> constituencyIds[]
  friendlyContestSeats: string[];
  cmCandidatePartyId?: string;
  deputyCmParties: string[];
  promisedMinistriesCount: Record<string, number>;
  commonStrategy: string;
  postElectionTerms: string;
  stability: number; // 0 - 100
  active: boolean;
}

export interface AllianceNegotiationState {
  targetPartyId: string;
  electionType: ElectionType;
  requestedSeatsByTarget: number;
  offeredSeatsToTarget: number;
  demandsDeputyCm: boolean;
  offeredDeputyCm: boolean;
  demandsCmPost: boolean;
  offeredCmPost: boolean;
  demandedMinistries: number;
  offeredMinistries: number;
  specificSeatsDemanded: string[];
  allowFriendlyContests: boolean;
  patience: number; // 0 - 100
  status: 'negotiating' | 'accepted' | 'collapsed';
  lastMessage: string;
}

export type TicketDecisionResult = {
  constituencyId: string;
  assignedPoliticianId: string;
  displacedPoliticianId?: string;
  reactionType: 'boost' | 'neutral' | 'dissatisfaction' | 'rebellion' | 'resignation' | 'party_switch';
  message: string;
};

export type CampaignActionType =
  | 'public_rally'
  | 'roadshow'
  | 'door_to_door'
  | 'press_conference'
  | 'public_speech'
  | 'manifesto_launch'
  | 'social_media'
  | 'party_meeting'
  | 'candidate_intro'
  | 'local_promise'
  | 'debate';

export interface CampaignLogEntry {
  id: string;
  day: number;
  electionType: ElectionType;
  actionType: CampaignActionType;
  targetLabel: string;
  costCr: number;
  impactSummary: string;
}

export type CountingStatus = 'LIVE' | 'LEADING' | 'WON' | 'LOST' | 'COUNTING COMPLETED';

export interface CandidateCountingRecord {
  candidateId: string;
  candidateName: string;
  partyId: string;
  isRebel?: boolean;
  isIndependent?: boolean;
  roundVotes: number[]; // length = 20, votes added per round
  cumulativeVotes: number;
  votePct: number;
  status: 'LEADING' | 'TRAILING' | 'WON' | 'LOST';
}

export interface ConstituencyCountingState {
  constituencyId: string;
  name: string;
  district: string;
  region: MaharashtraRegion;
  totalValidBallots: number;
  currentRound: number; // 0 to 20
  totalRounds: number; // 20
  candidates: CandidateCountingRecord[];
  leadingPartyId: string;
  leadingCandidateName: string;
  runnerUpVotes: number;
  margin: number;
  completed: boolean;
  declaredWinnerPartyId?: string;
  declaredWinnerName?: string;
}

export interface LiveElectionState {
  electionType: ElectionType;
  totalSeats: number;
  majorityMark: number;
  isRunning: boolean;
  isPaused: boolean;
  completed: boolean;
  speedMultiplier: 1 | 5 | 20;
  globalRound: number;
  constituencies: Record<string, ConstituencyCountingState>;
  seatTally: Record<string, { leading: number; won: number }>;
  voteTally: Record<string, number>;
  lastLeadChangeHeadline: string;
}

export type MinistryRank = 'Chief Minister' | 'Deputy Chief Minister' | 'Cabinet Minister' | 'Minister of State';

export interface MinistryPortfolio {
  id: string;
  name: string;
  rank: 'Cabinet' | 'MoS';
  importance: number; // 1 - 10
  ministerId?: string;
  ministerPerformance: number; // 0 - 100
  budgetAllocatedCr: number;
}

export interface AssemblyEvent {
  id: string;
  title: string;
  description: string;
  ministryId: string;
  resolved: boolean;
  options: {
    label: string;
    trustDelta: number;
    budgetDeltaCr: number;
    stabilityDelta: number;
    outcomeText: string;
  }[];
}

export interface GovernmentState {
  formed: boolean;
  rulingCoalitionPartyIds: string[];
  outsideSupportPartyIds: string[];
  chiefMinisterId?: string;
  deputyCmIds: string[];
  governorInvitedPartyId?: string;
  floorTestPassed: boolean;
  floorTestVotesFor: number;
  floorTestVotesAgainst: number;
  stability: number; // 0 - 100
  publicSatisfaction: number; // 0 - 100
  stateBudgetCr: number;
  ministries: MinistryPortfolio[];
  activeAssemblyEvents: AssemblyEvent[];
}

export interface StandingCommitteeAllocation {
  partyId: string;
  seats: number;
}

export interface MunicipalGovernmentState {
  formed: boolean;
  totalWards: number;
  majorityMark: number;
  mayorId?: string;
  deputyMayorId?: string;
  rulingPartyIds: string[];
  municipalCommissionerName: string;
  corporatorVoteFor: number;
  corporatorVoteAgainst: number;
  standingCommittee: StandingCommitteeAllocation[];
  municipalBudgetCr: number;
  civicScores: Record<CivicIssue, number>;
}

export interface ManifestoState {
  title: string;
  priorities: Record<CivicIssue, number>; // 1 - 10 slider
  keyPromises: string[];
  published: boolean;
}

export interface NewsItem {
  id: string;
  day: number;
  category: 'BREAKING' | 'ALLIANCE' | 'CAMPAIGN' | 'COUNTING' | 'GOVERNMENT' | 'PARTY';
  headline: string;
  summary: string;
  isFictionalDisclaimer: boolean;
}

export interface PartyEvent {
  id: string;
  day: number;
  title: string;
  description: string;
  category: 'faction_dispute' | 'defection' | 'rebellion' | 'leadership_challenge' | 'merger' | 'expansion';
  resolved: boolean;
  choices: {
    label: string;
    trustDelta: number;
    treasuryDelta: number;
    loyaltyDelta: number;
    outcome: string;
  }[];
}

export interface ElectionHistoryEntry {
  id: string;
  cycleNumber: number;
  year: number;
  electionType: ElectionType;
  totalSeats: number;
  seatResults: Record<string, number>;
  voteSharePct: Record<string, number>;
  winnerPartyId: string;
  allianceName?: string;
  chiefMinisterName?: string;
  mayorName?: string;
  summary: string;
}

export type WorldZone = 'mumbai_city' | 'party_hq_interior' | 'living_bungalow_interior';

export interface InteractiveTargetInfo {
  id: string;
  label: string;
  subtitle: string;
  actionType:
    | 'enter_hq'
    | 'exit_hq'
    | 'enter_bungalow'
    | 'exit_bungalow'
    | 'open_party'
    | 'open_alliance'
    | 'open_campaign'
    | 'open_counting'
    | 'open_government'
    | 'open_bmc'
    | 'open_manifesto'
    | 'open_comms'
    | 'talk_npc'
    | 'talk_visiting_leader'
    | 'toggle_vehicle'
    | 'manage_protest';
  npcId?: string;
  roomName?: string;
}

export type ProtestLocationId = 'vidhan_bhavan' | 'mantralaya' | 'bmc' | 'party_hq';
export type PoliceOrderType = 'none' | 'cordon' | 'dialogue' | 'lathi_charge' | 'military_protection';

export interface ActiveProtestState {
  active: boolean;
  location: ProtestLocationId;
  title: string;
  reason: string;
  crowdCount: number;
  policeCalled: boolean;
  currentOrder: PoliceOrderType;
  startedDay: number;
  againstPlayer?: boolean;
  surroundCar?: boolean;
  militaryCalled?: boolean;
}

export type CriminalOffenseType = 'car_accident' | 'street_assault' | 'excessive_force';

export interface CriminalCaseState {
  active: boolean;
  offenseType: CriminalOffenseType;
  title: string;
  description: string;
  day: number;
  protestLocation: ProtestLocationId;
  pressureLevel: number; // 0 - 100
  resignationDemanded: boolean;
  forcedResigned: boolean;
  resignedSummary?: string;
}

export interface PublicOrderRecord {
  id: string;
  day: number;
  title: string;
  decision: 'lathi_charge' | 'cordon' | 'dialogue' | 'military_protection';
  nextElectionImpact: number;
  trustDelta: number;
  summary: string;
}

export interface CandidateSolutionOption {
  id: string;
  label: string;
  description: string;
  costCr: number;
  loyaltyDelta: number;
  trustDelta: number;
  acceptProbability: number;
}

export interface CandidateGrievanceMessage {
  id: string;
  day: number;
  politicianId: string;
  senderName: string;
  senderPosition: string;
  district: string;
  subject: string;
  messageText: string;
  triggerReason: string;
  status: 'unread' | 'resolved_stayed' | 'rejected_defected';
  resolutionSummary?: string;
  defectedToPartyId?: string;
  options: CandidateSolutionOption[];
}

export type SocialAuthorType = 'player_party' | 'citizen' | 'journalist' | 'rival_party' | 'defector';

export interface SocialPost {
  id: string;
  day: number;
  authorName: string;
  handle: string;
  authorType: SocialAuthorType;
  partyId?: string;
  content: string;
  hashtags: string[];
  likes: number;
  reposts: number;
  replies: number;
  likedByPlayer?: boolean;
  repostedByPlayer?: boolean;
  sentiment: 'positive' | 'neutral' | 'critical';
}

export interface PartySplitRecord {
  id: string;
  day: number;
  originalPartyId: string;
  newPartyId: string;
  newPartyName: string;
  newPartyShortName: string;
  rebelLeaderName: string;
  defectedCount: number;
  summary: string;
}

export interface VisitingLeaderState {
  politicianId: string;
  status: 'arriving' | 'arrived';
  topic: string;
}

export type InfrastructureProjectId =
  | 'metro_corridor'
  | 'coastal_road'
  | 'sea_link'
  | 'civic_hospital'
  | 'water_solar_grid'
  | 'it_industrial_hub';

export type InfrastructureProjectStatus = 'planned' | 'under_construction' | 'completed';

export interface InfrastructureProject {
  id: InfrastructureProjectId;
  name: string;
  category:
    | 'Transit & Rail'
    | 'Expressways & Bridges'
    | 'Healthcare & Civic'
    | 'Water & Clean Energy'
    | 'Industry & Jobs';
  districtFocus: string;
  regionFocus: MaharashtraRegion;
  stateCostCr: number;
  partyCoFundCr: number;
  civicIssueBoost: CivicIssue;
  issueBoostAmount: number;
  regionalSwingBoost: number;
  trustBoost: number;
  status: InfrastructureProjectStatus;
  progressPct: number;
  startedDay?: number;
  completedDay?: number;
  description: string;
}

export interface PoachedWinnerRecord {
  id: string;
  day: number;
  electionType: ElectionType;
  constituencyId: string;
  constituencyName: string;
  politicianId: string;
  politicianName: string;
  fromPartyId: string;
  toPartyId: string;
  costCr: number;
  promisedCabinetPost: boolean;
}

export type LoanPackageId = 'coop_campaign' | 'maharashtra_bond' | 'mega_credit';

export interface PartyLoan {
  id: string;
  packageId: LoanPackageId;
  lenderName: string;
  principalCr: number;
  interestRatePct: number;
  totalRepayableCr: number;
  remainingCr: number;
  dailyInstallmentCr: number;
  takenDay: number;
  daysRemaining: number;
  status: 'active' | 'repaid';
}

export type InternalVotePositionId =
  | 'chief_minister'
  | 'deputy_cm'
  | 'bmc_mayor'
  | 'bmc_deputy_mayor'
  | 'state_president'
  | 'legislative_leader';

export interface InternalVoteNomineeResult {
  politicianId: string;
  politicianName: string;
  partyId: string;
  partyShortName: string;
  votes: number;
  votePct: number;
  isWinner: boolean;
  partyBreakdown: { partyId: string; partyShortName: string; votes: number }[];
}

export interface InternalPositionVoteResult {
  id: string;
  day: number;
  positionId: InternalVotePositionId;
  positionLabel: string;
  scope: 'solo_majority' | 'coalition_alliance' | 'party_internal';
  participatingPartyIds: string[];
  totalVoters: number;
  endorsedPoliticianId?: string;
  winnerPoliticianId: string;
  winnerName: string;
  winnerPartyId: string;
  nominees: InternalVoteNomineeResult[];
  summary: string;
}

export interface GameState {
  started: boolean;
  cycleYear: number;
  day: number;
  activeElectionType: ElectionType;
  phase: 'party_building' | 'alliance_tickets' | 'campaigning' | 'counting' | 'governance';
  campaignDaysRemaining: number;
  bmcWardCount: number;
  playerPartyId: string;
  parties: Record<string, Party>;
  politicians: Record<string, Politician>;
  constituencies: {
    vidhan_sabha: Constituency[];
    lok_sabha: Constituency[];
    bmc: Constituency[];
  };
  tickets: {
    vidhan_sabha: Record<string, string>; // constituencyId -> politicianId (for player party)
    lok_sabha: Record<string, string>;
    bmc: Record<string, string>;
  };
  allPartyTickets: {
    vidhan_sabha: Record<string, Record<string, string>>; // constituencyId -> partyId -> politicianId
    lok_sabha: Record<string, Record<string, string>>;
    bmc: Record<string, Record<string, string>>;
  };
  supportedIndependents: Record<string, string>; // constituencyId -> politicianId
  alliances: AllianceAgreement[];
  activeNegotiation: AllianceNegotiationState | null;
  campaignLogs: CampaignLogEntry[];
  liveElection: LiveElectionState | null;
  stateGovernment: GovernmentState;
  municipalGovernment: MunicipalGovernmentState;
  manifesto: ManifestoState;
  news: NewsItem[];
  partyEvents: PartyEvent[];
  electionHistory: ElectionHistoryEntry[];
  protest: ActiveProtestState | null;
  nextElectionSwingPenalty: number;
  publicOrderHistory: PublicOrderRecord[];
  candidateMessages: CandidateGrievanceMessage[];
  socialFeed: SocialPost[];
  criminalCase: CriminalCaseState | null;
  criminalHistory: CriminalCaseState[];
  partySplits: PartySplitRecord[];
  visitingLeader: VisitingLeaderState | null;
  infrastructureProjects: InfrastructureProject[];
  poachedWinners: PoachedWinnerRecord[];
  loans: PartyLoan[];
  internalVoteHistory: InternalPositionVoteResult[];
  worldZone: WorldZone;
}

export interface SaveSlotMetadata {
  slotId: string;
  slotName: string;
  partyName: string;
  partyColor: string;
  cycleYear: number;
  day: number;
  phase: string;
  savedAt: string;
  isAutosave?: boolean;
}
