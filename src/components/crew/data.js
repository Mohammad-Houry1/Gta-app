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
export const ranks = [
  "Strangers",
  "Associates",
  "Partners",
  "Day Ones",
  "Ride or Die",
  "Vice City Legends",
];
export function proximity(distance) {
  return distance < 150 ? "linked" : distance <= 2000 ? "nearby" : "weak";
}
export const initialMissions = [
  {
    id: 1,
    title: "LATE NIGHT\nMANOUSHE RUN",
    description: "Meet the crew at the usual spot. Good food. Bad decisions.",
    date: "Tonight · 11:30 PM",
    location: "Furn Beaino, Hamra",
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
export function audioCue(kind, enabled) {
  if (!enabled || typeof window === "undefined") return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const context = new Audio();
  const notes =
    kind === "passed"
      ? [440, 554, 659, 880]
      : kind === "failed"
        ? [330, 220, 165]
        : kind === "notification"
          ? [660, 880]
          : [440];
  notes.forEach((frequency, i) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    const t = context.currentTime + i * 0.12;
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    oscillator.start(t);
    oscillator.stop(t + 0.2);
  });
  setTimeout(() => context.close(), 1000);
}
