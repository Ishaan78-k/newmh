import {
  CivicIssue,
  Constituency,
  MaharashtraRegion,
  MinistryPortfolio,
  Party,
  Politician,
  ReservedCategory,
} from '../types/game';

const RESERVED_CYCLE: ReservedCategory[] = ['General', 'General', 'OBC', 'Women', 'SC', 'General', 'ST', 'Women'];

function pickReservedCategory(index: number, isTribalDistrict = false): ReservedCategory {
  if (isTribalDistrict && index % 3 === 0) return 'ST';
  return RESERVED_CYCLE[index % RESERVED_CYCLE.length];
}

export interface DistrictSpec {
  name: string;
  region: MaharashtraRegion;
  assemblySeats: number;
  seatNames: string[];
  urbanBias: number; // 0 to 1
  strongParties: string[];
}

export const MAHARASHTRA_DISTRICTS: DistrictSpec[] = [
  // Mumbai (36)
  {
    name: 'Mumbai City',
    region: 'Mumbai',
    assemblySeats: 10,
    urbanBias: 1,
    strongParties: ['ss_ubt', 'bjp', 'shs', 'inc'],
    seatNames: [
      'Dharavi', 'Sion Koliwada', 'Wadala', 'Mahim', 'Worli',
      'Shivadi', 'Byculla', 'Malabar Hill', 'Mumbadevi', 'Colaba',
    ],
  },
  {
    name: 'Mumbai Suburban',
    region: 'Mumbai',
    assemblySeats: 26,
    urbanBias: 1,
    strongParties: ['bjp', 'ss_ubt', 'shs', 'inc', 'mns'],
    seatNames: [
      'Borivali', 'Dahisar', 'Magathane', 'Mulund', 'Vikhroli', 'Bhandup West',
      'Jogeshwari East', 'Dindoshi', 'Kandivali East', 'Charkop', 'Malad West',
      'Goregaon', 'Versova', 'Andheri West', 'Andheri East', 'Vile Parle',
      'Chandivali', 'Ghatkopar West', 'Ghatkopar East', 'Mankhurd Shivaji Nagar',
      'Anushakti Nagar', 'Chembur', 'Kurla', 'Kalina', 'Vandre East', 'Vandre West',
    ],
  },
  // Konkan (39)
  {
    name: 'Thane',
    region: 'Konkan',
    assemblySeats: 18,
    urbanBias: 0.85,
    strongParties: ['shs', 'bjp', 'ss_ubt', 'ncp_sp', 'mns'],
    seatNames: [
      'Bhiwandi Rural', 'Shahapur', 'Bhiwandi West', 'Bhiwandi East', 'Kalyan West',
      'Murbad', 'Ambernath', 'Ulhasnagar', 'Kalyan East', 'Dombivali',
      'Kalyan Rural', 'Mira Bhayandar', 'Ovala-Majiwada', 'Kopri-Pachpakhadi',
      'Thane', 'Mumbra-Kalwa', 'Airoli', 'Belapur',
    ],
  },
  {
    name: 'Palghar',
    region: 'Konkan',
    assemblySeats: 6,
    urbanBias: 0.4,
    strongParties: ['shs', 'bjp', 'ss_ubt', 'vba'],
    seatNames: ['Dahanu', 'Vikramgad', 'Palghar', 'Boisar', 'Nalasopara', 'Vasai'],
  },
  {
    name: 'Raigad',
    region: 'Konkan',
    assemblySeats: 7,
    urbanBias: 0.45,
    strongParties: ['shs', 'ncp', 'ss_ubt', 'bjp'],
    seatNames: ['Panvel', 'Karjat', 'Uran', 'Pen', 'Alibag', 'Shrivardhan', 'Mahad'],
  },
  {
    name: 'Ratnagiri',
    region: 'Konkan',
    assemblySeats: 5,
    urbanBias: 0.25,
    strongParties: ['shs', 'ss_ubt', 'ncp_sp', 'bjp'],
    seatNames: ['Dapoli', 'Guhagar', 'Chiplun', 'Ratnagiri', 'Rajapur'],
  },
  {
    name: 'Sindhudurg',
    region: 'Konkan',
    assemblySeats: 3,
    urbanBias: 0.2,
    strongParties: ['bjp', 'shs', 'ss_ubt'],
    seatNames: ['Kankavli', 'Kudal', 'Sawantwadi'],
  },
  // Western Maharashtra (70)
  {
    name: 'Pune',
    region: 'Western Maharashtra',
    assemblySeats: 21,
    urbanBias: 0.65,
    strongParties: ['bjp', 'ncp', 'ncp_sp', 'inc', 'ss_ubt'],
    seatNames: [
      'Junnar', 'Ambegaon', 'Khed Alandi', 'Shirur', 'Daund', 'Indapur', 'Baramati',
      'Purandar', 'Bhor', 'Maval', 'Chinchwad', 'Pimpri', 'Bhosari', 'Vadgaon Sheri',
      'Shivajinagar', 'Kothrud', 'Khadakwasla', 'Parvati', 'Hadapsar', 'Pune Cantonment', 'Kasba Peth',
    ],
  },
  {
    name: 'Satara',
    region: 'Western Maharashtra',
    assemblySeats: 8,
    urbanBias: 0.25,
    strongParties: ['ncp_sp', 'bjp', 'shs', 'ncp'],
    seatNames: ['Phaltan', 'Wai', 'Koregaon', 'Man', 'Karad North', 'Karad South', 'Patan', 'Satara'],
  },
  {
    name: 'Sangli',
    region: 'Western Maharashtra',
    assemblySeats: 8,
    urbanBias: 0.35,
    strongParties: ['ncp_sp', 'inc', 'bjp', 'shs'],
    seatNames: ['Miraj', 'Sangli', 'Islampur', 'Shirala', 'Palus-Kadegaon', 'Khanapur', 'Tasgaon-Kavathe Mahankal', 'Jat'],
  },
  {
    name: 'Solapur',
    region: 'Western Maharashtra',
    assemblySeats: 11,
    urbanBias: 0.35,
    strongParties: ['bjp', 'ncp_sp', 'inc', 'ncp'],
    seatNames: [
      'Karmala', 'Madha', 'Barshi', 'Mohol', 'Solapur City North', 'Solapur City Central',
      'Akkalkot', 'Solapur South', 'Pandharpur', 'Sangola', 'Malshiras',
    ],
  },
  {
    name: 'Kolhapur',
    region: 'Western Maharashtra',
    assemblySeats: 10,
    urbanBias: 0.4,
    strongParties: ['inc', 'ncp', 'shs', 'bjp', 'ss_ubt'],
    seatNames: [
      'Chandgad', 'Radhanagari', 'Kagal', 'Kolhapur South', 'Karvir',
      'Kolhapur North', 'Shahuwadi', 'Hatkanangle', 'Ichalkaranji', 'Shirol',
    ],
  },
  {
    name: 'Ahmednagar',
    region: 'Western Maharashtra',
    assemblySeats: 12,
    urbanBias: 0.3,
    strongParties: ['bjp', 'ncp_sp', 'inc', 'ncp', 'shs'],
    seatNames: [
      'Akole', 'Sangamner', 'Shirdi', 'Kopargaon', 'Shrirampur', 'Nevasa',
      'Shevgaon', 'Rahuri', 'Parner', 'Ahmednagar City', 'Shrigonda', 'Karjat Jamkhed',
    ],
  },
  // North Maharashtra (35)
  {
    name: 'Nashik',
    region: 'North Maharashtra',
    assemblySeats: 15,
    urbanBias: 0.45,
    strongParties: ['bjp', 'ncp', 'shs', 'ss_ubt', 'ncp_sp'],
    seatNames: [
      'Nandgaon', 'Malegaon Central', 'Malegaon Outer', 'Baglan', 'Kalwan',
      'Chandwad', 'Yevla', 'Sinnar', 'Niphad', 'Dindori', 'Nashik East',
      'Nashik Central', 'Nashik West', 'Deolali', 'Igatpuri',
    ],
  },
  {
    name: 'Dhule',
    region: 'North Maharashtra',
    assemblySeats: 5,
    urbanBias: 0.3,
    strongParties: ['bjp', 'inc', 'shs'],
    seatNames: ['Sakri', 'Dhule Rural', 'Dhule City', 'Sindkheda', 'Shirpur'],
  },
  {
    name: 'Nandurbar',
    region: 'North Maharashtra',
    assemblySeats: 4,
    urbanBias: 0.2,
    strongParties: ['inc', 'bjp', 'shs'],
    seatNames: ['Akkalkuwa', 'Shahada', 'Nandurbar', 'Nawapur'],
  },
  {
    name: 'Jalgaon',
    region: 'North Maharashtra',
    assemblySeats: 11,
    urbanBias: 0.35,
    strongParties: ['bjp', 'shs', 'ncp_sp', 'ss_ubt'],
    seatNames: [
      'Chopda', 'Raver', 'Bhusawal', 'Jalgaon City', 'Jalgaon Rural',
      'Amalner', 'Erandol', 'Chalisgaon', 'Pachora', 'Jamner', 'Muktainagar',
    ],
  },
  // Marathwada (46)
  {
    name: 'Chhatrapati Sambhajinagar',
    region: 'Marathwada',
    assemblySeats: 9,
    urbanBias: 0.5,
    strongParties: ['shs', 'bjp', 'ss_ubt', 'inc'],
    seatNames: [
      'Sillod', 'Kannad', 'Phulambri', 'Aurangabad Central', 'Aurangabad West',
      'Aurangabad East', 'Paithan', 'Gangapur', 'Vaijapur',
    ],
  },
  {
    name: 'Jalna',
    region: 'Marathwada',
    assemblySeats: 5,
    urbanBias: 0.25,
    strongParties: ['bjp', 'shs', 'inc', 'ncp_sp'],
    seatNames: ['Partur', 'Ghansawangi', 'Jalna', 'Badnapur', 'Bhokardan'],
  },
  {
    name: 'Parbhani',
    region: 'Marathwada',
    assemblySeats: 4,
    urbanBias: 0.3,
    strongParties: ['ss_ubt', 'ncp_sp', 'bjp', 'inc'],
    seatNames: ['Jintur', 'Parbhani', 'Gangakhed', 'Pathri'],
  },
  {
    name: 'Hingoli',
    region: 'Marathwada',
    assemblySeats: 3,
    urbanBias: 0.2,
    strongParties: ['shs', 'ss_ubt', 'bjp', 'inc'],
    seatNames: ['Basmath', 'Kalamnuri', 'Hingoli'],
  },
  {
    name: 'Nanded',
    region: 'Marathwada',
    assemblySeats: 9,
    urbanBias: 0.3,
    strongParties: ['bjp', 'inc', 'shs', 'vba'],
    seatNames: [
      'Kinwat', 'Hadgaon', 'Bhokar', 'Nanded North', 'Nanded South',
      'Loha', 'Naigaon', 'Deglur', 'Mukhed',
    ],
  },
  {
    name: 'Latur',
    region: 'Marathwada',
    assemblySeats: 6,
    urbanBias: 0.35,
    strongParties: ['inc', 'bjp', 'ncp'],
    seatNames: ['Latur Rural', 'Latur City', 'Ahmadpur', 'Udgir', 'Nilanga', 'Ausa'],
  },
  {
    name: 'Dharashiv',
    region: 'Marathwada',
    assemblySeats: 4,
    urbanBias: 0.25,
    strongParties: ['ss_ubt', 'shs', 'bjp', 'ncp_sp'],
    seatNames: ['Umarga', 'Tuljapur', 'Osmanabad', 'Paranda'],
  },
  {
    name: 'Beed',
    region: 'Marathwada',
    assemblySeats: 6,
    urbanBias: 0.25,
    strongParties: ['ncp_sp', 'ncp', 'bjp'],
    seatNames: ['Georai', 'Majalgaon', 'Beed', 'Ashti', 'Kaij', 'Parli'],
  },
  // Vidarbha (62)
  {
    name: 'Buldhana',
    region: 'Vidarbha',
    assemblySeats: 7,
    urbanBias: 0.25,
    strongParties: ['shs', 'bjp', 'inc', 'ss_ubt'],
    seatNames: ['Malkapur', 'Buldhana', 'Chikhli', 'Sindkhed Raja', 'Mehkar', 'Khamgaon', 'Jalgaon (Jamod)'],
  },
  {
    name: 'Akola',
    region: 'Vidarbha',
    assemblySeats: 5,
    urbanBias: 0.35,
    strongParties: ['bjp', 'vba', 'inc', 'ss_ubt'],
    seatNames: ['Akot', 'Balapur', 'Akola West', 'Akola East', 'Murtizapur'],
  },
  {
    name: 'Washim',
    region: 'Vidarbha',
    assemblySeats: 3,
    urbanBias: 0.2,
    strongParties: ['bjp', 'inc', 'vba'],
    seatNames: ['Risod', 'Washim', 'Karanja'],
  },
  {
    name: 'Amravati',
    region: 'Vidarbha',
    assemblySeats: 8,
    urbanBias: 0.35,
    strongParties: ['inc', 'bjp', 'vba', 'ncp_sp'],
    seatNames: ['Dhamangaon Railway', 'Badnera', 'Amravati', 'Teosa', 'Daryapur', 'Melghat', 'Achalpur', 'Morshi'],
  },
  {
    name: 'Yavatmal',
    region: 'Vidarbha',
    assemblySeats: 7,
    urbanBias: 0.25,
    strongParties: ['bjp', 'shs', 'inc', 'ss_ubt'],
    seatNames: ['Wani', 'Ralegaon', 'Yavatmal', 'Digras', 'Arni', 'Pusad', 'Umarkhed'],
  },
  {
    name: 'Wardha',
    region: 'Vidarbha',
    assemblySeats: 4,
    urbanBias: 0.3,
    strongParties: ['bjp', 'inc', 'ncp_sp'],
    seatNames: ['Arvi', 'Deoli', 'Hinganghat', 'Wardha'],
  },
  {
    name: 'Nagpur',
    region: 'Vidarbha',
    assemblySeats: 12,
    urbanBias: 0.65,
    strongParties: ['bjp', 'inc', 'ncp_sp'],
    seatNames: [
      'Katol', 'Savner', 'Hingna', 'Umred', 'Nagpur South West', 'Nagpur South',
      'Nagpur East', 'Nagpur Central', 'Nagpur West', 'Nagpur North', 'Kamthi', 'Ramtek',
    ],
  },
  {
    name: 'Bhandara',
    region: 'Vidarbha',
    assemblySeats: 3,
    urbanBias: 0.25,
    strongParties: ['inc', 'bjp', 'shs'],
    seatNames: ['Tumsar', 'Bhandara', 'Sakoli'],
  },
  {
    name: 'Gondia',
    region: 'Vidarbha',
    assemblySeats: 4,
    urbanBias: 0.25,
    strongParties: ['inc', 'bjp', 'ncp'],
    seatNames: ['Arjuni Morgaon', 'Tirora', 'Gondia', 'Amgaon'],
  },
  {
    name: 'Gadchiroli',
    region: 'Vidarbha',
    assemblySeats: 3,
    urbanBias: 0.15,
    strongParties: ['bjp', 'inc', 'ncp'],
    seatNames: ['Armori', 'Gadchiroli', 'Aheri'],
  },
  {
    name: 'Chandrapur',
    region: 'Vidarbha',
    assemblySeats: 6,
    urbanBias: 0.35,
    strongParties: ['inc', 'bjp', 'vba'],
    seatNames: ['Rajura', 'Chandrapur', 'Ballarpur', 'Bramhapuri', 'Chimur', 'Warora'],
  },
];

export interface LokSabhaSpec {
  number: number;
  name: string;
  district: string;
  region: MaharashtraRegion;
  strongParties: string[];
  isUrban: boolean;
}

export const MAHARASHTRA_LOK_SABHA: LokSabhaSpec[] = [
  { number: 1, name: 'Nandurbar', district: 'Nandurbar', region: 'North Maharashtra', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 2, name: 'Dhule', district: 'Dhule', region: 'North Maharashtra', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 3, name: 'Jalgaon', district: 'Jalgaon', region: 'North Maharashtra', strongParties: ['bjp', 'ss_ubt'], isUrban: false },
  { number: 4, name: 'Raver', district: 'Jalgaon', region: 'North Maharashtra', strongParties: ['bjp', 'ncp_sp'], isUrban: false },
  { number: 5, name: 'Buldhana', district: 'Buldhana', region: 'Vidarbha', strongParties: ['shs', 'ss_ubt'], isUrban: false },
  { number: 6, name: 'Akola', district: 'Akola', region: 'Vidarbha', strongParties: ['bjp', 'inc', 'vba'], isUrban: false },
  { number: 7, name: 'Amravati', district: 'Amravati', region: 'Vidarbha', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 8, name: 'Wardha', district: 'Wardha', region: 'Vidarbha', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 9, name: 'Ramtek', district: 'Nagpur', region: 'Vidarbha', strongParties: ['inc', 'shs'], isUrban: false },
  { number: 10, name: 'Nagpur', district: 'Nagpur', region: 'Vidarbha', strongParties: ['bjp', 'inc'], isUrban: true },
  { number: 11, name: 'Bhandara-Gondiya', district: 'Bhandara', region: 'Vidarbha', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 12, name: 'Gadchiroli-Chimur', district: 'Gadchiroli', region: 'Vidarbha', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 13, name: 'Chandrapur', district: 'Chandrapur', region: 'Vidarbha', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 14, name: 'Yavatmal-Washim', district: 'Yavatmal', region: 'Vidarbha', strongParties: ['ss_ubt', 'shs'], isUrban: false },
  { number: 15, name: 'Hingoli', district: 'Hingoli', region: 'Marathwada', strongParties: ['ss_ubt', 'shs'], isUrban: false },
  { number: 16, name: 'Nanded', district: 'Nanded', region: 'Marathwada', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 17, name: 'Parbhani', district: 'Parbhani', region: 'Marathwada', strongParties: ['ss_ubt', 'ncp'], isUrban: false },
  { number: 18, name: 'Jalna', district: 'Jalna', region: 'Marathwada', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 19, name: 'Aurangabad', district: 'Chhatrapati Sambhajinagar', region: 'Marathwada', strongParties: ['shs', 'ss_ubt'], isUrban: true },
  { number: 20, name: 'Dindori', district: 'Nashik', region: 'North Maharashtra', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 21, name: 'Nashik', district: 'Nashik', region: 'North Maharashtra', strongParties: ['ss_ubt', 'shs'], isUrban: true },
  { number: 22, name: 'Palghar', district: 'Palghar', region: 'Konkan', strongParties: ['bjp', 'ss_ubt'], isUrban: false },
  { number: 23, name: 'Bhiwandi', district: 'Thane', region: 'Konkan', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 24, name: 'Kalyan', district: 'Thane', region: 'Konkan', strongParties: ['shs', 'ss_ubt'], isUrban: true },
  { number: 25, name: 'Thane', district: 'Thane', region: 'Konkan', strongParties: ['shs', 'ss_ubt'], isUrban: true },
  { number: 26, name: 'Mumbai North', district: 'Mumbai Suburban', region: 'Mumbai', strongParties: ['bjp', 'inc'], isUrban: true },
  { number: 27, name: 'Mumbai North West', district: 'Mumbai Suburban', region: 'Mumbai', strongParties: ['shs', 'ss_ubt'], isUrban: true },
  { number: 28, name: 'Mumbai North East', district: 'Mumbai Suburban', region: 'Mumbai', strongParties: ['ss_ubt', 'bjp'], isUrban: true },
  { number: 29, name: 'Mumbai North Central', district: 'Mumbai Suburban', region: 'Mumbai', strongParties: ['inc', 'bjp'], isUrban: true },
  { number: 30, name: 'Mumbai South Central', district: 'Mumbai City', region: 'Mumbai', strongParties: ['ss_ubt', 'shs'], isUrban: true },
  { number: 31, name: 'Mumbai South', district: 'Mumbai City', region: 'Mumbai', strongParties: ['ss_ubt', 'shs'], isUrban: true },
  { number: 32, name: 'Raigad', district: 'Raigad', region: 'Konkan', strongParties: ['ncp', 'ss_ubt'], isUrban: false },
  { number: 33, name: 'Maval', district: 'Pune', region: 'Western Maharashtra', strongParties: ['shs', 'ss_ubt'], isUrban: true },
  { number: 34, name: 'Pune', district: 'Pune', region: 'Western Maharashtra', strongParties: ['bjp', 'inc'], isUrban: true },
  { number: 35, name: 'Baramati', district: 'Pune', region: 'Western Maharashtra', strongParties: ['ncp_sp', 'ncp'], isUrban: false },
  { number: 36, name: 'Shirur', district: 'Pune', region: 'Western Maharashtra', strongParties: ['ncp_sp', 'ncp'], isUrban: false },
  { number: 37, name: 'Ahmednagar', district: 'Ahmednagar', region: 'Western Maharashtra', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 38, name: 'Shirdi', district: 'Ahmednagar', region: 'Western Maharashtra', strongParties: ['ss_ubt', 'shs'], isUrban: false },
  { number: 39, name: 'Beed', district: 'Beed', region: 'Marathwada', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 40, name: 'Osmanabad', district: 'Dharashiv', region: 'Marathwada', strongParties: ['ss_ubt', 'ncp'], isUrban: false },
  { number: 41, name: 'Latur', district: 'Latur', region: 'Marathwada', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 42, name: 'Solapur', district: 'Solapur', region: 'Western Maharashtra', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 43, name: 'Madha', district: 'Solapur', region: 'Western Maharashtra', strongParties: ['ncp_sp', 'bjp'], isUrban: false },
  { number: 44, name: 'Sangli', district: 'Sangli', region: 'Western Maharashtra', strongParties: ['inc', 'bjp'], isUrban: false },
  { number: 45, name: 'Satara', district: 'Satara', region: 'Western Maharashtra', strongParties: ['bjp', 'ncp_sp'], isUrban: false },
  { number: 46, name: 'Ratnagiri-Sindhudurg', district: 'Ratnagiri', region: 'Konkan', strongParties: ['bjp', 'ss_ubt'], isUrban: false },
  { number: 47, name: 'Kolhapur', district: 'Kolhapur', region: 'Western Maharashtra', strongParties: ['inc', 'shs'], isUrban: false },
  { number: 48, name: 'Hatkanangle', district: 'Kolhapur', region: 'Western Maharashtra', strongParties: ['shs', 'ss_ubt'], isUrban: false },
];

export const BMC_LOCALITY_NAMES = [
  'Dahisar East', 'Dahisar West', 'Borivali West', 'Borivali East', 'Magathane',
  'Kandivali West', 'Charkop', 'Kandivali East', 'Malad West', 'Malad East',
  'Goregaon West', 'Goregaon East', 'Dindoshi', 'Jogeshwari East', 'Jogeshwari West',
  'Versova', 'Andheri West', 'Andheri East', 'Vile Parle West', 'Vile Parle East',
  'Santacruz West', 'Santacruz East', 'Khar West', 'Bandra West', 'Bandra East',
  'Kalina', 'Kurla West', 'Kurla East', 'Chandivali', 'Powai', 'Vikhroli West',
  'Vikhroli East', 'Bhandup West', 'Bhandup East', 'Mulund West', 'Mulund East',
  'Ghatkopar West', 'Ghatkopar East', 'Chembur West', 'Chembur East', 'Trombay',
  'Mankhurd', 'Govandi', 'Deonar', 'Sion', 'Wadala', 'Matunga', 'Dadar',
  'Mahim', 'Dharavi', 'Prabhadevi', 'Worli', 'Lower Parel', 'Parel', 'Sewri',
  'Byculla', 'Mazgaon', 'Tardeo', 'Malabar Hill', 'Girgaon', 'Kalbadevi',
  'Marine Lines', 'Fort', 'Colaba', 'Cuffe Parade',
];

export const BMC_CIVIC_ISSUES: CivicIssue[] = [
  'Water Supply',
  'Roads',
  'Garbage Management',
  'Drainage',
  'Housing',
  'Public Transport',
];

export const INITIAL_PARTIES: Party[] = [
  {
    id: 'bjp',
    name: 'Bharatiya Janata Party (Maharashtra)',
    shortName: 'BJP',
    symbolId: 'lotus',
    primaryColor: '#F97316',
    secondaryColor: '#16A34A',
    ideology: 'Cultural Nationalism',
    baseVoteShare: 26.5,
    strongRegions: ['Vidarbha', 'Mumbai', 'Western Maharashtra', 'North Maharashtra'],
    treasuryCr: 185,
    workersCount: 42000,
    volunteersCount: 18500,
    publicTrust: 64,
    officesDistricts: ['Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Pune', 'Thane', 'Nashik'],
    description: 'Major national party unit in Maharashtra with strong urban, Vidarbha, and infrastructure-led presence.',
  },
  {
    id: 'inc',
    name: 'Indian National Congress (Maharashtra)',
    shortName: 'INC',
    symbolId: 'hand',
    primaryColor: '#0EA5E9',
    secondaryColor: '#F8FAFC',
    ideology: 'Secular Progressive',
    baseVoteShare: 17.5,
    strongRegions: ['Vidarbha', 'Marathwada', 'Western Maharashtra', 'North Maharashtra'],
    treasuryCr: 130,
    workersCount: 31000,
    volunteersCount: 14000,
    publicTrust: 58,
    officesDistricts: ['Mumbai City', 'Nagpur', 'Pune', 'Latur', 'Kolhapur', 'Amravati'],
    description: 'Historic pan-Maharashtra party with deep rural, Vidarbha, and Marathwada organizational roots.',
  },
  {
    id: 'shs',
    name: 'Shiv Sena',
    shortName: 'SHS',
    symbolId: 'bow_arrow',
    primaryColor: '#EA580C',
    secondaryColor: '#FACC15',
    ideology: 'Regional Pride',
    baseVoteShare: 13.8,
    strongRegions: ['Konkan', 'Mumbai', 'Marathwada'],
    treasuryCr: 120,
    workersCount: 28000,
    volunteersCount: 12500,
    publicTrust: 56,
    officesDistricts: ['Thane', 'Mumbai City', 'Ratnagiri', 'Chhatrapati Sambhajinagar'],
    description: 'Maharashtra regional party led from Thane-Konkan with strong grassroots shakha network.',
  },
  {
    id: 'ss_ubt',
    name: 'Shiv Sena (Uddhav Balasaheb Thackeray)',
    shortName: 'SS (UBT)',
    symbolId: 'flaming_torch',
    primaryColor: '#DC2626',
    secondaryColor: '#F97316',
    ideology: 'Regional Pride',
    baseVoteShare: 14.5,
    strongRegions: ['Mumbai', 'Konkan', 'Marathwada'],
    treasuryCr: 115,
    workersCount: 30000,
    volunteersCount: 15000,
    publicTrust: 59,
    officesDistricts: ['Mumbai City', 'Mumbai Suburban', 'Ratnagiri', 'Parbhani', 'Dharashiv'],
    description: 'Mumbai-rooted regional faction emphasizing Marathi pride, civic governance, and urban mobilization.',
  },
  {
    id: 'ncp',
    name: 'Nationalist Congress Party',
    shortName: 'NCP',
    symbolId: 'clock',
    primaryColor: '#2563EB',
    secondaryColor: '#EC4899',
    ideology: 'Pro-Development & Infrastructure',
    baseVoteShare: 9.2,
    strongRegions: ['Western Maharashtra', 'Konkan', 'Marathwada'],
    treasuryCr: 105,
    workersCount: 21000,
    volunteersCount: 9500,
    publicTrust: 54,
    officesDistricts: ['Pune', 'Raigad', 'Nashik', 'Beed'],
    description: 'Western Maharashtra cooperative and administrative-focused faction with stronghold pockets.',
  },
  {
    id: 'ncp_sp',
    name: 'Nationalist Congress Party – Sharadchandra Pawar',
    shortName: 'NCP (SP)',
    symbolId: 'man_blowing_turha',
    primaryColor: '#0284C7',
    secondaryColor: '#10B981',
    ideology: 'Agrarian & Cooperative',
    baseVoteShare: 10.6,
    strongRegions: ['Western Maharashtra', 'Marathwada', 'North Maharashtra'],
    treasuryCr: 98,
    workersCount: 24000,
    volunteersCount: 11000,
    publicTrust: 58,
    officesDistricts: ['Pune', 'Satara', 'Sangli', 'Ahmednagar', 'Beed'],
    description: 'Veteran agrarian and cooperative-sector party faction with deep influence in sugar-belt districts.',
  },
  {
    id: 'mns',
    name: 'Maharashtra Navnirman Sena',
    shortName: 'MNS',
    symbolId: 'railway_engine',
    primaryColor: '#D97706',
    secondaryColor: '#1E3A8A',
    ideology: 'Regional Pride',
    baseVoteShare: 3.4,
    strongRegions: ['Mumbai', 'Konkan', 'North Maharashtra'],
    treasuryCr: 55,
    workersCount: 12000,
    volunteersCount: 7000,
    publicTrust: 49,
    officesDistricts: ['Mumbai City', 'Mumbai Suburban', 'Thane', 'Nashik', 'Pune'],
    description: 'Urban Marathi-centric party focused on Mumbai, Thane, Nashik, and Pune civic issues.',
  },
  {
    id: 'vba',
    name: 'Vanchit Bahujan Aghadi & Regional Front',
    shortName: 'VBA+',
    symbolId: 'sun_wheel',
    primaryColor: '#4F46E5',
    secondaryColor: '#E2E8F0',
    ideology: 'Social Justice & Welfare',
    baseVoteShare: 3.5,
    strongRegions: ['Vidarbha', 'Marathwada'],
    treasuryCr: 42,
    workersCount: 11000,
    volunteersCount: 6500,
    publicTrust: 50,
    officesDistricts: ['Akola', 'Amravati', 'Nanded', 'Solapur'],
    description: 'Social justice coalition with influential vote blocks across Vidarbha and Marathwada.',
  },
  {
    id: 'ind',
    name: 'Independent & Local Fronts',
    shortName: 'IND',
    symbolId: 'shield_star',
    primaryColor: '#64748B',
    secondaryColor: '#CBD5E1',
    ideology: 'Pro-Development & Infrastructure',
    baseVoteShare: 4.5,
    strongRegions: ['Western Maharashtra', 'Vidarbha', 'Marathwada'],
    treasuryCr: 30,
    workersCount: 6000,
    volunteersCount: 3000,
    publicTrust: 45,
    officesDistricts: [],
    description: 'Independent candidates, local civic fronts, and constituency rebels.',
    isIndependentGroup: true,
  },
];

export const INITIAL_POLITICIANS: Politician[] = [
  // BJP
  {
    id: 'pol_fadnavis',
    fullName: 'Devendra Fadnavis',
    avatarBg: '#FFF7ED',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'bjp',
    position: 'Senior Leader',
    district: 'Nagpur',
    constituencyId: 'vs_nagpur_south_west',
    popularity: 86,
    experience: 84,
    leadership: 88,
    publicImage: 78,
    campaignStrength: 89,
    loyalty: 95,
    localInfluence: 88,
    cabinetExperience: 92,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 5,
    bio: 'Nagpur legislator and senior state strategist focused on urban infrastructure and administration.',
  },
  {
    id: 'pol_bawankule',
    fullName: 'Chandrashekhar Bawankule',
    avatarBg: '#FFEDD5',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'bjp',
    position: 'State President',
    district: 'Nagpur',
    constituencyId: 'vs_kamthi',
    popularity: 73,
    experience: 76,
    leadership: 78,
    publicImage: 72,
    campaignStrength: 79,
    loyalty: 90,
    localInfluence: 80,
    cabinetExperience: 74,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 3,
    bio: 'Organizational state unit leader overseeing Vidarbha and statewide booth coordination.',
  },
  {
    id: 'pol_gadkari',
    fullName: 'Nitin Gadkari',
    avatarBg: '#FEF3C7',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'bjp',
    position: 'MP',
    district: 'Nagpur',
    constituencyId: 'ls_10',
    popularity: 89,
    experience: 90,
    leadership: 87,
    publicImage: 88,
    campaignStrength: 86,
    loyalty: 92,
    localInfluence: 90,
    cabinetExperience: 95,
    relationshipWithPlayer: 55,
    status: 'active',
    previousWins: 3,
    bio: 'Veteran Nagpur parliamentarian recognized for highway and transport infrastructure work.',
  },
  {
    id: 'pol_shelar',
    fullName: 'Ashish Shelar',
    avatarBg: '#FFEDD5',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'bjp',
    position: 'City President',
    district: 'Mumbai Suburban',
    constituencyId: 'vs_vandre_west',
    popularity: 74,
    experience: 72,
    leadership: 75,
    publicImage: 73,
    campaignStrength: 77,
    loyalty: 88,
    localInfluence: 78,
    cabinetExperience: 62,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 3,
    bio: 'Mumbai city unit chief coordinating municipal and Assembly strategy in western suburbs.',
  },
  {
    id: 'pol_patil_chandrakant',
    fullName: 'Chandrakant Patil',
    avatarBg: '#FFF7ED',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'bjp',
    position: 'Senior Leader',
    district: 'Pune',
    constituencyId: 'vs_kothrud',
    popularity: 71,
    experience: 80,
    leadership: 74,
    publicImage: 70,
    campaignStrength: 73,
    loyalty: 90,
    localInfluence: 76,
    cabinetExperience: 82,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 2,
    bio: 'Senior Western Maharashtra organizer representing Kothrud in Pune.',
  },
  // Shiv Sena
  {
    id: 'pol_shinde',
    fullName: 'Eknath Shinde',
    avatarBg: '#FFF7ED',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_scarf',
    hasGlasses: true,
    partyId: 'shs',
    position: 'Party President',
    district: 'Thane',
    constituencyId: 'vs_kopri_pachpakhadi',
    popularity: 84,
    experience: 82,
    leadership: 83,
    publicImage: 79,
    campaignStrength: 86,
    loyalty: 92,
    localInfluence: 94,
    cabinetExperience: 88,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Thane leader heading Shiv Sena with deep organizational hold across Konkan and MMR.',
  },
  {
    id: 'pol_shrikant',
    fullName: 'Shrikant Shinde',
    avatarBg: '#FFEDD5',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    partyId: 'shs',
    position: 'MP',
    district: 'Thane',
    constituencyId: 'ls_24',
    popularity: 76,
    experience: 66,
    leadership: 75,
    publicImage: 75,
    campaignStrength: 78,
    loyalty: 94,
    localInfluence: 82,
    cabinetExperience: 45,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 3,
    bio: 'Kalyan MP active in suburban rail, metro connectivity, and youth outreach.',
  },
  {
    id: 'pol_samant',
    fullName: 'Uday Samant',
    avatarBg: '#FEF3C7',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'shs',
    position: 'General Secretary',
    district: 'Ratnagiri',
    constituencyId: 'vs_ratnagiri',
    popularity: 73,
    experience: 74,
    leadership: 72,
    publicImage: 71,
    campaignStrength: 74,
    loyalty: 82,
    localInfluence: 84,
    cabinetExperience: 78,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Konkan MLA experienced in industries and higher education administration.',
  },
  // Shiv Sena (UBT)
  {
    id: 'pol_uddhav',
    fullName: 'Uddhav Thackeray',
    avatarBg: '#FEE2E2',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'ss_ubt',
    position: 'Party President',
    district: 'Mumbai Suburban',
    constituencyId: 'vs_vandre_east',
    popularity: 85,
    experience: 82,
    leadership: 84,
    publicImage: 81,
    campaignStrength: 84,
    loyalty: 96,
    localInfluence: 88,
    cabinetExperience: 82,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 1,
    bio: 'Head of Shiv Sena (UBT) with strong emotional and civic base in Mumbai and Konkan.',
  },
  {
    id: 'pol_aaditya',
    fullName: 'Aaditya Thackeray',
    avatarBg: '#FEF2F2',
    avatarSkin: '#E0B899',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'ss_ubt',
    position: 'Youth Wing Leader',
    district: 'Mumbai City',
    constituencyId: 'vs_worli',
    popularity: 79,
    experience: 64,
    leadership: 78,
    publicImage: 80,
    campaignStrength: 81,
    loyalty: 98,
    localInfluence: 80,
    cabinetExperience: 68,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 2,
    bio: 'Worli MLA leading youth, urban environment, and tourism policy initiatives.',
  },
  {
    id: 'pol_raut',
    fullName: 'Sanjay Raut',
    avatarBg: '#FEE2E2',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_scarf',
    hasGlasses: true,
    partyId: 'ss_ubt',
    position: 'Spokesperson',
    district: 'Mumbai Suburban',
    constituencyId: 'vs_bhandup_west',
    popularity: 74,
    experience: 84,
    leadership: 72,
    publicImage: 65,
    campaignStrength: 80,
    loyalty: 95,
    localInfluence: 72,
    cabinetExperience: 40,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Chief party spokesperson and media strategist for Shiv Sena (UBT).',
  },
  // INC
  {
    id: 'pol_patole',
    fullName: 'Nana Patole',
    avatarBg: '#E0F2FE',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'inc',
    position: 'State President',
    district: 'Bhandara',
    constituencyId: 'vs_sakoli',
    popularity: 76,
    experience: 80,
    leadership: 76,
    publicImage: 74,
    campaignStrength: 78,
    loyalty: 86,
    localInfluence: 84,
    cabinetExperience: 72,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Vidarbha leader and state party chief focusing on agrarian and OBC outreach.',
  },
  {
    id: 'pol_thorat',
    fullName: 'Balasaheb Thorat',
    avatarBg: '#BAE6FD',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'inc',
    position: 'Senior Leader',
    district: 'Ahmednagar',
    constituencyId: 'vs_sangamner',
    popularity: 77,
    experience: 88,
    leadership: 79,
    publicImage: 80,
    campaignStrength: 75,
    loyalty: 90,
    localInfluence: 86,
    cabinetExperience: 86,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 8,
    bio: 'Veteran Sangamner legislator with extensive revenue and agriculture ministry experience.',
  },
  {
    id: 'pol_chavan',
    fullName: 'Prithviraj Chavan',
    avatarBg: '#E0F2FE',
    avatarSkin: '#D4A373',
    avatarAttire: 'suit',
    hasGlasses: true,
    partyId: 'inc',
    position: 'Senior Leader',
    district: 'Satara',
    constituencyId: 'vs_karad_south',
    popularity: 75,
    experience: 89,
    leadership: 78,
    publicImage: 82,
    campaignStrength: 72,
    loyalty: 88,
    localInfluence: 78,
    cabinetExperience: 92,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 3,
    bio: 'Former administrator and Karad South leader noted for clean governance image.',
  },
  {
    id: 'pol_gaikwad',
    fullName: 'Varsha Gaikwad',
    avatarBg: '#E0F2FE',
    avatarSkin: '#B87A4B',
    avatarAttire: 'saree',
    partyId: 'inc',
    position: 'City President',
    district: 'Mumbai City',
    constituencyId: 'ls_29',
    popularity: 75,
    experience: 74,
    leadership: 74,
    publicImage: 76,
    campaignStrength: 76,
    loyalty: 89,
    localInfluence: 80,
    cabinetExperience: 74,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Mumbai Congress chief and North Central MP with strong Dharavi grassroots support.',
  },
  // NCP
  {
    id: 'pol_ajit',
    fullName: 'Ajit Pawar',
    avatarBg: '#DBEAFE',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    partyId: 'ncp',
    position: 'Party President',
    district: 'Pune',
    constituencyId: 'vs_baramati',
    popularity: 83,
    experience: 88,
    leadership: 86,
    publicImage: 75,
    campaignStrength: 85,
    loyalty: 90,
    localInfluence: 93,
    cabinetExperience: 94,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 7,
    bio: 'Experienced finance administrator and Baramati legislator leading the NCP faction.',
  },
  {
    id: 'pol_bhujbal',
    fullName: 'Chhagan Bhujbal',
    avatarBg: '#EFF6FF',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_scarf',
    hasGlasses: true,
    partyId: 'ncp',
    position: 'Senior Leader',
    district: 'Nashik',
    constituencyId: 'vs_yevla',
    popularity: 75,
    experience: 90,
    leadership: 76,
    publicImage: 72,
    campaignStrength: 77,
    loyalty: 80,
    localInfluence: 84,
    cabinetExperience: 88,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 6,
    bio: 'Senior Nashik leader with decades of experience in PWD, Mumbai civic politics, and OBC mobilization.',
  },
  {
    id: 'pol_tatkare',
    fullName: 'Sunil Tatkare',
    avatarBg: '#DBEAFE',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'ncp',
    position: 'State President',
    district: 'Raigad',
    constituencyId: 'ls_32',
    popularity: 72,
    experience: 82,
    leadership: 75,
    publicImage: 71,
    campaignStrength: 74,
    loyalty: 88,
    localInfluence: 83,
    cabinetExperience: 80,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Raigad MP and state president steering coastal and cooperative alliances.',
  },
  // NCP (SP)
  {
    id: 'pol_sharad',
    fullName: 'Sharad Pawar',
    avatarBg: '#E0F2FE',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'ncp_sp',
    position: 'Party President',
    district: 'Pune',
    constituencyId: 'vs_baramati',
    popularity: 88,
    experience: 98,
    leadership: 95,
    publicImage: 84,
    campaignStrength: 88,
    loyalty: 98,
    localInfluence: 92,
    cabinetExperience: 98,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 10,
    bio: 'Veteran Maharashtra statesman and coalition architect guiding NCP (Sharadchandra Pawar).',
  },
  {
    id: 'pol_supriya',
    fullName: 'Supriya Sule',
    avatarBg: '#F0F9FF',
    avatarSkin: '#D4A373',
    avatarAttire: 'saree',
    partyId: 'ncp_sp',
    position: 'MP',
    district: 'Pune',
    constituencyId: 'ls_35',
    popularity: 81,
    experience: 78,
    leadership: 82,
    publicImage: 83,
    campaignStrength: 81,
    loyalty: 96,
    localInfluence: 86,
    cabinetExperience: 55,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 4,
    bio: 'Baramati MP known for parliamentary debate, rural women self-help groups, and coalition diplomacy.',
  },
  {
    id: 'pol_jayant',
    fullName: 'Jayant Patil',
    avatarBg: '#E0F2FE',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    hasGlasses: true,
    partyId: 'ncp_sp',
    position: 'State President',
    district: 'Sangli',
    constituencyId: 'vs_islampur',
    popularity: 77,
    experience: 85,
    leadership: 80,
    publicImage: 78,
    campaignStrength: 77,
    loyalty: 90,
    localInfluence: 87,
    cabinetExperience: 88,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 7,
    bio: 'Islampur MLA and state unit president with strong Sangli and finance background.',
  },
  // MNS
  {
    id: 'pol_raj',
    fullName: 'Raj Thackeray',
    avatarBg: '#FEF3C7',
    avatarSkin: '#D4A373',
    avatarAttire: 'kurta_jacket',
    partyId: 'mns',
    position: 'Party President',
    district: 'Mumbai City',
    constituencyId: 'vs_mahim',
    popularity: 80,
    experience: 78,
    leadership: 85,
    publicImage: 74,
    campaignStrength: 86,
    loyalty: 98,
    localInfluence: 82,
    cabinetExperience: 20,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 0,
    bio: 'Charismatic orator and founder of MNS with dedicated following in Mumbai, Thane, Pune, and Nashik.',
  },
  {
    id: 'pol_bala',
    fullName: 'Bala Nandgaonkar',
    avatarBg: '#FEF3C7',
    avatarSkin: '#C68B59',
    avatarAttire: 'kurta_jacket',
    partyId: 'mns',
    position: 'General Secretary',
    district: 'Mumbai City',
    constituencyId: 'vs_shivadi',
    popularity: 68,
    experience: 76,
    leadership: 71,
    publicImage: 72,
    campaignStrength: 70,
    loyalty: 95,
    localInfluence: 76,
    cabinetExperience: 45,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 3,
    bio: 'Senior Mumbai leader overseeing central Mumbai civic and legislative coordination.',
  },
  // VBA
  {
    id: 'pol_ambedkar',
    fullName: 'Prakash Ambedkar',
    avatarBg: '#E0E7FF',
    avatarSkin: '#B87A4B',
    avatarAttire: 'suit',
    hasGlasses: true,
    partyId: 'vba',
    position: 'Party President',
    district: 'Akola',
    constituencyId: 'ls_6',
    popularity: 76,
    experience: 86,
    leadership: 82,
    publicImage: 77,
    campaignStrength: 75,
    loyalty: 97,
    localInfluence: 85,
    cabinetExperience: 30,
    relationshipWithPlayer: 50,
    status: 'active',
    previousWins: 2,
    bio: 'Social justice leader and constitutional scholar with stronghold across Akola and Vidarbha.',
  },
];

export const MAHARASHTRA_MINISTRIES: Omit<MinistryPortfolio, 'ministerId'>[] = [
  { id: 'min_home', name: 'Home Affairs', rank: 'Cabinet', importance: 10, ministerPerformance: 70, budgetAllocatedCr: 18500 },
  { id: 'min_finance', name: 'Finance & Planning', rank: 'Cabinet', importance: 10, ministerPerformance: 70, budgetAllocatedCr: 24000 },
  { id: 'min_urban', name: 'Urban Development', rank: 'Cabinet', importance: 9, ministerPerformance: 70, budgetAllocatedCr: 21000 },
  { id: 'min_pwd', name: 'Public Works Department (PWD)', rank: 'Cabinet', importance: 9, ministerPerformance: 70, budgetAllocatedCr: 19500 },
  { id: 'min_revenue', name: 'Revenue', rank: 'Cabinet', importance: 9, ministerPerformance: 70, budgetAllocatedCr: 9200 },
  { id: 'min_agri', name: 'Agriculture', rank: 'Cabinet', importance: 8, ministerPerformance: 70, budgetAllocatedCr: 16800 },
  { id: 'min_water_res', name: 'Water Resources & Irrigation', rank: 'Cabinet', importance: 8, ministerPerformance: 70, budgetAllocatedCr: 15400 },
  { id: 'min_industries', name: 'Industries', rank: 'Cabinet', importance: 8, ministerPerformance: 70, budgetAllocatedCr: 12000 },
  { id: 'min_energy', name: 'Energy', rank: 'Cabinet', importance: 8, ministerPerformance: 70, budgetAllocatedCr: 14200 },
  { id: 'min_health', name: 'Public Health & Family Welfare', rank: 'Cabinet', importance: 8, ministerPerformance: 70, budgetAllocatedCr: 15600 },
  { id: 'min_school_edu', name: 'School Education', rank: 'Cabinet', importance: 7, ministerPerformance: 70, budgetAllocatedCr: 17500 },
  { id: 'min_higher_edu', name: 'Higher and Technical Education', rank: 'Cabinet', importance: 7, ministerPerformance: 70, budgetAllocatedCr: 9800 },
  { id: 'min_rural', name: 'Rural Development', rank: 'Cabinet', importance: 7, ministerPerformance: 70, budgetAllocatedCr: 14800 },
  { id: 'min_housing', name: 'Housing', rank: 'Cabinet', importance: 7, ministerPerformance: 70, budgetAllocatedCr: 11200 },
  { id: 'min_transport', name: 'Transport', rank: 'Cabinet', importance: 7, ministerPerformance: 70, budgetAllocatedCr: 10500 },
  { id: 'min_water_san', name: 'Water Supply and Sanitation', rank: 'Cabinet', importance: 6, ministerPerformance: 70, budgetAllocatedCr: 8900 },
  { id: 'min_social', name: 'Social Justice & Special Assistance', rank: 'Cabinet', importance: 6, ministerPerformance: 70, budgetAllocatedCr: 11500 },
  { id: 'min_women_child', name: 'Women and Child Development', rank: 'Cabinet', importance: 6, ministerPerformance: 70, budgetAllocatedCr: 9600 },
  { id: 'min_food', name: 'Food and Civil Supplies', rank: 'Cabinet', importance: 6, ministerPerformance: 70, budgetAllocatedCr: 7400 },
  { id: 'min_law', name: 'Law and Judiciary', rank: 'Cabinet', importance: 6, ministerPerformance: 70, budgetAllocatedCr: 4800 },
  { id: 'min_env', name: 'Environment & Climate Change', rank: 'MoS', importance: 5, ministerPerformance: 70, budgetAllocatedCr: 4200 },
  { id: 'min_tourism', name: 'Tourism', rank: 'MoS', importance: 5, ministerPerformance: 70, budgetAllocatedCr: 5100 },
];

const FIRST_NAMES_M = [
  'Prakash', 'Suresh', 'Rajesh', 'Sanjay', 'Vijay', 'Milind', 'Mahesh', 'Ravindra', 'Nitin', 'Ganesh',
  'Ashok', 'Ramesh', 'Dilip', 'Prashant', 'Amol', 'Yogesh', 'Vikram', 'Nikhil', 'Sudhir', 'Kishor',
  'Atul', 'Hemant', 'Santosh', 'Sachin', 'Omkar', 'Rohit', 'Abhijit', 'Tanaji', 'Shashikant', 'Bhausaheb',
  'Madhukar', 'Dattatray', 'Subhash', 'Harshvardhan', 'Sandeep', 'Kiran', 'Vivek', 'Pradip', 'Balasaheb', 'Narendra',
  'Shrikant', 'Raghav', 'Aniruddha', 'Vinayak', 'Gajanan', 'Mangesh', 'Chetan', 'Vaibhav', 'Suhas', 'Mandar',
  'Tushar', 'Swapnil', 'Akshay', 'Siddharth', 'Rohan', 'Pranav', 'Tejas', 'Harish', 'Deepak', 'Manoj',
  'Satish', 'Umesh', 'Girish', 'Shirish', 'Anil', 'Sunil', 'Arun', 'Mohan', 'Narayan', 'Pandurang',
  'Sambhaji', 'Shivaji', 'Rajaram', 'Vasant', 'Sharadchandra',
];

const FIRST_NAMES_F = [
  'Sunita', 'Priya', 'Snehal', 'Kavita', 'Archana', 'Meghna', 'Manisha', 'Pallavi', 'Shubhangi', 'Vandana',
  'Rohini', 'Rupali', 'Sujata', 'Neelam', 'Praniti', 'Madhuri', 'Anjali', 'Vaishali', 'Kalyani', 'Seema',
  'Ashwini', 'Nandini', 'Sonali', 'Tejaswini', 'Prajakta', 'Dipali', 'Smita', 'Shilpa', 'Swati', 'Vrushali',
  'Ujwala', 'Sangita', 'Kalpana', 'Jyoti', 'Rekha', 'Varsha', 'Shobha', 'Alka', 'Aparna', 'Chitra',
  'Devika', 'Gauri', 'Hemlata', 'Jayashree', 'Kishori', 'Lata', 'Meenakshi', 'Nirmala', 'Padma', 'Radhika',
  'Savita', 'Sulabha', 'Uma', 'Vidya', 'Yogita',
];

const MIDDLE_PATRONYMS = [
  'Rao', 'Baburao', 'Ganpat', 'Vasantrao', 'Narayan', 'Ramchandra', 'Shankar', 'Dinkar', 'Keshav', 'Govind',
  'Balkrishna', 'Madhav', 'Tukaram', 'Laxman', 'Haribhau', 'Bhimrao', 'Murlidhar', 'Vitthal', 'Yashwant', 'Sadashiv',
];

const SURNAMES = [
  'Deshmukh', 'Patil', 'Kulkarni', 'Joshi', 'Shinde', 'Pawar', 'Jadhav', 'Sawant', 'Chavan', 'More',
  'Gawde', 'Rane', 'Bhosale', 'Gaikwad', 'Kamble', 'Salunkhe', 'Mane', 'Nikam', 'Thorat', 'Kadam',
  'Wagh', 'Kale', 'Deshpande', 'Raut', 'Naik', 'Gokhale', 'Suryavanshi', 'Jagtap', 'Bhandari', 'Mhatre',
  'Kshirsagar', 'Ghodke', 'Dhumal', 'Kharade', 'Babar', 'Pisal', 'Mohite', 'Nimbalkar', 'Patwardhan', 'Apte',
  'Chitale', 'Bhave', 'Tambe', 'Dhole', 'Ingale', 'Sonawane', 'Borse', 'Ahire', 'Mahajan', 'Chaudhari',
  'Desai', 'Sardesai', 'Paranjpe', 'Phadke', 'Godbole', 'Ranade', 'Shirke', 'Mahadik', 'Tupe', 'Gunjal',
  'Borhade', 'Khedkar', 'Thakare', 'Zambre', 'Tawde', 'Palkar', 'Korgaonkar', 'Tendulkar',
];

export function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createUniquePoliticianName(
  usedNames: Set<string>,
  isFemale: boolean,
  rand: () => number
): string {
  const firstPool = isFemale ? FIRST_NAMES_F : FIRST_NAMES_M;
  for (let attempt = 0; attempt < 250; attempt++) {
    const fIdx = Math.floor(rand() * firstPool.length);
    const lIdx = Math.floor(rand() * SURNAMES.length);
    const baseName = `${firstPool[fIdx]} ${SURNAMES[lIdx]}`;
    if (!usedNames.has(baseName)) {
      usedNames.add(baseName);
      return baseName;
    }
  }
  for (let attempt = 0; attempt < 1500; attempt++) {
    const fIdx = Math.floor(rand() * firstPool.length);
    const mIdx = Math.floor(rand() * MIDDLE_PATRONYMS.length);
    const lIdx = Math.floor(rand() * SURNAMES.length);
    const fullName = `${firstPool[fIdx]} ${MIDDLE_PATRONYMS[mIdx]} ${SURNAMES[lIdx]}`;
    if (!usedNames.has(fullName)) {
      usedNames.add(fullName);
      return fullName;
    }
  }
  // Deterministic fallback guaranteed unique
  let counter = usedNames.size + 1;
  while (true) {
    const f = firstPool[counter % firstPool.length];
    const m = MIDDLE_PATRONYMS[(counter * 3) % MIDDLE_PATRONYMS.length];
    const l = SURNAMES[(counter * 7) % SURNAMES.length];
    const candidate = `${f} ${m} ${l} (${counter})`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    counter++;
  }
}

export function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function generateVidhanSabhaConstituencies(partyIds: string[]): Constituency[] {
  const rand = seededRandom(202601);
  const result: Constituency[] = [];
  let num = 1;

  for (const dist of MAHARASHTRA_DISTRICTS) {
    for (let i = 0; i < dist.seatNames.length; i++) {
      const seatName = dist.seatNames[i];
      const id = `vs_${slugifyId(seatName)}`;
      const baseStrengths: Record<string, number> = {};

      for (const pid of partyIds) {
        const strongIdx = dist.strongParties.indexOf(pid);
        let score = 14 + rand() * 16;
        if (strongIdx === 0) score += 26;
        else if (strongIdx === 1) score += 20;
        else if (strongIdx === 2) score += 14;
        else if (strongIdx === 3) score += 9;
        if (pid === 'ind') score = 8 + rand() * 14;
        baseStrengths[pid] = Math.round(score);
      }

      const incumbent = dist.strongParties[Math.floor(rand() * Math.min(2, dist.strongParties.length))] || 'bjp';
      const issues: CivicIssue[] = dist.urbanBias > 0.6
        ? ['Housing', 'Public Transport', 'Roads', 'Water Supply', 'Employment']
        : ['Agriculture', 'Water Supply', 'Roads', 'Employment', 'Healthcare'];

      result.push({
        id,
        number: num++,
        name: seatName,
        electionType: 'vidhan_sabha',
        district: dist.name,
        region: dist.region,
        reservedCategory: pickReservedCategory(
          num,
          dist.name === 'Nandurbar' || dist.name === 'Gadchiroli' || dist.name === 'Palghar'
        ),
        totalVoters: Math.round(265000 + rand() * 120000),
        baseTurnoutPct: Math.round((dist.urbanBias > 0.7 ? 52 : 64) + rand() * 12),
        incumbentPartyId: incumbent,
        partyStrengths: baseStrengths,
        keyIssue: issues[Math.floor(rand() * issues.length)],
        isUrban: dist.urbanBias > 0.5,
        campaignBoostByParty: {},
      });
    }
  }
  return result;
}

export function generateLokSabhaConstituencies(partyIds: string[]): Constituency[] {
  const rand = seededRandom(48048);
  return MAHARASHTRA_LOK_SABHA.map((spec) => {
    const baseStrengths: Record<string, number> = {};
    for (const pid of partyIds) {
      const idx = spec.strongParties.indexOf(pid);
      let score = 15 + rand() * 14;
      if (idx === 0) score += 28;
      else if (idx === 1) score += 22;
      else if (idx === 2) score += 12;
      if (pid === 'ind') score = 5 + rand() * 8;
      baseStrengths[pid] = Math.round(score);
    }

    return {
      id: `ls_${spec.number}`,
      number: spec.number,
      name: spec.name,
      electionType: 'lok_sabha',
      district: spec.district,
      region: spec.region,
      reservedCategory: pickReservedCategory(
        spec.number,
        spec.district === 'Nandurbar' || spec.district === 'Gadchiroli' || spec.district === 'Palghar'
      ),
      totalVoters: Math.round(1650000 + rand() * 450000),
      baseTurnoutPct: Math.round((spec.isUrban ? 53 : 62) + rand() * 10),
      incumbentPartyId: spec.strongParties[0],
      partyStrengths: baseStrengths,
      keyIssue: spec.isUrban ? 'Public Transport' : 'Agriculture',
      isUrban: spec.isUrban,
      campaignBoostByParty: {},
    };
  });
}

export function generateBMCWards(wardCount: number, partyIds: string[]): Constituency[] {
  const rand = seededRandom(227227 + wardCount);
  const wards: Constituency[] = [];

  for (let i = 1; i <= wardCount; i++) {
    const areaName = BMC_LOCALITY_NAMES[(i - 1) % BMC_LOCALITY_NAMES.length];
    const wardCode = `Ward ${i} · ${areaName}`;
    const isIslandCity = i > Math.floor(wardCount * 0.72);
    const strongOrder = isIslandCity
      ? ['ss_ubt', 'bjp', 'inc', 'shs', 'mns']
      : ['bjp', 'ss_ubt', 'shs', 'inc', 'mns'];

    const baseStrengths: Record<string, number> = {};
    for (const pid of partyIds) {
      const idx = strongOrder.indexOf(pid);
      let score = 12 + rand() * 14;
      if (idx === 0) score += 26;
      else if (idx === 1) score += 22;
      else if (idx === 2) score += 14;
      else if (idx === 3) score += 10;
      else if (idx === 4) score += 8;
      if (pid === 'ind') score = 7 + rand() * 10;
      baseStrengths[pid] = Math.round(score);
    }

    wards.push({
      id: `bmc_w_${i}`,
      number: i,
      name: wardCode,
      electionType: 'bmc',
      district: isIslandCity ? 'Mumbai City' : 'Mumbai Suburban',
      region: 'Mumbai',
      reservedCategory: pickReservedCategory(i),
      totalVoters: Math.round(42000 + rand() * 18000),
      baseTurnoutPct: Math.round(49 + rand() * 14),
      incumbentPartyId: strongOrder[i % 2],
      partyStrengths: baseStrengths,
      keyIssue: BMC_CIVIC_ISSUES[i % BMC_CIVIC_ISSUES.length],
      isUrban: true,
      campaignBoostByParty: {},
    });
  }

  return wards;
}

export function generateMunicipalCorpWards(partyIds: string[], count = 120): Constituency[] {
  const rand = seededRandom(410120);
  const cities: Array<{ city: string; district: string; region: MaharashtraRegion; strong: string[] }> = [
    { city: 'Pune PMC', district: 'Pune', region: 'Western Maharashtra', strong: ['bjp', 'ncp', 'ncp_sp', 'inc'] },
    { city: 'Thane TMC', district: 'Thane', region: 'Konkan', strong: ['shs', 'bjp', 'ss_ubt', 'ncp_sp'] },
    { city: 'Nagpur NMC', district: 'Nagpur', region: 'Vidarbha', strong: ['bjp', 'inc', 'ncp_sp'] },
    { city: 'Nashik NMC', district: 'Nashik', region: 'North Maharashtra', strong: ['bjp', 'shs', 'ss_ubt', 'ncp'] },
  ];
  const wards: Constituency[] = [];
  for (let i = 1; i <= count; i++) {
    const spec = cities[(i - 1) % cities.length];
    const baseStrengths: Record<string, number> = {};
    for (const pid of partyIds) {
      const idx = spec.strong.indexOf(pid);
      let score = 12 + rand() * 15;
      if (idx === 0) score += 26;
      else if (idx === 1) score += 20;
      else if (idx === 2) score += 13;
      if (pid === 'ind') score = 8 + rand() * 10;
      baseStrengths[pid] = Math.round(score);
    }
    wards.push({
      id: `mc_w_${i}`,
      number: i,
      name: `${spec.city} Ward ${Math.ceil(i / cities.length)}`,
      electionType: 'municipal_corp',
      district: spec.district,
      region: spec.region,
      reservedCategory: pickReservedCategory(i),
      totalVoters: Math.round(28000 + rand() * 14000),
      baseTurnoutPct: Math.round(52 + rand() * 14),
      incumbentPartyId: spec.strong[0],
      partyStrengths: baseStrengths,
      keyIssue: BMC_CIVIC_ISSUES[i % BMC_CIVIC_ISSUES.length],
      isUrban: true,
      campaignBoostByParty: {},
    });
  }
  return wards;
}

export function generateMunicipalCouncilWards(partyIds: string[], count = 45): Constituency[] {
  const rand = seededRandom(510045);
  const towns: Array<{ town: string; district: string; region: MaharashtraRegion; strong: string[] }> = [
    { town: 'Baramati NP', district: 'Pune', region: 'Western Maharashtra', strong: ['ncp_sp', 'ncp', 'bjp'] },
    { town: 'Satara NP', district: 'Satara', region: 'Western Maharashtra', strong: ['bjp', 'ncp_sp', 'shs'] },
    { town: 'Ratnagiri NP', district: 'Ratnagiri', region: 'Konkan', strong: ['shs', 'ss_ubt', 'bjp'] },
    { town: 'Wardha NP', district: 'Wardha', region: 'Vidarbha', strong: ['bjp', 'inc'] },
    { town: 'Latur Town NP', district: 'Latur', region: 'Marathwada', strong: ['inc', 'bjp'] },
  ];
  const wards: Constituency[] = [];
  for (let i = 1; i <= count; i++) {
    const spec = towns[(i - 1) % towns.length];
    const baseStrengths: Record<string, number> = {};
    for (const pid of partyIds) {
      const idx = spec.strong.indexOf(pid);
      let score = 14 + rand() * 16;
      if (idx === 0) score += 24;
      else if (idx === 1) score += 19;
      if (pid === 'ind') score = 10 + rand() * 12;
      baseStrengths[pid] = Math.round(score);
    }
    wards.push({
      id: `np_w_${i}`,
      number: i,
      name: `${spec.town} Ward ${Math.ceil(i / towns.length)}`,
      electionType: 'municipal_council',
      district: spec.district,
      region: spec.region,
      reservedCategory: pickReservedCategory(i),
      totalVoters: Math.round(6500 + rand() * 4500),
      baseTurnoutPct: Math.round(63 + rand() * 14),
      incumbentPartyId: spec.strong[0],
      partyStrengths: baseStrengths,
      keyIssue: BMC_CIVIC_ISSUES[i % BMC_CIVIC_ISSUES.length],
      isUrban: false,
      campaignBoostByParty: {},
    });
  }
  return wards;
}

export function generateProceduralPoliticiansForRoster(
  parties: Record<string, Party>,
  existingPoliticians: Politician[]
): Record<string, Politician> {
  const rand = seededRandom(998877);
  const map: Record<string, Politician> = {};
  const usedNames = new Set<string>();

  for (const p of existingPoliticians) {
    map[p.id] = {
      ...p,
      satisfaction: p.satisfaction ?? 72,
      trust: p.trust ?? 74,
      ambition: p.ambition ?? 64,
      corruptionRisk: p.corruptionRisk ?? 18,
      defectionProbability: p.defectionProbability ?? 8,
      houseRole: p.position === 'MP' ? 'MP' : p.position === 'Corporator' ? 'Corporator' : 'MLA',
    };
    usedNames.add(p.fullName);
  }

  const skins = ['#E0B899', '#D4A373', '#C68B59', '#B87A4B'];
  const attires: Politician['avatarAttire'][] = ['kurta_jacket', 'kurta_scarf', 'saree', 'suit'];
  const positions: Politician['position'][] = [
    'District President',
    'City President',
    'General Secretary',
    'Youth Wing Leader',
    'Spokesperson',
    'MLA',
    'MP',
    'Corporator',
  ];

  let idx = 1;
  for (const party of Object.values(parties)) {
    if (party.isIndependentGroup) continue;
    // Generate 36 unique district leaders per party (one for every Maharashtra district!)
    for (let k = 0; k < 36; k++) {
      const dist = MAHARASHTRA_DISTRICTS[(k + idx) % MAHARASHTRA_DISTRICTS.length];
      const isFemale = k % 3 === 1;
      const fullName = createUniquePoliticianName(usedNames, isFemale, rand);
      const id = `pol_gen_${party.id}_${k}`;
      const seatName = dist.seatNames[k % dist.seatNames.length];
      const pos = positions[k % positions.length];
      const houseRole: Politician['houseRole'] =
        pos === 'MP' || k % 7 === 0 ? 'MP' : pos === 'Corporator' ? 'Corporator' : 'MLA';

      map[id] = {
        id,
        fullName,
        avatarBg: '#1E293B',
        avatarSkin: skins[(idx + k) % skins.length],
        avatarAttire: isFemale ? 'saree' : attires[k % 2],
        hasGlasses: k % 4 === 0,
        partyId: party.id,
        position: pos,
        district: dist.name,
        constituencyId: `vs_${slugifyId(seatName)}`,
        popularity: Math.round(52 + rand() * 28),
        experience: Math.round(45 + rand() * 38),
        leadership: Math.round(50 + rand() * 30),
        publicImage: Math.round(55 + rand() * 28),
        campaignStrength: Math.round(52 + rand() * 30),
        loyalty: Math.round(62 + rand() * 32),
        localInfluence: Math.round(55 + rand() * 32),
        cabinetExperience: Math.round(20 + rand() * 50),
        relationshipWithPlayer: 55,
        status: 'active',
        previousWins: Math.floor(rand() * 3),
        bio: `${party.shortName} regional organizer active in ${dist.name} district.`,
        satisfaction: Math.round(58 + rand() * 32),
        trust: Math.round(60 + rand() * 30),
        ambition: Math.round(40 + rand() * 52),
        corruptionRisk: Math.round(12 + rand() * 55),
        defectionProbability: Math.round(5 + rand() * 22),
        houseRole,
      };
      idx++;
    }
  }

  return map;
}
