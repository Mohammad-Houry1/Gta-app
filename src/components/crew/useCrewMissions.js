import { useCallback, useEffect, useState } from "react";
import { zoneAround } from "./gameMap";
import { supabase } from "./supabase";
import { notifyCrew } from "./usePush";

const missionDate = new Intl.DateTimeFormat("en-LB", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dayDate = new Intl.DateTimeFormat("en-LB", { month: "short", day: "numeric" });
const many = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const realtimeTables = [
  "missions",
  "mission_responses",
  "mission_checkins",
  "mission_reports",
  "mission_votes",
  "xp_events",
];

// Turns a database row into the shape MissionCard shows.
function toCard(row, userId, roster) {
  const responses = row.mission_responses ?? [];
  const checkins = many(row.mission_checkins);
  const votes = many(row.mission_votes);
  const report = many(row.mission_reports)[0] ?? null;
  const statusOf = (id) => responses.find(({ user_id }) => user_id === id)?.status;
  const nameOf = (id) => roster.find((person) => person.id === id)?.name ?? "Someone";
  const faces = roster
    .map(({ id, name }) => ({ id, name, ready: statusOf(id) === "accepted" }))
    .sort((a, b) => b.ready - a.ready);
  const startsAt = new Date(row.starts_at);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    date: missionDate.format(startsAt),
    location: row.location,
    waypoint: row.waypoint_lng === null ? null : [row.waypoint_lng, row.waypoint_lat],
    ready: faces.filter(({ ready }) => ready).length,
    players: roster.length,
    faces,
    stars: row.stars,
    type: row.type,
    status: statusOf(userId) ?? "pending",
    // The live flow from docs/game-rules.md, read by MissionFlow.
    flow: {
      state: row.state,
      // Check-in opens 30 minutes before the start.
      checkInOpen: Date.now() >= startsAt.getTime() - 30 * 60000,
      checkedIn: checkins.some(({ user_id }) => user_id === userId),
      participants: checkins.map(({ user_id }) => nameOf(user_id)),
      canCancel: row.created_by === userId || roster.find(({ id }) => id === userId)?.is_admin,
      report: report && {
        by: nameOf(report.reported_by),
        minutes: Math.round((new Date(report.ended_at) - new Date(report.started_at)) / 60000),
        closesAt: report.closes_at,
      },
      confirms: votes.filter(({ vote }) => vote === "confirm").length,
      myVote: votes.find(({ user_id }) => user_id === userId)?.vote ?? null,
    },
    row,
  };
}

// The crew's shared missions and XP, kept live through Supabase Realtime.
// `roster` is the crew's profiles; nothing loads while signed out.
export default function useCrewMissions(userId, roster) {
  const [rows, setRows] = useState([]);
  const [xpRows, setXpRows] = useState([]);
  // True once the first load has finished, so level-ups aren't confused with loading.
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [missions, xp] = await Promise.all([
      supabase
        .from("missions")
        .select(
          "*, mission_responses(user_id, status), mission_checkins(user_id, checked_in_at), mission_reports(*), mission_votes(user_id, vote)",
        )
        .neq("state", "cancelled")
        .order("starts_at"),
      supabase.from("xp_events").select("user_id, amount, mission_id"),
    ]);
    if (missions.data) setRows(missions.data);
    if (xp.data) setXpRows(xp.data);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!userId) return;
    // Settles missions whose 24-hour confirmation window has closed, then loads.
    supabase.rpc("settle_due").then(load, load);
    // One vote or check-in changes several tables at once; reload once for all of them.
    let timer;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };
    const channel = supabase.channel("crew-missions");
    for (const table of realtimeTables)
      channel.on("postgres_changes", { event: "*", schema: "public", table }, soon);
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
      setRows([]);
      setXpRows([]);
      setLoaded(false);
    };
  }, [userId, load]);

  // Each returns the Supabase error, or nothing when it worked.
  async function run(request) {
    const { error } = await request;
    if (error) return error;
    await load();
  }

  // `onId` gets the new mission's id, e.g. to link it from a Meet Up message.
  async function create(fields, onId) {
    const { data, error } = await supabase.from("missions").insert(fields).select("id").single();
    if (error) return error;
    onId?.(data.id);
    notifyCrew("mission", data.id);
    // The creator is in by default.
    return run(
      supabase.from("mission_responses").insert({ mission_id: data.id, status: "accepted" }),
    );
  }

  const respond = (missionId, status) =>
    run(
      supabase.from("mission_responses").upsert({
        mission_id: missionId,
        user_id: userId,
        status,
        updated_at: new Date().toISOString(),
      }),
    );
  const checkIn = (missionId) => run(supabase.rpc("check_in", { p_mission: missionId }));
  // Checks in only if your shared position is within 150 m of the pin (server-checked).
  const checkInNearby = (missionId) =>
    run(supabase.rpc("check_in_nearby", { p_mission: missionId }));
  const end = (missionId) => run(supabase.rpc("end_mission", { p_mission: missionId }));
  const vote = (missionId, choice) =>
    run(supabase.rpc("vote_mission", { p_mission: missionId, p_vote: choice }));
  const cancel = (missionId) => run(supabase.rpc("cancel_mission", { p_mission: missionId }));

  const people = roster ?? [];
  const missions = rows
    .filter(({ state }) => state === "active" || state === "confirming")
    .map((row) => toCard(row, userId, people));
  const passed = rows.filter(({ state }) => state === "passed");
  const history = passed
    .sort((a, b) => b.finished_at.localeCompare(a.finished_at))
    .map((row) => ({
      title: row.title,
      date: `${dayDate.format(new Date(row.finished_at))} · ${row.location}`,
      xp: row.xp ?? 0,
      mission: toCard(row, userId, people),
    }));
  // Crew hotspots: places of this month's passed missions, by time spent there.
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const spots = new Map();
  for (const { mission } of history) {
    const { row, waypoint, location, flow } = mission;
    if (!waypoint || new Date(row.finished_at) < monthStart) continue;
    const key = location.trim().toLowerCase();
    const spot = spots.get(key) ?? { id: key, name: location, waypoint, minutes: 0, count: 0 };
    spot.minutes += flow.report?.minutes ?? 0;
    spot.count += 1;
    spots.set(key, spot);
  }
  const hotspots = [...spots.values()]
    .map(({ minutes, count, waypoint, ...spot }) => ({
      ...spot,
      kind: "spot",
      type: "Crew spot",
      about: `${count} mission${count === 1 ? "" : "s"} passed here this month.`,
      hours: Math.round((minutes / 60) * 10) / 10,
      zone: zoneAround(waypoint),
    }))
    .sort((a, b) => b.hours - a.hours);

  // The crew earns each passed mission's XP once; members earn from the ledger.
  const crewXp = passed.reduce((total, { xp }) => total + (xp ?? 0), 0);
  const xpOf = (id) =>
    xpRows.filter(({ user_id }) => user_id === id).reduce((total, { amount }) => total + amount, 0);

  // Crew awards (docs/game-rules.md, section 6), from check-ins and responses.
  // Each is { title, detail, userId } with the holder, or null userId when nobody qualifies yet.
  const monthAgo = Date.now() - 30 * 86400000;
  const started = rows.filter(({ starts_at }) => {
    const at = new Date(starts_at).getTime();
    return at < Date.now() && at > monthAgo;
  });
  const tally = () => new Map();
  const bump = (map, id, by = 1) => map.set(id, (map.get(id) ?? 0) + by);
  const accepted = tally();
  const showed = tally();
  const late = tally();
  const spontaneous = tally();
  for (const row of started) {
    const checkins = many(row.mission_checkins);
    for (const { user_id, status } of row.mission_responses ?? []) {
      if (status !== "accepted") continue;
      bump(accepted, user_id);
      if (checkins.some((checkin) => checkin.user_id === user_id)) bump(showed, user_id);
    }
    for (const { user_id, checked_in_at } of checkins)
      if (new Date(checked_in_at) - new Date(row.starts_at) > 30 * 60000) bump(late, user_id);
    if (row.state === "passed" && new Date(row.starts_at) - new Date(row.created_at) < 3 * 3600000)
      bump(spontaneous, row.created_by);
  }
  const top = (map, score = (id) => map.get(id)) =>
    [...map.keys()].sort((a, b) => score(b) - score(a))[0] ?? null;
  const reliable = top(accepted, (id) =>
    accepted.get(id) >= 2 ? (showed.get(id) ?? 0) / accepted.get(id) : -1,
  );
  const awards = [
    {
      title: "MOST RELIABLE",
      detail: "Shows up to the missions they accept",
      userId: reliable && accepted.get(reliable) >= 2 ? reliable : null,
    },
    { title: "ALWAYS LATE", detail: "Most check-ins 30+ min late", userId: top(late) },
    {
      title: "MOST SPONTANEOUS",
      detail: "Most missions planned under 3 h ahead",
      userId: top(spontaneous),
    },
  ];

  // What I earned on one mission, for the Mission Passed screen.
  const myXpOn = (missionId) =>
    xpRows
      .filter(({ user_id, mission_id }) => user_id === userId && mission_id === missionId)
      .reduce((total, { amount }) => total + amount, 0);
  // Each mission's state and whether I was there, to spot it passing or failing.
  const outcomes = rows.map(({ id, title, state, mission_checkins }) => ({
    id,
    title,
    state,
    mine: many(mission_checkins).some(({ user_id }) => user_id === userId),
  }));

  return {
    missions,
    history,
    hotspots,
    loaded,
    awards,
    crewXp,
    xpOf,
    myXpOn,
    outcomes,
    create,
    respond,
    checkIn,
    checkInNearby,
    end,
    vote,
    cancel,
  };
}
