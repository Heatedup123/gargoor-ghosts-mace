import type { Sighting, Story, Trap, TrapStatus, WaMsg } from "./types";

export const DAY = 86_400_000;
export const EAD_HOTLINE = "800555";

export const ZONES = [
  { name: "Mirfa", lat: 24.19, lng: 53.46, n: 8 },
  { name: "Marawah", lat: 24.34, lng: 53.2, n: 7 },
  { name: "Dalma", lat: 24.45, lng: 52.4, n: 6 },
  { name: "Sila", lat: 24.21, lng: 51.86, n: 5 },
  { name: "Bu Tinah", lat: 24.6, lng: 53.07, n: 4 },
] as const;

export interface Person {
  name: string;
  kind: "fisher" | "student" | "company";
  home: string;
  monthly: number;
  quarterly: number;
  yearly: number;
}

const RAW: [string, Person["kind"], string, number][] = [
  ["Khalifa Al Mansoori", "fisher", "Mirfa", 1890],
  ["Rajesh Kumar", "fisher", "Dalma", 1640],
  ["Saeed Al Mazrouei", "fisher", "Sila", 1410],
  ["Rashid Al Hameli", "fisher", "Mirfa", 1180],
  ["Abdul Rahman Kutty", "fisher", "Marawah", 1090],
  ["Sultan Al Romaithi", "fisher", "Dalma", 980],
  ["Shafiq Islam", "fisher", "Mirfa", 910],
  ["Hamad Al Muhairi", "fisher", "Sila", 860],
  ["Imran Baloch", "fisher", "Dalma", 790],
  ["Abdullah Al Mehairbi", "fisher", "Marawah", 720],
  ["Suresh Nair", "fisher", "Mirfa", 640],
  ["Dhafra Marine Supplies", "company", "Ruwais", 620],
  ["Salem Al Marar", "fisher", "Sila", 580],
  ["Faisal Al Hammadi", "fisher", "Mirfa", 510],
  ["Nasser Al Falahi", "fisher", "Dalma", 450],
  ["Ruwais Logistics Co.", "company", "Ruwais", 410],
  ["Mariam Al Dhaheri", "student", "Madinat Zayed", 380],
  ["Mohammed Al Qubaisi", "fisher", "Marawah", 340],
  ["Aisha Al Ketbi", "student", "Mirfa", 300],
  ["Omar Haddad", "student", "Ghayathi", 240],
];

export const PEOPLE: Person[] = RAW.map(([name, kind, home, monthly], i) => ({
  name,
  kind,
  home,
  monthly,
  quarterly: Math.round(monthly * (2.3 + (i % 4) * 0.22)),
  yearly: Math.round(monthly * (6.8 + (i % 5) * 0.55)),
}));

export const FISHERS = PEOPLE.filter((p) => p.kind === "fisher");

export const COMPANIES = ["Dhafra Marine Supplies", "Ruwais Logistics Co.", "Liwa Dates Cooperative"];

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 30 seeded trap reports clustered around the five Al Dhafra zones. */
export function seedTraps(now: number): Trap[] {
  const r = rng(71);
  const statuses: TrapStatus[] = ["Detected", "Detected", "Hauled", "Weighed", "Recycled", "Recycled"];
  const out: Trap[] = [];
  let i = 0;
  for (const z of ZONES) {
    for (let k = 0; k < z.n; k++) {
      const status = statuses[Math.floor(r() * statuses.length)] ?? "Detected";
      const weighed = status === "Weighed" || status === "Recycled";
      const finder = FISHERS[Math.floor(r() * FISHERS.length)]?.name ?? "Khalifa Al Mansoori";
      const daysAgo = i % 3 === 0 ? r() * 6 : i % 3 === 1 ? 7 + r() * 20 : 30 + r() * 40;
      out.push({
        id: `GG-${2100 + i}`,
        lat: +(z.lat + (r() - 0.5) * 0.15).toFixed(4),
        lng: +(z.lng + (r() - 0.5) * 0.2).toFixed(4),
        zone: z.name,
        finder,
        date: new Date(now - daysAgo * DAY).toISOString(),
        status,
        weightKg: weighed ? Math.round(9 + r() * 17) : null,
        photo: status === "Detected" ? (r() > 0.5 ? "sonar" : "seabed") : "hauled",
        method: status === "Detected" ? "fishfinder" : "hauled",
        notes: "",
        mine: false,
        queued: false,
        aiNote: null,
      });
      i++;
    }
  }
  return out;
}

export function seedSightings(now: number): Sighting[] {
  return [
    { id: "S-1", species: "dugong", count: 3, lat: 24.36, lng: 53.3, date: new Date(now - 2 * DAY).toISOString(), photo: null, by: "Abdul Rahman Kutty" },
    { id: "S-2", species: "turtle", count: 1, lat: 24.58, lng: 53.02, date: new Date(now - 4 * DAY).toISOString(), photo: null, by: "Khalifa Al Mansoori" },
    { id: "S-3", species: "dolphin", count: 6, lat: 24.3, lng: 52.55, date: new Date(now - 9 * DAY).toISOString(), photo: null, by: "Imran Baloch" },
  ];
}

export interface CleanupEvent {
  id: string;
  title: string;
  place: string;
  lat: number;
  lng: number;
  inDays: number;
  time: string;
  going: number;
  targetKg: number;
}

export const EVENTS: CleanupEvent[] = [
  { id: "E1", title: "Mirfa Corniche beach sweep", place: "Mirfa Beach", lat: 24.097, lng: 53.487, inDays: 2, time: "7:00 am", going: 34, targetKg: 150 },
  { id: "E2", title: "Dalma harbour net pull", place: "Dalma Island harbour", lat: 24.472, lng: 52.325, inDays: 5, time: "6:30 am", going: 18, targetKg: 200 },
  { id: "E3", title: "Sila shoreline cleanup", place: "Al Sila public beach", lat: 24.075, lng: 51.775, inDays: 8, time: "4:00 pm", going: 27, targetKg: 120 },
  { id: "E4", title: "Marawah boat cleanup", place: "Marawah south shore", lat: 24.275, lng: 53.29, inDays: 12, time: "6:00 am", going: 12, targetKg: 90 },
  { id: "E5", title: "Al Mughirah family beach day", place: "Al Mughirah Bay", lat: 24.066, lng: 53.36, inDays: 16, time: "4:30 pm", going: 52, targetKg: 100 },
];

export interface Challenge {
  id: string;
  icon: "beach" | "tree" | "bottle" | "net" | "eye" | "recycle" | "school" | "bag";
  title: string;
  detail: string;
  points: number;
  place: string;
  /** What the proof photo has to show; sent to the AI photo check. */
  proof: string;
  needsGps: boolean;
}

export const CHALLENGE_POOL: Challenge[] = [
  { id: "c-mirfa", icon: "beach", title: "Beach cleanup at Mirfa", detail: "Collect 5 kg of plastic from Mirfa beach.", points: 50, place: "Mirfa Beach", proof: "collected beach litter or filled rubbish bags on a beach", needsGps: true },
  { id: "c-mangrove", icon: "tree", title: "Plant a mangrove", detail: "Plant one grey mangrove seedling at a tidal flat.", points: 100, place: "Any mangrove site", proof: "a mangrove seedling being planted or freshly planted in mud", needsGps: true },
  { id: "c-plasticfree", icon: "bottle", title: "Plastic-free day", detail: "Go a full day at sea with a refillable bottle and no single-use plastic.", points: 20, place: "Anywhere", proof: "a reusable water bottle, flask or reusable food container", needsGps: false },
  { id: "c-patrol", icon: "net", title: "Net patrol, 1 hour", detail: "Spend an hour scanning for drifting nets and lines.", points: 30, place: "At sea, Al Dhafra", proof: "the sea seen from a boat, or a recovered fishing net or rope", needsGps: true },
  { id: "c-wildlife", icon: "eye", title: "Report wildlife", detail: "Photograph a dugong, turtle, dolphin or seabird from a safe distance.", points: 25, place: "Al Dhafra waters", proof: "a marine animal or seabird in the wild", needsGps: true },
  { id: "c-recycle", icon: "recycle", title: "Old rope to recycling", detail: "Drop worn rope or net at a port recycling point.", points: 35, place: "Any Al Dhafra port", proof: "used fishing rope, net or line gathered for disposal", needsGps: false },
  { id: "c-teach", icon: "school", title: "Teach one person", detail: "Show a friend or crew mate how ghost traps keep fishing.", points: 40, place: "Anywhere", proof: "people talking near boats, a dock, a classroom or fishing gear", needsGps: false },
  { id: "c-bag", icon: "bag", title: "Bring it back bag", detail: "Bring every piece of rubbish from today's trip back to port.", points: 25, place: "Your boat", proof: "a bag of rubbish on a boat or at a dock", needsGps: false },
  { id: "c-dalma", icon: "beach", title: "Dalma shoreline sweep", detail: "Fill one sack along the Dalma shoreline.", points: 50, place: "Dalma Island", proof: "collected beach litter or filled rubbish bags on a shore", needsGps: true },
  { id: "c-seagrass", icon: "eye", title: "Seagrass spotter", detail: "Photograph a healthy seagrass patch in shallow water.", points: 30, place: "Marawah shallows", proof: "seagrass or shallow clear seawater over a sandy bed", needsGps: true },
  { id: "c-hooks", icon: "net", title: "Loose line hunt", detail: "Collect loose fishing line and hooks around your mooring.", points: 30, place: "Your harbour", proof: "tangled fishing line, hooks or small net pieces", needsGps: false },
  { id: "c-trapcheck", icon: "recycle", title: "Tag your own traps", detail: "Check that each of your gargoor carries its licence tag.", points: 35, place: "Your boat", proof: "a wire fish trap, ideally with a visible tag", needsGps: false },
];

export interface QuizQ {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export const QUIZ_POOL: QuizQ[] = [
  { q: "What is a gargoor?", options: ["A dome-shaped wire fish trap", "A type of dhow sail", "A pearl diving weight", "A reef fish"], answer: 0, why: "Gargoor are dome-shaped wire traps, the most common fishing gear in the Gulf." },
  { q: "Abu Dhabi's waters hold the world's second-largest population of which animal?", options: ["Hawksbill turtles", "Dugongs", "Whale sharks", "Sea snakes"], answer: 1, why: "Around 3,000 dugongs live here, second only to Australia." },
  { q: "What do dugongs eat?", options: ["Small fish", "Jellyfish", "Seagrass", "Plankton"], answer: 2, why: "Dugongs graze on seagrass meadows, which is why shallow Al Dhafra waters matter so much." },
  { q: "What does \"ghost fishing\" mean?", options: ["Fishing at night", "Lost gear that keeps catching animals", "Fishing without a licence", "Using sonar to find fish"], answer: 1, why: "An abandoned trap keeps trapping fish, turtles and dugongs for years." },
  { q: "Bu Tinah island is part of which protected area?", options: ["Marawah Marine Biosphere Reserve", "Jebel Hafeet National Park", "Ras Al Khor", "Wadi Wurayah"], answer: 0, why: "Bu Tinah sits inside Marawah, the region's first UNESCO marine biosphere reserve." },
  { q: "Which sea turtle nests on Abu Dhabi's islands?", options: ["Leatherback", "Hawksbill", "Kemp's ridley", "Flatback"], answer: 1, why: "Hawksbills nest here; green turtles mostly come to feed." },
  { q: "When do hawksbill turtles nest in Abu Dhabi?", options: ["November to January", "March to June", "August to October", "All year"], answer: 1, why: "Nesting runs through spring into early summer, so beaches need extra care then." },
  { q: "Why do escape panels on a gargoor matter?", options: ["They make the trap float", "They let fish out if the trap is lost", "They attract more hamour", "They stop rust"], answer: 1, why: "A panel that opens lets animals escape a lost trap instead of dying inside it." },
  { q: "What is the dugong's nickname?", options: ["Sea horse", "Sea cow", "Sea wolf", "Sea camel"], answer: 1, why: "They graze slowly on seagrass, like cows in a field." },
  { q: "You find an injured turtle. What comes first?", options: ["Push it back into the sea", "Call the hotline and keep it shaded and damp", "Take it home", "Feed it bread"], answer: 1, why: "Keep it calm, shaded and damp, and call the environment hotline for a rescue team." },
  { q: "Which mangrove grows naturally in the UAE?", options: ["Red mangrove", "Grey mangrove", "Black mangrove", "Tea mangrove"], answer: 1, why: "The grey mangrove (Avicennia marina, or qurm) is the UAE's native species." },
  { q: "Carbon stored by mangroves and seagrass is called…", options: ["Green carbon", "Black carbon", "Blue carbon", "Sand carbon"], answer: 2, why: "Coastal plants lock carbon into mud for centuries: blue carbon." },
  { q: "What is a shamal?", options: ["A strong north-westerly wind", "A spring tide", "A type of net", "A coral disease"], answer: 0, why: "Shamal winds bring rough seas fast. Check the forecast before hauling." },
  { q: "Hamour is the local name for which fish?", options: ["Kingfish", "Orange-spotted grouper", "Emperor", "Rabbitfish"], answer: 1, why: "Hamour is overfished, and ghost traps on reefs make it worse." },
  { q: "Turtles often swallow plastic bags because they look like…", options: ["Seagrass", "Jellyfish", "Crabs", "Coral"], answer: 1, why: "A drifting bag looks just like a jellyfish to a turtle." },
  { q: "A dugong is a…", options: ["Fish", "Reptile", "Marine mammal", "Amphibian"], answer: 2, why: "Dugongs breathe air and nurse their calves." },
  { q: "What is the biggest threat to dugongs in the Gulf?", options: ["Sharks", "Drowning in abandoned nets and gear", "Cold water", "Seabirds"], answer: 1, why: "Dugongs must surface to breathe, so entanglement is deadly." },
  { q: "How long does a dugong calf stay with its mother?", options: ["About 2 weeks", "About 3 months", "About 18 months", "About 10 years"], answer: 2, why: "Slow breeding means every lost dugong takes years to replace." },
  { q: "Which dolphin is Abu Dhabi best known for?", options: ["Indian Ocean humpback dolphin", "Orca", "River dolphin", "Dusky dolphin"], answer: 0, why: "Abu Dhabi has one of the largest known populations of humpback dolphins." },
  { q: "Why are seagrass meadows important?", options: ["They are fish nurseries and store carbon", "They warm the sea", "They make sand", "They block boats"], answer: 0, why: "Young fish shelter there, dugongs feed there, and the meadows lock away carbon." },
  { q: "After hauling a ghost trap, where does it go?", options: ["Back in the sea", "To the dock for weighing", "To a landfill yourself", "Left on the beach"], answer: 1, why: "Dock staff weigh it, your points are confirmed, and the wire is recycled." },
  { q: "You find a ghost trap that is too heavy to haul safely. What do you do?", options: ["Cut the rope and leave it", "Mark the position and report it", "Drag it behind the boat", "Ignore it"], answer: 1, why: "A reported position lets a bigger boat or a dive team recover it safely." },
  { q: "Why should every gargoor carry its licence tag?", options: ["It makes the trap heavier", "A lost trap can be traced and returned", "It attracts fish", "It stops rust"], answer: 1, why: "A tagged trap that goes missing can be traced, recovered and handed back." },
  { q: "What should you check before going out to haul traps?", options: ["The wind and sea forecast", "The price of hamour", "The moon phase only", "Nothing, just go"], answer: 0, why: "Wind over about 17 knots makes hauling heavy gear dangerous." },
  { q: "Coral reefs are built by…", options: ["Seaweed", "Tiny animals called polyps", "Sand and waves", "Shellfish"], answer: 1, why: "Millions of coral polyps build the reef's limestone skeleton over many years." },
  { q: "What happens to coral when the sea stays too hot for too long?", options: ["It grows faster", "It bleaches and can die", "It turns into sand overnight", "Nothing"], answer: 1, why: "Heat-stressed coral loses the algae that feed it, turns white and may die." },
  { q: "How do sea turtles breathe?", options: ["Through gills", "Through their shell", "They come up for air", "They don't need to breathe"], answer: 2, why: "Turtles have lungs, so a turtle stuck in a trap or net will drown." },
  { q: "Why should old fishing line never go overboard?", options: ["It can tangle animals and lasts for centuries", "It scares the fish away", "It floats to the beach quickly", "It dissolves in a week"], answer: 0, why: "Nylon line stays in the sea for hundreds of years and tangles turtles, birds and dugongs." },
  { q: "Mangrove roots help the coast by…", options: ["Making the water salty", "Holding the mud and sheltering young fish", "Blocking the tide completely", "Warming the sea"], answer: 1, why: "The roots trap sediment, soften waves and give young fish a safe nursery." },
  { q: "You spot a dugong from your boat. What is the right thing to do?", options: ["Speed up to get closer", "Slow down and keep your distance", "Feed it", "Circle around it"], answer: 1, why: "Boat strikes injure dugongs. Slow down, give space, and log the sighting." },
];

export const REWARDS = [
  { id: "fuel", name: "Fuel Voucher", detail: "AED 100 at ADNOC marine stations", cost: 500 },
  { id: "gear", name: "Fishing Gear", detail: "Line, hooks and gloves bundle", cost: 800 },
  { id: "market", name: "Market Credit", detail: "AED 250 stall credit at the fish market", cost: 1000 },
] as const;

export const PRIZES = {
  monthly: "Fishing Rod + Reel (AED 500)",
  quarterly: "Outboard Motor",
  yearly: "Sponsored Boat",
} as const;

export const BADGES = [
  { id: "first", name: "First Catch", hint: "Verify your first trap" },
  { id: "turtle", name: "Turtle Saver", hint: "Log a turtle sighting" },
  { id: "kg100", name: "100kg Club", hint: "Haul 100 kg of ghost gear" },
  { id: "mentor", name: "Eco Mentor", hint: "Add a crew member" },
  { id: "champ", name: "Month Champion", hint: "Finish a month at #1" },
  { id: "streak", name: "Streak Master", hint: "Keep a 7-day streak" },
  { id: "ghostfree", name: "Ghost-Free Boat", hint: "Verify 10 traps" },
  { id: "helper", name: "Volunteer Hero", hint: "Log 10 volunteering hours" },
] as const;

export interface VolunteerActivity {
  id: string;
  title: string;
  host: string;
  place: string;
  when: string;
  hours: number;
  spots: number;
  about: string;
  proof: string;
  image: "cleanup" | "mangrove" | "hauled" | "seabed";
}

export const VOLUNTEERING: VolunteerActivity[] = [
  { id: "v-beach", title: "Shoreline cleanup crew", host: "Mirfa community team", place: "Mirfa Beach", when: "Saturdays, 7:00 am", hours: 3, spots: 14, about: "Walk a marked stretch of beach, sort what you collect and weigh it at the end.", proof: "people cleaning a beach or bags of collected litter", image: "cleanup" },
  { id: "v-mangrove", title: "Mangrove planting morning", host: "Al Dhafra schools network", place: "Mirfa tidal flats", when: "Every second Friday, 6:30 am", hours: 4, spots: 20, about: "Plant grey mangrove seedlings at low tide alongside students and rangers.", proof: "mangrove seedlings, planting in tidal mud, or a mangrove area", image: "mangrove" },
  { id: "v-dock", title: "Trap dismantling day", host: "Dalma fishermen's cooperative", place: "Dalma harbour", when: "Last Sunday of the month, 8:00 am", hours: 3, spots: 8, about: "Help cut down weighed ghost traps and sort the wire for recycling.", proof: "wire fish traps, cut wire mesh or people working with traps on a dock", image: "hauled" },
  { id: "v-turtle", title: "Turtle nest watch", host: "Island ranger volunteers", place: "Bu Tinah shoreline", when: "March to June, evenings", hours: 3, spots: 6, about: "Walk the beach with a ranger, log tracks and keep nesting areas clear of debris.", proof: "a sandy beach at dusk or night, turtle tracks, or a turtle", image: "seabed" },
  { id: "v-survey", title: "Dugong count helper", host: "Marine survey boat crew", place: "Marawah shallows", when: "Monthly, 6:00 am", hours: 5, spots: 4, about: "Join a survey boat as a spotter and record dugong and dolphin sightings.", proof: "open sea viewed from a boat, or a dugong or dolphin at the surface", image: "seabed" },
  { id: "v-school", title: "Classroom sea talk", host: "Madinat Zayed schools", place: "Madinat Zayed", when: "Weekdays, 10:00 am", hours: 2, spots: 10, about: "Fishermen and students explain ghost gear to younger classes with a real trap.", proof: "a classroom, a presentation, or a group listening to a speaker", image: "hauled" },
];

export const PARTNERS = [
  { name: "Dhafra Marine Supplies", place: "Ruwais", offer: "15% off rope, floats and trap tags", code: "GHOSTFREE15" },
  { name: "Mirfa Ice & Bait", place: "Mirfa port", offer: "Free ice block with every bait order", code: "MIRFAICE" },
  { name: "Dalma Boat Workshop", place: "Dalma Island", offer: "10% off engine servicing", code: "DALMA10" },
  { name: "Al Sila Fish Market Café", place: "Al Sila", offer: "Karak and breakfast for AED 5", code: "KARAK5" },
  { name: "Ruwais Logistics Co.", place: "Ruwais", offer: "Free delivery of catch to Abu Dhabi market", code: "FREEHAUL" },
];

export const AMNESTY_PORTS = [
  { name: "Mina Zayed", lat: 24.522, lng: 54.388, hours: "Open 24 hours" },
  { name: "Sila", lat: 24.08, lng: 51.77, hours: "6 am to 8 pm" },
  { name: "Taweelah", lat: 24.77, lng: 54.68, hours: "6 am to 6 pm" },
  { name: "Delma", lat: 24.472, lng: 52.325, hours: "6 am to 8 pm" },
];

export const DOCKS = ["Mirfa Port", "Dalma Harbour", "Sila Port", "Marawah Jetty"];

export const TRIPS = [
  { name: "Khalifa Al Mansoori", zone: "Mirfa", inDays: 1, plan: "Sweep of the north Mirfa reef line" },
  { name: "Rajesh Kumar", zone: "Dalma", inDays: 2, plan: "Dalma east channel, 6 marked traps" },
  { name: "Saeed Al Mazrouei", zone: "Sila", inDays: 3, plan: "Sila peninsula shallows" },
  { name: "Abdul Rahman Kutty", zone: "Marawah", inDays: 4, plan: "Marawah seagrass beds" },
  { name: "Shafiq Islam", zone: "Bu Tinah", inDays: 6, plan: "Bu Tinah outer edge with ranger escort" },
];

export function seedStories(now: number): Story[] {
  return [
    { id: "st1", author: "Khalifa Al Mansoori", caption: "Three seasons on the seabed off Mirfa. Sonar picked it up at 9 metres, and it took two of us to lift.", before: "seabed", after: "hauled", likes: 48, liked: false, date: new Date(now - 1 * DAY).toISOString() },
    { id: "st2", author: "Mariam Al Dhaheri", caption: "Our class planted 60 qurm seedlings before the tide came back in.", before: null, after: "mangrove", likes: 31, liked: false, date: new Date(now - 3 * DAY).toISOString() },
    { id: "st3", author: "Rajesh Kumar", caption: "Found on the fishfinder on the way home. Marked it and came back the next morning.", before: "sonar", after: "hauled", likes: 22, liked: false, date: new Date(now - 5 * DAY).toISOString() },
    { id: "st4", author: "Aisha Al Ketbi", caption: "Mirfa beach this Saturday: 140 kg collected by 30 of us.", before: null, after: "cleanup", likes: 19, liked: false, date: new Date(now - 6 * DAY).toISOString() },
  ];
}

export function seedWa(): WaMsg[] {
  return [
    { from: "me", text: "", time: "06:42", image: "sonar" },
    { from: "bot", text: "Got it! Sending GPS…", time: "06:42", image: null },
    { from: "bot", text: "Report *GG-2087* logged at 24.2031, 53.4410.\nBring the trap to the dock to verify & earn points. Dock hours: 6am–6pm.", time: "06:43", image: null },
    { from: "bot", text: "Verified! 18kg. +45 points added. You're #4 on the monthly leaderboard.", time: "11:15", image: null },
  ];
}

/** Fallback answers for Ghost Guide when the AI service cannot be reached. */
export const GUIDE_FAQ: { keys: string[]; a: string; actions?: string[] }[] = [
  { keys: ["report", "trap", "found"], a: "Tap the **+** button, pick how you found the trap, add a photo and your GPS, then submit. Points are confirmed once the trap is weighed at the dock.", actions: ["report"] },
  { keys: ["prize", "win", "reward this month"], a: "This month's top fisher wins a **Fishing Rod + Reel (AED 500)**. The quarter's winner gets an outboard motor and the year's winner a sponsored boat.", actions: ["leaderboard"] },
  { keys: ["most traps", "where", "hot", "near me", "top traps"], a: "The densest ghost-trap zones right now are **Mirfa** and **Marawah**. Open the map and tap *Suggest patrol route* for a path through the red zones.", actions: ["map"] },
  { keys: ["whatsapp", "link"], a: "Go to **Profile → Linked accounts** and tap WhatsApp. Enter your number, type the code, and every report and reward will also arrive on WhatsApp.", actions: ["profile"] },
  { keys: ["turtle", "injured", "dugong", "stranded", "dolphin"], a: "Keep your distance, keep the animal shaded and damp, and do not push it back to sea. Call the environment hotline on **800 555** and log a wildlife sighting so rangers get your GPS.", actions: ["hotline", "wildlife"] },
  { keys: ["earn", "points", "how do i get"], a: "Trap weigh-ins earn **2.5 points per kg**. Quizzes give 10 points per correct answer, eco challenges 20 to 100, wildlife sightings 25, and volunteering 10 per hour.", actions: ["challenges"] },
  { keys: ["redeem", "voucher", "spend"], a: "Open **Profile → Redeem points**. Fuel voucher 500, fishing gear 800, market credit 1,000. Redeeming never lowers your leaderboard score.", actions: ["profile"] },
  { keys: ["dock", "weigh", "hours"], a: "Docks weigh traps from **6am to 6pm**. Use *Request dock weigh-in* on Home to book a slot.", actions: ["dock"] },
  { keys: ["streak"], a: "Open the app and do one thing each day (quiz, report or challenge) to keep your streak. Seven days in a row earns the Streak Master badge." },
  { keys: ["quiz"], a: "Three new questions appear every day under **Challenges → Daily quiz**. Each correct answer is worth 10 points.", actions: ["challenges"] },
  { keys: ["volunteer", "hours", "certificate"], a: "The **Volunteering** section lists community activities. Sign up, check in with a photo on the day, and your hours are logged with a downloadable certificate.", actions: ["volunteer"] },
  { keys: ["amnesty", "bin", "old trap", "hand in"], a: "Amnesty bins take old or unlicensed traps with no questions asked at Mina Zayed, Sila, Taweelah and Delma.", actions: ["amnesty"] },
  { keys: ["sticker", "ghost-free", "ghost free", "discount"], a: "Verify 10 traps to earn the **Ghost-Free Boat** sticker. It unlocks partner discounts on bait, ice, rope and servicing.", actions: ["profile"] },
  { keys: ["weather", "shamal", "tide", "safe"], a: "Check the weather and tide card on Home. If a shamal warning is showing, leave hauling for a calmer day." },
  { keys: ["crew", "split", "share"], a: "Add crew by phone or email in **Profile → My crew** and set their share. Trap points are split automatically at weigh-in.", actions: ["profile"] },
  { keys: ["adopt", "company", "sponsor"], a: "Companies can adopt a recovered trap for AED 250 or 500 and get a certificate. Anyone can also sponsor a fisherman's next recovery trip.", actions: ["profile"] },
  { keys: ["secret", "spot", "fuzz", "privacy"], a: "Public maps blur every location to a 2 km grid, so nobody can read your fishing spots from a report." },
  { keys: ["offline", "signal", "no internet"], a: "Reports made without signal are saved on your phone and sent automatically when you reconnect." },
  { keys: ["refer", "invite", "friend"], a: "Share your invite link from the leaderboard. You both get 100 points when your friend verifies a first trap.", actions: ["leaderboard"] },
  { keys: ["carbon", "co2"], a: "Every kilo of wire recovered and recycled counts as about 1.8 kg of CO₂ equivalent saved. Your total is on Home." },
  { keys: ["hello", "hi", "salam", "ahlan", "marhaba"], a: "Ahlan! I'm Ghost Guide. Ask me about reporting traps, points, prizes, wildlife or volunteering." },
];
