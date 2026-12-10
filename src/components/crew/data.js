import { createContext } from "react";

// Crew photos by nickname (nicknames are unique), provided by CrewApp once signed in.
export const PhotoContext = createContext({});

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
