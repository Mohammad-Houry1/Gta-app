import { createContext } from "react";

// Crew photos by nickname (nicknames are unique), provided by CrewApp once signed in.
export const PhotoContext = createContext({});

export const crew = [
  {
    id: 0,
    name: "Mohamad",
    role: "You",
    status: "Available",
    distance: "Your location",
    xp: 2450,
    relationship: 100,
  },
  {
    id: 1,
    name: "Karim",
    role: "The navigator",
    status: "On his way",
    distance: "120 m away",
    xp: 2180,
    relationship: 78,
  },
  {
    id: 2,
    name: "Sarah",
    role: "The wildcard",
    status: "Available",
    distance: "85 m away",
    xp: 2360,
    relationship: 86,
  },
  {
    id: 3,
    name: "Jad",
    role: "Fashionably late",
    status: "Working",
    distance: "4.2 km away",
    xp: 1890,
    relationship: 64,
  },
];

// Four levels like the game's bond meter: broken heart, half-broken heart,
// pink heart, heart on fire.
const relationshipTiers = [
  { id: "strained", label: "Strained", minimum: 0, level: 1 },
  { id: "warming", label: "Warming Up", minimum: 40, level: 2 },
  { id: "in-sync", label: "In Sync", minimum: 70, level: 3 },
  { id: "unbreakable", label: "Unbreakable", minimum: 90, level: 4 },
];

export function relationshipTier(score) {
  return relationshipTiers.findLast(({ minimum }) => score >= minimum) ?? relationshipTiers[0];
}

export const ranks = [
  "Strangers",
  "Associates",
  "Partners",
  "Day Ones",
  "Ride or Die",
  "Vice City Legends",
];
// Crew XP needed for each rank (docs/game-rules.md).
const rankThresholds = [0, 1000, 3000, 6000, 10000, 15000];

// Player level (docs/game-rules.md): reaching level n + 1 takes 500 × n more XP,
// so level n starts at 250 × n × (n − 1) XP in total.
export function playerLevel(totalXp) {
  let level = 1;
  while (250 * (level + 1) * level <= totalXp) level += 1;
  const start = 250 * level * (level - 1);
  return { level, xp: totalXp - start, next: 500 * level };
}

export function crewRank(xp) {
  const level = rankThresholds.findLastIndex((minimum) => xp >= minimum) + 1;
  return { level, name: ranks[level - 1], xp, next: rankThresholds[level] ?? null };
}

export function proximity(distance) {
  return distance < 150 ? "linked" : distance <= 2000 ? "nearby" : "weak";
}
export const demoMeetupWaypoint = [35.4847, 33.8965];
// Simulated positions for the demo: you, the GPS route to the meetup, crew blips.
export const demoPlayer = [35.4801, 33.8939];
export const demoRoute = [demoPlayer, [35.4813, 33.8942], [35.4817, 33.8951], demoMeetupWaypoint];
export const crewBlips = [
  { id: 1, label: "K", coordinates: [35.48107, 33.89462] },
  { id: 2, label: "S", coordinates: [35.47945, 33.89444] },
];
// Demo heat zones: places where 2+ crew members spent time together this month.
// Straight-edged district shapes, like the game's heat areas.
export const crewHotspots = [
  {
    id: "furn",
    name: "Furn Beaino",
    kind: "food",
    type: "Bakery",
    about: "The crew's late-night manoushe stop in Hamra.",
    hours: 14,
    zone: [
      [35.48286, 33.89686],
      [35.4834, 33.89771],
      [35.48481, 33.89785],
      [35.48573, 33.89758],
      [35.48659, 33.89686],
      [35.48632, 33.89569],
      [35.48535, 33.89533],
      [35.48427, 33.89551],
      [35.48308, 33.89596],
    ],
  },
  {
    id: "cafe",
    name: "Hamra café corner",
    kind: "cafe",
    type: "Café",
    about: "The crew's coffee corner. Plans get made here.",
    hours: 9,
    zone: [
      [35.4799, 33.89507],
      [35.48033, 33.89579],
      [35.48152, 33.8957],
      [35.48239, 33.89516],
      [35.48223, 33.89417],
      [35.48131, 33.89377],
      [35.48017, 33.89408],
    ],
  },
  {
    id: "corniche",
    name: "Corniche bench",
    kind: "seafront",
    type: "Seafront",
    about: "A bench on the seafront walk. Sunsets and long talks.",
    hours: 5,
    zone: [
      [35.47747, 33.90062],
      [35.4779, 33.90134],
      [35.47963, 33.90147],
      [35.48082, 33.90111],
      [35.48072, 33.9004],
      [35.47942, 33.90017],
      [35.47823, 33.90022],
    ],
  },
];
export const initialMissions = [
  {
    id: 1,
    title: "LATE NIGHT\nMANOUSHE RUN",
    description: "Meet the crew at the usual spot. Good food. Bad decisions.",
    date: "Tonight · 11:30 PM",
    location: "Furn Beaino, Hamra",
    waypoint: demoMeetupWaypoint,
    ready: 2,
    players: 4,
    stars: 3,
    type: "MAIN MISSION",
    status: "pending",
  },
  {
    id: 2,
    title: "THE COASTAL DETOUR",
    description: "A sunset drive with absolutely no plan.",
    date: "Tomorrow · 6:00 PM",
    location: "Beirut Corniche",
    ready: 1,
    players: 4,
    stars: 4,
    type: "SIDE MISSION",
    status: "pending",
  },
];
// Original synthesized cues for the game's moments. Each voice:
// [frequency, glide-to frequency, wave, start s, length s, volume].
const cues = {
  click: [[1600, 1400, "triangle", 0, 0.04, 0.03]],
  notification: [
    [784, 784, "triangle", 0, 0.12, 0.05],
    [1175, 1175, "triangle", 0.09, 0.2, 0.05],
  ],
  star: [
    [880, 880, "triangle", 0, 0.07, 0.04],
    [1319, 1319, "triangle", 0.06, 0.07, 0.04],
    [1760, 2093, "triangle", 0.12, 0.18, 0.045],
  ],
  heart: [
    [523, 523, "sine", 0, 0.35, 0.06],
    [659, 659, "sine", 0.02, 0.35, 0.05],
    [784, 784, "sine", 0.16, 0.45, 0.05],
  ],
  passed: [
    [70, 38, "sine", 0, 0.45, 0.3],
    [523, 523, "sawtooth", 0.04, 0.95, 0.022],
    [659, 659, "sawtooth", 0.04, 0.95, 0.02],
    [784, 784, "sawtooth", 0.04, 0.95, 0.02],
    [1047, 1047, "triangle", 0.3, 0.8, 0.03],
  ],
  failed: [
    [70, 30, "sine", 0, 0.5, 0.3],
    [196, 98, "sawtooth", 0.02, 0.9, 0.035],
    [207, 103, "sawtooth", 0.02, 0.9, 0.03],
  ],
};
let audio;

export function audioCue(kind, enabled) {
  if (!enabled || typeof window === "undefined") return;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ??= new Context();
  const now = audio.currentTime;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2400;
  filter.connect(audio.destination);
  (cues[kind] ?? cues.click).forEach(([from, to, type, at, length, volume]) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now + at);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + at + length);
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(volume, now + at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + length);
    oscillator.connect(gain).connect(filter);
    oscillator.start(now + at);
    oscillator.stop(now + at + length + 0.02);
  });
}
