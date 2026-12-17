export type Role = "fisher" | "student" | "company" | "public";
export type CustomAiProvider = "openai" | "anthropic" | "gemini" | "openrouter";
export type AiProvider = "builtin" | CustomAiProvider;
export interface AiSettings {
  provider: AiProvider;
  model: string;
}
export type AiRequestConfig =
  | { provider: "builtin" }
  | { provider: CustomAiProvider; model: string; apiKey: string };
export type TrapStatus = "Detected" | "Hauled" | "Weighed" | "Recycled";
export type Period = "monthly" | "quarterly" | "yearly";
export type Species = "dugong" | "turtle" | "dolphin" | "other";

export interface User {
  name: string;
  role: Role;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  license: string;
  demo: boolean;
  /** Account id for signed-in users; absent for the on-device demo. */
  uid?: string;
}

export interface Trap {
  id: string;
  lat: number;
  lng: number;
  zone: string;
  finder: string;
  date: string;
  status: TrapStatus;
  weightKg: number | null;
  photo: string | null;
  method: "fishfinder" | "hauled" | "manual";
  notes: string;
  mine: boolean;
  queued: boolean;
  aiNote: string | null;
  /** Hidden name: other people see "Anonymous" as the finder. */
  anonymous?: boolean;
}

export interface Sighting {
  id: string;
  species: Species;
  count: number;
  lat: number;
  lng: number;
  date: string;
  photo: string | null;
  by: string;
}

export interface Activity {
  id: string;
  text: string;
  pts: number;
  date: string;
  kind: "trap" | "quiz" | "challenge" | "wildlife" | "volunteer" | "redeem" | "info";
}

export interface ChatMsg {
  role: "user" | "assistant";
  text: string;
  actions: string[];
}

export interface WaMsg {
  from: "me" | "bot";
  text: string;
  time: string;
  image: string | null;
}

export interface Story {
  id: string;
  author: string;
  caption: string;
  before: string | null;
  after: string | null;
  likes: number;
  liked: boolean;
  date: string;
}

export interface CrewMember {
  id: string;
  contact: string;
  share: number;
}

export interface VolunteerLog {
  id: string;
  activityId: string;
  title: string;
  hours: number;
  date: string;
  verified: boolean;
}

/** A change made on this device that still has to reach the shared database. */
export type Op =
  | { id: string; t: "report"; trap: Trap }
  | { id: string; t: "sighting"; sighting: Sighting; zone: string }
  | { id: string; t: "hauled"; trapId: string }
  | { id: string; t: "weigh"; trapId: string; kg: number; share: number }
  | { id: string; t: "challenge"; challengeId: string }
  | { id: string; t: "volunteer"; activityId: string; verified: boolean }
  | { id: string; t: "profile"; name: string; role: Role; license?: string };

export interface BoardRow {
  name: string;
  kind: string;
  home: string;
  points: number;
  you: boolean;
}

export interface LiveQuizQ {
  q: string;
  options: string[];
  /** Sent by the server only after today's answers are in. */
  answer?: number;
  why?: string;
}

export interface WeatherReading {
  place: string;
  fetchedAt: string;
  windKt: number;
  gustKt: number | null;
  windDir: number | null;
  waveM: number | null;
  tempC: number | null;
  seaTempC: number | null;
  tideHigh: string | null;
  tideLow: string | null;
}

export interface ReportDraft {
  step: number;
  method: Trap["method"] | null;
  photo: string | null;
  verdict: { state: "ok" | "rejected" | "unchecked"; note: string } | null;
  lat: string;
  lng: string;
  notes: string;
  anonymous: boolean;
  savedAt: string;
}

export interface AppState {
  v: number;
  user: User | null;
  onboarding: "role" | "license" | "whatsapp" | "done" | "sync";
  /** Simple view: larger text and a shorter home screen. */
  easy: boolean;
  outbox: Op[];
  board: Record<Period, BoardRow[]> | null;
  liveQuiz: { title: string; questions: LiveQuizQ[] } | null;
  weather: WeatherReading[];
  draft: ReportDraft | null;
  syncedAt: string | null;
  theme: "light" | "dark";
  lang: "en" | "ar";
  ai: AiSettings;
  points: number;
  spent: number;
  bonus: { quarterly: number; yearly: number };
  base: { traps: number; kg: number };
  streak: number;
  lastActive: string;
  traps: Trap[];
  sightings: Sighting[];
  activity: Activity[];
  quiz: { date: string; answers: number[]; score: number } | null;
  challengesDone: Record<string, string>;
  eventsJoined: string[];
  redemptions: { id: string; reward: string; cost: number; code: string; date: string }[];
  crew: CrewMember[];
  sticker: "none" | "requested" | "earned";
  settings: { notifications: boolean; location: boolean };
  chat: ChatMsg[];
  wa: WaMsg[];
  stories: Story[];
  adoptions: { id: string; trapId: string; company: string; tier: number; date: string }[];
  sponsorships: { id: string; fisher: string; amount: number; date: string }[];
  volunteerJoined: string[];
  volunteerLogs: VolunteerLog[];
  dock: { id: string; trapId: string; dock: string; slot: string; done: boolean }[];
  monthWins: number;
}
