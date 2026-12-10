import { useEffect, useState } from "react";
import { placeName, zoneAround, zoneMiddle } from "./gameMap";
import { metresBetween } from "./useCrewLocations";
import { supabase } from "./supabase";

// Grid cells about 165 m tall; time spent with the crew in one cell makes a heat zone.
const cellSize = 0.0015;
// A cell needs 10 minutes together before it shows.
const minimumSeconds = 600;

function monthStart() {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return start;
}

const roundHours = (seconds) => Math.round((seconds / 3600) * 10) / 10;

// Groups this month's moves into cells. A cell's time is the longest any one
// member logged there, since everyone together logs the same minutes.
export function togetherCells(moves) {
  const cells = new Map();
  for (const { user_id, lng, lat, seconds } of moves) {
    const row = Math.round(lat / cellSize);
    const column = Math.round((lng * Math.cos((lat * Math.PI) / 180)) / cellSize);
    const key = `${row}:${column}`;
    const cell = cells.get(key) ?? { key, lng: 0, lat: 0, count: 0, byUser: new Map() };
    cell.lng += lng;
    cell.lat += lat;
    cell.count += 1;
    cell.byUser.set(user_id, (cell.byUser.get(user_id) ?? 0) + seconds);
    cells.set(key, cell);
  }
  return [...cells.values()]
    .map(({ key, lng, lat, count, byUser }) => ({
      key,
      middle: [lng / count, lat / count],
      seconds: Math.max(...byUser.values()),
    }))
    .filter(({ seconds }) => seconds >= minimumSeconds);
}

// Heat zones: the spots of passed missions (`missionSpots`, from useCrewMissions)
// plus places the crew spent time together while sharing their location.
// Also how far you've moved with a crew member in range, all time.
// Both are null while they load.
export default function useCrewTime(userId, missionSpots) {
  const [moves, setMoves] = useState(null);
  const [metres, setMetres] = useState(null);
  const [names, setNames] = useState({});

  useEffect(() => {
    if (!userId) return;
    let active = true;
    function load() {
      supabase
        .from("together_moves")
        .select("user_id, lng, lat, metres, seconds")
        .gte("at", monthStart().toISOString())
        // Without 09-together.sql the mission spots still show.
        .then(({ data }) => active && setMoves(data ?? []));
      supabase.rpc("my_together_metres").then(({ data }) => active && setMetres(data ?? 0));
    }
    load();
    // Moves arrive about once a minute per member, so a slow refresh is enough.
    const timer = setInterval(load, 5 * 60000);
    return () => {
      active = false;
      clearInterval(timer);
      setMoves(null);
      setMetres(null);
    };
  }, [userId]);

  const spots = missionSpots?.map((spot) => ({ ...spot })) ?? null;
  const unnamed = [];
  if (spots && moves) {
    for (const cell of togetherCells(moves)) {
      // Time near a mission spot adds to that spot.
      const near = spots.find(({ zone }) => metresBetween(zoneMiddle(zone), cell.middle) < 200);
      if (near) {
        near.hours = roundHours(near.hours * 3600 + cell.seconds);
        continue;
      }
      if (!(cell.key in names)) unnamed.push(cell);
      spots.push({
        id: `cell:${cell.key}`,
        name: names[cell.key] ?? "Crew hangout",
        kind: "spot",
        type: "Hangout",
        about: "Where the crew spent time together this month.",
        hours: roundHours(cell.seconds),
        zone: zoneAround(cell.middle),
      });
    }
    spots.sort((a, b) => b.hours - a.hours);
  }

  // Names for new hangouts, looked up once each.
  const unnamedKey = unnamed.map(({ key }) => key).join();
  useEffect(() => {
    if (!unnamedKey) return;
    let active = true;
    for (const cell of unnamed)
      placeName(cell.middle).then(
        (name) =>
          active && setNames((current) => ({ ...current, [cell.key]: name ?? "Crew hangout" })),
      );
    return () => {
      active = false;
    };
    // Runs when new cells appear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unnamedKey]);

  return { places: moves ? spots : null, metres };
}
