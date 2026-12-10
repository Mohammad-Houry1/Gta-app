import { useCallback, useEffect, useRef, useState } from "react";
import { watchPosition } from "./gameMap";
import { supabase } from "./supabase";

const fresh = 15 * 60000;

// Shares your position with the crew while `sharing` is on (and ghost mode is
// off), and keeps the crew's shared positions live. Returns { me, error, crew },
// where crew is { [userId]: [lng, lat] } for positions from the last 15 minutes.
// ponytail: positions only update while the app is open; background sharing
// needs the native app.
export default function useCrewLocations(userId, sharing) {
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const lastSent = useRef(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("member_locations")
      .select("user_id, lng, lat, updated_at");
    if (data) setRows(data);
  }, []);

  useEffect(() => {
    if (!userId) return;
    load();
    const channel = supabase
      .channel("crew-locations")
      // Each change carries the row, so it's applied without reloading.
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "member_locations" },
        ({ eventType, new: row, old }) =>
          setRows((current) => [
            ...current.filter(({ user_id }) => user_id !== (row?.user_id ?? old?.user_id)),
            ...(eventType === "DELETE" ? [] : [row]),
          ]),
      );
    channel.subscribe();
    // Re-checks which positions are still fresh.
    const tick = setInterval(() => setNow(Date.now()), 60000);
    return () => {
      clearInterval(tick);
      supabase.removeChannel(channel);
      setRows([]);
    };
  }, [userId, load]);

  useEffect(() => {
    if (!userId) return;
    if (!sharing) {
      setMe(null);
      lastSent.current = null;
      // Stopping removes your position for the crew straight away.
      supabase
        .from("member_locations")
        .delete()
        .eq("user_id", userId)
        .then(() => {});
      return;
    }
    let active = true;
    let stop;
    setError("");
    watchPosition(
      ({ coords }) => {
        if (!active) return;
        const spot = [coords.longitude, coords.latitude];
        setMe(spot);
        // Sends at most once a minute, unless you've moved 25 m or more.
        const last = lastSent.current;
        const moved = last ? metresBetween(last.spot, spot) : Infinity;
        if (moved < 25 && Date.now() - last.at < 60000) return;
        lastSent.current = { spot, at: Date.now() };
        supabase
          .from("member_locations")
          .upsert({
            user_id: userId,
            lng: spot[0],
            lat: spot[1],
            accuracy: coords.accuracy,
            updated_at: new Date().toISOString(),
          })
          .then(() => {});
      },
      (problem) => {
        if (active)
          setError(
            problem.code === 1
              ? "Allow location access to share your location."
              : "Couldn't get a GPS fix.",
          );
      },
    )
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch((problem) => active && setError(problem.message));
    return () => {
      active = false;
      stop?.();
    };
  }, [userId, sharing]);

  const crew = Object.fromEntries(
    rows
      .filter(({ user_id, updated_at }) => user_id !== userId && now - new Date(updated_at) < fresh)
      .map(({ user_id, lng, lat }) => [user_id, [lng, lat]]),
  );
  return { me, error, crew };
}

// Distance in metres between two [lng, lat] points.
export function metresBetween([lng1, lat1], [lng2, lat2]) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}
