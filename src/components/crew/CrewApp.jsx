import { useCallback, useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import AppShell from "./AppShell";
import CrewDashboard from "./CrewDashboard";
import CrewDialogs from "./CrewDialogs";
import { MapScreen, Missions, Progress, SettingsScreen } from "./CrewScreens";
import { RelationshipChange } from "./CrewSymbols";
import { HudMinimap } from "./CrewMap";
import InstallPrompt from "./InstallPrompt";
import { crewRank, audioCue, PhotoContext, playerLevel } from "./data";
import { crewMembers, crewPhotos, savePhoto, supabase } from "./supabase";
import useCrewBonds from "./useCrewBonds";
import useCrewRadio from "./useCrewRadio";
import LiveRadio from "./Radio";
import AdminScreen from "./Admin";
import useCrewLocations, { metresBetween } from "./useCrewLocations";
import { distanceLabel } from "./gameMap";
import useCrewMissions from "./useCrewMissions";
import MissionResult from "./MissionResult";
import { FavorCards } from "./Favors";
import useCrewPresence from "./useCrewPresence";
import useCrewTime from "./useCrewTime";
import { forgetPush, usePush } from "./usePush";
import SignInScreen from "./SignInScreen";

// useState that survives a reload, kept in this phone's storage.
function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(`crew-link:${key}`);
      return saved === null ? initial : JSON.parse(saved);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(`crew-link:${key}`, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

// A phone notification, when the app is in the background and allowed to.
function systemAlert(title, body) {
  if (document.hidden && window.Notification?.permission === "granted")
    new Notification(title, { body, icon: "/icon-192.png" });
}

export default function CrewApp() {
  const [tab, setTab] = useState("crew");
  const [modal, setModal] = useState(null);
  const [selectedId, setSelectedId] = useState(0);
  const [accountName, setAccountName] = useState("");
  const [userId, setUserId] = useState(null);
  const signedIn = Boolean(userId);
  // False until the saved session has been checked.
  const [authReady, setAuthReady] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);
  // The crew's profiles once signed in; null while they load.
  const [roster, setRoster] = useState(null);
  // Settings are remembered on this phone.
  const [sound, setSound] = useStoredState("sound", false);
  const [ghost, setGhost] = useStoredState("ghost", false);
  const [push, setPush] = useStoredState("push", true);
  const [availability, setAvailability] = useStoredState("availability", "Available");
  const [proximityAlerts, setProximityAlerts] = useStoredState("proximity", true);
  // Location sharing: null (off), "open" (while the app is open) or an end time in ms.
  const [shareUntil, setShareUntil] = useStoredState("shareUntil", null);
  const [mapTarget, setMapTarget] = useState(null);
  // The spot "Meet up here" on the map hands to the new-mission form.
  const [meetSpot, setMeetSpot] = useState(null);
  const [toast, setToast] = useState(null);
  const [heartPops, setHeartPops] = useState(0);
  const [filter, setFilter] = useState("Active");
  const toastTimer = useRef(null);
  const changeWaypoint = useCallback((coordinates) => {
    setMapTarget(coordinates ? { coordinates } : null);
  }, []);
  // Restores the saved session on load and follows sign-in and sign-out.
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setAuthReady(true);
      setUserId(session?.user.id ?? null);
      // The reset-password email link opens the app here: ask for the new password.
      if (event === "PASSWORD_RECOVERY") {
        setRecovering(true);
        setModal("auth");
      }
      if (!session) return setRoster(null);
      // Supabase calls inside this callback can deadlock, so read the crew after it.
      setTimeout(() =>
        crewMembers(session.user.id).then((list) => {
          setRoster(list);
          if (list?.[0]) setAccountName(list[0].name);
        }),
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const present = useCrewPresence(userId, roster?.[0]?.crew_id, availability);
  const bonds = useCrewBonds(userId);
  const sharing = signedIn && !ghost && (shareUntil === "open" || (shareUntil ?? 0) > Date.now());
  // A timed share switches itself off.
  useEffect(() => {
    if (typeof shareUntil !== "number") return;
    const timer = setTimeout(() => setShareUntil(null), Math.max(0, shareUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [shareUntil, setShareUntil]);
  const where = useCrewLocations(userId, sharing);
  // Crew photos: signed links by user id, and by nickname for every Portrait.
  const [photos, setPhotos] = useState({});
  const crewId = roster?.[0]?.crew_id;
  const loadPhotos = useCallback(() => {
    if (crewId) crewPhotos(crewId).then(setPhotos);
  }, [crewId]);
  useEffect(loadPhotos, [loadPhotos]);
  const photosByName = Object.fromEntries(
    (roster ?? []).filter(({ id }) => photos[id]).map(({ id, name }) => [name, photos[id]]),
  );
  // You first, then the rest of the crew; empty while the crew loads.
  const members = (roster ?? []).map((profile, index) => ({
    id: index,
    userId: profile.id,
    name: profile.name,
    role: profile.is_admin ? "Crew admin" : "Crew member",
    // Online members show the availability they picked in Settings.
    status: present[profile.id] ?? (profile.is_admin ? "Crew admin" : "Crew member"),
    online: profile.id in present,
    distance:
      index === 0
        ? sharing
          ? "Sharing your location"
          : "Not sharing your location"
        : where.crew[profile.id]
          ? where.me
            ? `${distanceLabel(metresBetween(where.me, where.crew[profile.id]))} away`
            : "Sharing their location"
          : "Location not shared",
    coordinates: where.crew[profile.id] ?? null,
    xp: 0,
    // Your shared score with each friend; none with yourself.
    relationship: index === 0 ? null : bonds.scoreWith(profile.id),
  }));
  const selected = members[selectedId] ?? members[0];
  // The crew's shared missions from Supabase.
  const live = useCrewMissions(userId, roster);
  const radio = useCrewRadio(userId);
  const isAdmin = Boolean(roster?.[0]?.is_admin);
  const reloadRoster = () => crewMembers(userId).then((list) => list && setRoster(list));
  // The Radio channel shown: null for the crew, or a friend's user id.
  const [radioWith, setRadioWith] = useState(null);
  // The crew's quick phrases from the admin page, or the starting set.
  const quickPhrases = radio.crew?.quick_phrases ?? [
    "I'm outside.",
    "On my way.",
    "Running late.",
    "Come downstairs.",
    "Where are you?",
    "Let's go.",
  ];

  async function sendRadio(message) {
    if (await radio.send(message)) notify("NOT SENT · Check your connection");
  }

  // From a friend's profile: open your chat, send a Check In or quick message,
  // or start a Meet Up (a side mission for the two of you, starting in 15 minutes).
  async function radioAction(kind, friend, text) {
    if (kind === "open") {
      setRadioWith(friend.userId);
      setModal(null);
      setTab("radio");
      return;
    }
    if (kind === "text") {
      await sendRadio({ to: friend.userId, body: text });
      return notify(`SENT TO ${friend.name.toUpperCase()} · ${text}`);
    }
    if (kind === "checkin") {
      await sendRadio({
        to: friend.userId,
        body: "Checking in on you. All good?",
        kind: "checkin",
      });
      return notify(`CHECK IN SENT · ${friend.name}`);
    }
    let missionId = null;
    const error = await live.create(
      {
        title: `Meet up: ${members[0].name} & ${friend.name}`,
        description: `Quick meet up with ${friend.name}.`,
        starts_at: new Date(Date.now() + 15 * 60000).toISOString(),
        location: where.me ? "Where I am now" : "To be decided",
        waypoint_lng: where.me?.[0] ?? null,
        waypoint_lat: where.me?.[1] ?? null,
        stars: 1,
        type: "SIDE MISSION",
      },
      (id) => (missionId = id),
    );
    if (error) return notify("MEET UP NOT SENT · Check your connection");
    await sendRadio({
      to: friend.userId,
      body: `${members[0].name} wants to meet up in 15 minutes.`,
      kind: "meetup",
      missionId,
    });
    notify(`MEET UP INVITATION SENT · ${friend.name}`, "star");
  }

  // New messages for you while you're elsewhere: a toast, and a phone
  // notification when the app is in the background.
  const seenMessages = useRef(null);
  const messageKey = radio.messages.map(({ id }) => id).join();
  useEffect(() => {
    if (!signedIn || !radio.loaded) {
      seenMessages.current = null;
      return;
    }
    const fresh = radio.messages.filter(({ id }) => !seenMessages.current?.has(id));
    const firstLoad = seenMessages.current === null;
    seenMessages.current = new Set(radio.messages.map(({ id }) => id));
    if (firstLoad || !push) return;
    const incoming = fresh.filter(({ sender }) => sender !== userId).at(-1);
    if (!incoming) return;
    const from = nameOf(incoming.sender);
    const label = incoming.recipient ? from : `${from} · Crew`;
    if (tab !== "radio" || document.hidden) notify(`${label.toUpperCase()} · ${incoming.body}`);
    systemAlert(label, incoming.body);
    // Runs when new messages arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageKey, signedIn, radio.loaded]);
  // Loaders while the crew and its missions load after sign-in.
  const rosterLoading = signedIn && !roster;
  const missionsLoading = signedIn && !live.loaded;
  // Friends sharing their location, as blips on the maps.
  const crewBlips = members
    .filter(({ coordinates }) => coordinates)
    .map(({ name, coordinates }) => ({ label: name[0].toUpperCase(), coordinates }));

  // Proximity alerts: a friend coming within 150 m. They count as gone again past 300 m.
  const nearby = useRef(new Set());
  const proximityKey = where.me ? where.me.join() + JSON.stringify(where.crew) : "";
  useEffect(() => {
    if (!where.me) {
      nearby.current.clear();
      return;
    }
    for (const member of members) {
      if (!member.coordinates) continue;
      const metres = metresBetween(where.me, member.coordinates);
      if (metres > 300) nearby.current.delete(member.userId);
      if (metres > 150 || nearby.current.has(member.userId)) continue;
      nearby.current.add(member.userId);
      if (proximityAlerts)
        notify(`CREW MEMBER IN RANGE · ${member.name} is ${distanceLabel(metres)} away`);
    }
    // Runs when a position changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proximityKey]);
  const nameOf = (id) => roster?.find((profile) => profile.id === id)?.name ?? "Someone";

  // At the pin: within 150 m of a mission whose check-in is open, you're checked in.
  const autoChecked = useRef(new Set());
  useEffect(() => {
    if (!where.me) return;
    const here = live.missions.find(
      ({ id, waypoint, flow }) =>
        waypoint &&
        flow.state === "active" &&
        flow.checkInOpen &&
        !flow.checkedIn &&
        !autoChecked.current.has(id) &&
        metresBetween(where.me, waypoint) <= 150,
    );
    if (!here) return;
    autoChecked.current.add(here.id);
    // The server checks your shared position too; if it hasn't arrived yet, the
    // next position update tries again.
    live.checkInNearby(here.id).then((error) => {
      if (error) autoChecked.current.delete(here.id);
      else notify(`CHECKED IN AUTOMATICALLY · You're at ${here.location}`, "star");
    });
    // Runs when your position or the missions change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where.me?.join(), live.missions.length]);

  // No-show warning: within an hour of a mission you accepted and haven't checked
  // in to, once per mission. A no-show costs −2 with everyone who comes.
  const warned = useRef(new Set());
  useEffect(() => {
    if (!signedIn) return;
    function check() {
      const soon = live.missions.find(
        ({ id, status, flow, row }) =>
          status === "accepted" &&
          flow.state === "active" &&
          !flow.checkedIn &&
          !warned.current.has(id) &&
          new Date(row.starts_at) - Date.now() < 3600000,
      );
      if (!soon) return;
      warned.current.add(soon.id);
      notify(`MISSION STARTS SOON · ${soon.title} · Check in or change your answer`);
      systemAlert(
        "Mission starts soon",
        `${soon.title}: check in, or change your answer to avoid a no-show.`,
      );
    }
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, live.missions.map(({ id, status }) => id + status).join()]);

  // Mission Passed / Failed, full screen, for everyone who was there, when the
  // crew's votes settle a mission. Missions settled before this load don't show.
  const [result, setResult] = useState(null);
  const lastStates = useRef(null);
  const outcomeKey = live.outcomes.map(({ id, state }) => id + state).join();
  useEffect(() => {
    if (!signedIn) {
      lastStates.current = null;
      return;
    }
    if (!outcomeKey) return;
    const before = lastStates.current;
    lastStates.current = new Map(live.outcomes.map(({ id, state }) => [id, state]));
    if (!before) return;
    const settled = live.outcomes.find(
      ({ id, state, mine }) =>
        mine && before.get(id) === "confirming" && (state === "passed" || state === "failed"),
    );
    if (settled) setResult({ kind: settled.state, title: settled.title, missionId: settled.id });
    // Runs when a mission's state changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcomeKey, signedIn]);
  // XP and hearts arrive just after the state changes, so they're read live.
  const shownResult = result && {
    ...result,
    xp: live.myXpOn(result.missionId),
    hearts: bonds
      .fromMission(result.missionId)
      .map(({ otherId, amount }) => ({ name: nameOf(otherId), amount })),
  };

  // A favor confirmed for you or by you: the RELATIONSHIP INCREASED pop-up.
  const seenBonds = useRef(null);
  const bondKey = bonds.events.map(({ id }) => id).join();
  useEffect(() => {
    if (!signedIn) {
      seenBonds.current = null;
      return;
    }
    const fresh = bonds.events.filter(({ id }) => !seenBonds.current?.has(id));
    const firstLoad = seenBonds.current === null;
    seenBonds.current = new Set(bonds.events.map(({ id }) => id));
    if (firstLoad) return;
    const favor = fresh.find(
      ({ reason, user_a, user_b }) =>
        reason === "favor" && (user_a === userId || user_b === userId),
    );
    if (!favor) return;
    const other = favor.user_a === userId ? favor.user_b : favor.user_a;
    notify(`RELATIONSHIP INCREASED · ${nameOf(other)} +${favor.amount}`, "heart");
    setHeartPops((count) => count + 1);
    // Runs when new relationship points arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bondKey, signedIn]);

  // Mission alerts: a mission someone else posts shows a toast, and a phone
  // notification when the app is in the background. Missions already there on
  // load don't alert.
  const seenMissions = useRef(null);
  const liveMissionIds = live.missions.map(({ id }) => id).join();
  useEffect(() => {
    if (!signedIn) {
      seenMissions.current = null;
      return;
    }
    if (!liveMissionIds) return;
    const fresh = live.missions.filter(({ id }) => !seenMissions.current?.has(id));
    const firstLoad = seenMissions.current === null;
    seenMissions.current = new Set([...(seenMissions.current ?? []), ...fresh.map(({ id }) => id)]);
    if (firstLoad || !push) return;
    for (const { title, date, row } of fresh) {
      if (row.created_by === userId) continue;
      notify(`NEW MISSION AVAILABLE · ${title}`);
      systemAlert("New mission", `${title} · ${date}`);
    }
    // Runs when the set of missions changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveMissionIds, signedIn]);
  const shownMissions = live.missions;
  // XP from the server's ledger (docs/game-rules.md).
  const rank = crewRank(live.crewXp);
  // Heat zones (mission spots plus time together) and distance together.
  usePush(userId);
  const together = useCrewTime(userId, missionsLoading ? null : live.hotspots);
  // LEVEL UP and CREW RANK UP pop-ups when XP crosses a threshold after the app opened.
  const myLevel = playerLevel(live.xpOf(userId)).level;
  const reached = useRef(null);
  useEffect(() => {
    if (!signedIn || !live.loaded) {
      reached.current = null;
      return;
    }
    const before = reached.current;
    reached.current = { level: myLevel, rank: rank.level };
    // The first numbers after loading are a starting point, not a level-up.
    if (!before) return;
    if (rank.level > before.rank)
      notify(`CREW RANK UP · Rank ${rank.level} · ${rank.name}`, "passed");
    else if (myLevel > before.level) notify(`LEVEL UP · Level ${myLevel}`, "passed");
    // Runs when your level or the crew's rank changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myLevel, rank.level, signedIn, live.loaded]);
  // The radar points at the next mission that has a map pin.
  const missionTarget = shownMissions.find(({ waypoint }) => waypoint)?.waypoint;

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Pop-ups read like the game's objective cards: "TITLE · detail line".
  function notify(message, cue = "notification") {
    const [title, detail] = message.split(" · ");
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), title, detail, cue });
    audioCue(cue, sound);
    navigator.vibrate?.(30);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  function switchTab(id) {
    setTab(id);
    audioCue("click", sound);
  }

  function openProfile(person) {
    setSelectedId(person.id);
    setModal("profile");
  }

  function goToActiveMissions() {
    setTab("missions");
    setFilter("Active");
  }

  async function missionAction(id, status) {
    if (await live.respond(id, status)) return notify("NOT SAVED · Check your connection");
    // The full-screen Mission Passed card is hidden for now; outcomes use pop-ups.
    if (status === "accepted") notify("MISSION ACCEPTED · You're in", "star");
    else notify(status === "delayed" ? "MISSION DELAYED · Crew notified" : "INVITATION DECLINED");
  }

  // Favors: mark done, drop, or confirm one done for you (+5 relationship).
  async function favorAction(kind, favor) {
    if (await bonds[kind](favor.id)) return notify("NOT SAVED · Check your connection");
    if (kind === "complete") notify("FAVOR DONE · Waiting for them to confirm", "star");
    if (kind === "cancel") notify("FAVOR DROPPED");
  }

  // Shared missions: check in, end, confirm or dispute, cancel (docs/game-rules.md).
  const flowMessages = {
    checkIn: "CHECKED IN · You're here",
    end: "MISSION ENDED · The crew confirms next",
    confirm: "CONFIRMED · Thanks for backing it up",
    dispute: "DISPUTED · The crew decides",
    cancel: "MISSION CANCELED",
  };
  const flowErrors = {
    TOO_EARLY: "TOO EARLY · Check-in opens 30 min before",
    NEED_TWO: "NOT YET · A mission needs 2 people checked in",
    CANNOT_CANCEL: "CAN'T CANCEL · Only its creator or the admin can",
  };

  async function missionFlow(kind, mission) {
    const run = { checkIn: live.checkIn, end: live.end, cancel: live.cancel }[kind];
    const error = run ? await run(mission.id) : await live.vote(mission.id, kind);
    if (error) {
      const code = Object.keys(flowErrors).find((key) => error.message?.includes(key));
      return notify(flowErrors[code] ?? "NOT SAVED · Check your connection");
    }
    notify(flowMessages[kind], kind === "cancel" ? "failed" : "star");
  }

  async function addMission(form, waypoint) {
    const date = new Date(form.get("date"));
    const error = await live.create({
      title: form.get("title").trim(),
      description: form.get("description").trim(),
      starts_at: date.toISOString(),
      location: form.get("location").trim() || "Dropped waypoint",
      waypoint_lng: waypoint?.[0] ?? null,
      waypoint_lat: waypoint?.[1] ?? null,
      stars: Number(form.get("stars")),
      type: form.get("type"),
    });
    if (error) return notify("MISSION NOT SAVED · Check your connection");
    setModal(null);
    goToActiveMissions();
    notify("NEW MISSION AVAILABLE · Sent to the crew");
  }

  async function replayMission(entry) {
    // A replay is the same mission again, one day from now.
    const { title, description, location, waypoint_lng, waypoint_lat, stars, type } =
      entry.mission.row;
    const error = await live.create({
      title,
      description,
      location,
      waypoint_lng,
      waypoint_lat,
      stars,
      type,
      starts_at: new Date(Date.now() + 86400000).toISOString(),
    });
    if (error) return notify("NOT SAVED · Check your connection");
    setFilter("Active");
    notify("MISSION REPLAY AVAILABLE · Tomorrow, same plan");
  }

  function openMissionWaypoint(mission) {
    setMapTarget({ coordinates: mission.waypoint, label: mission.location });
    switchTab("map");
  }

  function signOut() {
    forgetPush(() => supabase.auth.signOut());
    setRoster(null);
    setAccountName("");
    setModal(null);
    setTab("crew");
  }

  function signedInAs(name) {
    setRecovering(false);
    setAccountName(name);
    setModal(null);
    setTab("crew");
    notify(`SIGNED IN · ${name}`);
  }

  if (!signedIn)
    return (
      <>
        <SignInScreen checking={!authReady} onEnter={signedInAs} notify={notify} />
        {toast && (
          <div key={toast.id} className="crew-toast" role="status">
            <span className="crew-toast-head">
              <strong>{toast.title}</strong>
            </span>
            {toast.detail && <span className="crew-toast-detail">{toast.detail}</span>}
          </div>
        )}
      </>
    );

  return (
    <PhotoContext.Provider value={photosByName}>
      <AppShell
        tab={tab}
        onTabChange={switchTab}
        onNotifications={() => setModal("notifications")}
        onProfile={() => members[0] && openProfile(members[0])}
        profileName={members[0]?.name ?? accountName}
        rank={missionsLoading ? null : rank}
        badges={{ radio: tab !== "radio" ? radio.unreadTotal : 0 }}
        minimap={
          tab === "crew" || tab === "map" ? null : (
            <HudMinimap
              ghost={ghost}
              target={missionTarget}
              blips={crewBlips}
              places={together.places}
            />
          )
        }
      >
        {tab === "crew" && <InstallPrompt />}
        {tab === "crew" && (
          <CrewDashboard
            rosterLoading={rosterLoading}
            missionsLoading={missionsLoading}
            blips={crewBlips}
            places={together.places}
            members={members}
            favorCards={
              <FavorCards
                favors={bonds.favors}
                userId={userId}
                members={members}
                onAct={favorAction}
              />
            }
            mission={shownMissions[0]}
            ghost={ghost}
            onInvite={() => setModal("invite")}
            onCreate={() => {
              setMeetSpot(null);
              setModal("create");
            }}
            onMissionAction={missionAction}
            onFlow={missionFlow}
            onOpenWaypoint={openMissionWaypoint}
            onMap={() => switchTab("map")}
            onProfile={openProfile}
          />
        )}
        {tab === "missions" && (
          <Missions
            filter={filter}
            onFilterChange={setFilter}
            onCreate={() => {
              setMeetSpot(null);
              setModal("create");
            }}
            missions={shownMissions}
            history={live.history}
            onMissionAction={missionAction}
            onFlow={missionFlow}
            onOpenWaypoint={openMissionWaypoint}
            onReplay={replayMission}
            loading={missionsLoading}
          />
        )}
        {tab === "map" && (
          <MapScreen
            blips={crewBlips}
            ghost={ghost}
            onGhostChange={setGhost}
            waypoint={mapTarget?.coordinates}
            waypointLabel={mapTarget?.label}
            onWaypointChange={changeWaypoint}
            nextMission={shownMissions.find(({ waypoint }) => waypoint)}
            places={together.places}
            onMeetUp={(spot) => {
              setMeetSpot(spot);
              setModal("create");
            }}
          />
        )}
        {tab === "admin" && isAdmin && (
          <AdminScreen
            crew={radio.crew}
            members={members}
            userId={userId}
            notify={notify}
            onChanged={() => {
              reloadRoster();
              radio.reload();
            }}
          />
        )}
        {tab === "radio" && (
          <LiveRadio
            members={members}
            userId={userId}
            messages={radio.messages}
            loaded={radio.loaded}
            phrases={quickPhrases}
            vibe={radio.crew?.vibe ?? "No plans. Good vibes."}
            channel={radioWith}
            onChannelChange={setRadioWith}
            onSend={sendRadio}
            onSetVibe={async (vibe) => {
              if (await radio.setVibe(vibe)) notify("NOT SAVED · Check your connection");
            }}
            onOpenMissions={() => setTab("missions")}
            unread={radio.unread}
            hasEarlier={radio.hasEarlier}
            onEarlier={radio.loadEarlier}
            onRead={radio.markRead}
          />
        )}
        {tab === "progress" && (
          <Progress
            loading={missionsLoading}
            history={live.history}
            rank={rank}
            metresTogether={together.metres}
            crewAwards={live.awards.map((award) => ({
              ...award,
              name: award.userId ? nameOf(award.userId).toUpperCase() : null,
            }))}
          />
        )}
        {tab === "settings" && (
          <SettingsScreen
            push={push}
            proximityAlerts={proximityAlerts}
            setProximityAlerts={setProximityAlerts}
            shareUntil={shareUntil}
            setShareUntil={setShareUntil}
            shareError={where.error}
            onAdmin={isAdmin ? () => setTab("admin") : undefined}
            availability={availability}
            setAvailability={setAvailability}
            sound={sound}
            setSound={setSound}
            ghost={ghost}
            setGhost={setGhost}
            accountName={accountName}
            onSignOut={signOut}
            onPushChange={(on) => {
              setPush(on);
              // Phone alerts while the app is in the background need the browser's OK.
              if (on && window.Notification?.permission === "default")
                Notification.requestPermission();
            }}
            onAlertPreview={() => {
              notify("MISSION INVITE · Alerts are on");
              systemAlert("Monkee", "Mission alerts are on");
            }}
          />
        )}
      </AppShell>
      <MissionResult result={shownResult} onClose={() => setResult(null)} />
      {toast && (
        <div key={toast.id} className="crew-toast" role="status">
          <span className="crew-toast-head">
            <span className="crew-toast-badge">
              <Zap size={20} aria-hidden="true" />
            </span>
            <strong>{toast.title}</strong>
          </span>
          {toast.detail && (
            <span className="crew-toast-detail">
              {toast.cue === "heart" && <RelationshipChange size={19} />}
              {toast.detail}
            </span>
          )}
        </div>
      )}
      {/* The game's "+♥" pop-up on the right edge, timed from gameplay. */}
      {heartPops > 0 && (
        <span
          key={heartPops}
          className="heart-pop"
          aria-hidden="true"
          onAnimationEnd={(event) => event.target === event.currentTarget && setHeartPops(0)}
        >
          <RelationshipChange pop />
        </span>
      )}
      <CrewDialogs
        modal={modal}
        onStartFavor={() => setModal("offerFavor")}
        onRadio={radioAction}
        quickPhrases={quickPhrases}
        onPhoto={async (file) => {
          const error = await savePhoto(crewId, userId, file);
          if (error) return notify("PHOTO NOT SAVED · Check your connection");
          loadPhotos();
          notify(file ? "PHOTO UPDATED" : "PHOTO REMOVED");
        }}
        onOfferFavor={async (title, details) => {
          if (await bonds.offer(selected.userId, title, details))
            return notify("NOT SAVED · Check your connection");
          setModal(null);
          setTab("crew");
          notify(`FAVOR STARTED · ${selected.name} will appreciate this`, "star");
        }}
        selected={selected && { ...selected, xp: live.xpOf(selected.userId) }}
        rankName={rank.name}
        alertsLoading={missionsLoading}
        missionAlerts={shownMissions
          .filter(({ status }) => status === "pending")
          .map(({ title, date }) => `${title} · ${date}`)}
        notify={notify}
        onClose={() => setModal(null)}
        onCreate={addMission}
        meetSpot={modal === "create" ? meetSpot : null}
        members={members}
        onSignIn={signedInAs}
        recovering={recovering}
        onSignOut={signOut}
        onOpenNotification={() => {
          setModal(null);
          goToActiveMissions();
        }}
      />
    </PhotoContext.Provider>
  );
}
