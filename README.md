# Maharashtra Rajniti 3D — Complete Maharashtra Political Party Simulator

**Maharashtra Rajniti 3D** is a browser-based 3D political strategy and open-world simulation game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**. You play as the **Party President / Party Chief** of either a custom-created political party or an established Maharashtra party, guiding your organization through Mumbai's 3D civic precinct, alliance negotiations, candidate selection, statewide campaigning, 20-round live vote counting, Chief Minister selection, cabinet governance, and BMC municipal politics.

> **Simulation Disclaimer:** Real Maharashtra political party names, factions, constituencies, and publicly known political leaders are included strictly as selectable characters in a fictional game world. All dialogue, alliances, campaign events, news headlines, and election outcomes are fictionalized simulations.

---

## Implemented Systems & Milestones

1. **3D Mumbai Civic District & Enterable Party Headquarters (`src/three/`)**
   - Compact Mumbai-inspired 3D world featuring **Vidhan Bhavan**, **Mantralaya**, **BMC Headquarters**, **Party Headquarters** (dynamically styled in your party's colors and emblem banner), **CSMT-inspired Railway Terminus**, **Azad Maidan Rally Ground**, **Marine Drive Promenade**, and animated **Arabian Sea** waves.
   - **Enterable 3D Party HQ Interior** with six distinct stations: Party President Office, Election War Room, Alliance Conference Room, Candidate Selection Room, Media & Manifesto Studio, and Party Worker Foyer.
   - Multi-part composite 3D human characters (`THREE.Group`), instanced palm trees & street lamps, `RoomEnvironment` PBR reflections, Software-WebGL (`SwiftShader`/`llvmpipe`) pacing guard, and `WASD` + mouse-orbit controls.

2. **Party Management & Manual Politician Creator (`src/components/PartyManagementModal.tsx`)**
   - Create a brand-new party (name, short code, SVG election symbol, colors, ideology) or take charge of BJP, INC, Shiv Sena, Shiv Sena (UBT), NCP, NCP (SP), MNS, or VBA+.
   - Appoint State President, District Presidents, City Presidents, General Secretaries, Youth Wing Leaders, Spokespersons, and open District HQ offices across all 36 Maharashtra districts.
   - Full CRUD manual politician & candidate creator with optional photo upload, district/constituency assignment, and leader stats.

3. **Maharashtra Election Datasets (`src/data/maharashtraData.ts`)**
   - **Vidhan Sabha**: All 36 Maharashtra districts totaling **288 Assembly constituencies** (Majority: **145**).
   - **Lok Sabha (Maharashtra)**: All **48 Parliamentary constituencies**.
   - **BMC Municipal Corporation**: Configurable ward count (default **227 wards**) with ward-level civic issues (Water Supply, Roads, Garbage Management, Drainage, Housing, Public Transport).

4. **Pre-Election Alliances, Tickets & Campaigns (`src/components/AllianceModal.tsx`, `src/components/CandidateCampaignModal.tsx`)**
   - Negotiate pre-election seat-sharing pacts factoring ideological compatibility, regional strength, seat quotas, CM/Deputy CM assurances, ministry berths, and friendly-contest rules (plus alliance collapse).
   - Distribute or replace tickets across every constituency; trigger candidate reactions (loyalty boost, dissatisfaction, independent rebellion, resignation, or cross-party recruitment).
   - Run 11 statewide/regional/constituency campaign actions and inspect strong/swing/weak seat projections.

5. **Live 20-Round Vote Counting Broadcast (`src/components/LiveCountingBroadcast.tsx`)**
   - Television broadcast dashboard with animated seat tally bar, majority mark indicator, party/alliance/district/constituency views, and 20-round monotonic ballot counting with lead changes and reconciled totals.

6. **CM Selection, Cabinet & BMC Mayor Governance (`src/components/GovernmentCabinetModal.tsx`)**
   - **State Government**: Governor invitation, Floor Test confidence vote, Chief Minister selection from eligible elected MLAs (separate from the Party President role), Deputy CMs, 22-portfolio Cabinet & MoS reshuffles, and Assembly floor business.
   - **Municipal Government (BMC)**: Corporator house vote to elect Mayor & Deputy Mayor, proportional Standing Committee allocation, and clear separation between Mayor (political/ceremonial) and Municipal Commissioner (executive administration).

7. **Manifesto, Fictional Newsroom, Relationships, History & Save/Load (`src/engine/storage.ts`)**
   - 9-sector Manifesto Builder, dynamic internal party events, relationship tracking, permanent multi-cycle election history, and IndexedDB/LocalStorage autosave + multi-slot manual save/JSON export.

---

## Controls

- **Move:** `W` `A` `S` `D` or Arrow Keys (`Shift` to sprint)
- **Camera:** Left-click & drag to orbit · Scroll wheel to zoom
- **Interact:** Press `E` near glowing landmark/NPC beacons, or click directly on buildings/stations
- **Menu / Pause:** `Esc`

---

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in Google Chrome or Microsoft Edge.

---

## Known Limitations

- First version focuses on a compact South Mumbai / Civic Precinct 3D zone rather than a 1:1 statewide open-world road map; other Maharashtra districts are represented through the War Room, Campaign, and District HQ systems.
- Vehicles are intentionally omitted in v1 per specification.
- Multi-round ballot counting uses weighted local simulation rather than live Election Commission feeds.
