import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

// Relationship points and favors for the signed-in crew (docs/game-rules.md, section 5),
// kept live through Supabase Realtime. Points come only from database functions.
export default function useCrewBonds(userId) {
  const [events, setEvents] = useState([]);
  const [favors, setFavors] = useState([]);

  const load = useCallback(async () => {
    const [bonds, favorRows] = await Promise.all([
      supabase.from("relationship_events").select("id, user_a, user_b, amount, reason, mission_id"),
      supabase.from("favors").select("*").neq("state", "cancelled").order("created_at"),
    ]);
    if (bonds.data) setEvents(bonds.data);
    if (favorRows.data) setFavors(favorRows.data);
  }, []);

  useEffect(() => {
    if (!userId) return;
    load();
    // A passed mission adds several rows at once; reload once for all of them.
    let timer;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };
    const channel = supabase.channel("crew-bonds");
    for (const table of ["relationship_events", "favors"])
      channel.on("postgres_changes", { event: "*", schema: "public", table }, soon);
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
      setEvents([]);
      setFavors([]);
    };
  }, [userId, load]);

  const withMe = (otherId) =>
    events.filter(
      ({ user_a, user_b }) =>
        (user_a === userId && user_b === otherId) || (user_b === userId && user_a === otherId),
    );
  // Every pair starts at 50 and stays within 0–100.
  const scoreWith = (otherId) =>
    Math.max(
      0,
      Math.min(100, 50 + withMe(otherId).reduce((total, { amount }) => total + amount, 0)),
    );
  // My pair points from one mission: [{ otherId, amount }].
  const fromMission = (missionId) =>
    events
      .filter(
        ({ mission_id, user_a, user_b }) =>
          mission_id === missionId && (user_a === userId || user_b === userId),
      )
      .map(({ user_a, user_b, amount }) => ({
        otherId: user_a === userId ? user_b : user_a,
        amount,
      }));

  async function run(request) {
    const { error } = await request;
    if (error) return error;
    await load();
  }
  const offer = (forUser, title, details) =>
    run(supabase.from("favors").insert({ for_user: forUser, title, details }));
  const complete = (id) => run(supabase.rpc("complete_favor", { p_favor: id }));
  const confirm = (id) => run(supabase.rpc("confirm_favor", { p_favor: id }));
  const cancel = (id) => run(supabase.rpc("cancel_favor", { p_favor: id }));

  return { events, favors, scoreWith, fromMission, offer, complete, confirm, cancel };
}
