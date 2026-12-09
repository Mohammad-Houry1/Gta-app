import { useCallback, useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import AppShell from "./AppShell";
import CrewDashboard from "./CrewDashboard";
import CrewDialogs from "./CrewDialogs";
import { MapScreen, Missions, Progress, RadioScreen, SettingsScreen } from "./CrewScreens";
import { RelationshipChange } from "./CrewSymbols";
import { Portrait } from "./CrewUI";
import { HudMinimap } from "./CrewMap";
import InstallPrompt from "./InstallPrompt";
import { crew, initialMissions, audioCue } from "./data";

const initialMessages = [
  { name: "Karim", text: "Usual spot tonight?", time: "10:42 PM" },
  { name: "Sarah", text: "Already thinking about the manoushe.", time: "10:43 PM" },
];

const initialHistory = [
  { title: "Sunset, No Plans", date: "Dec 6 · Beirut Corniche", xp: 250 },
  { title: "The Coffee Heist", date: "Dec 4 · Hamra", xp: 150 },
];

const missionDate = new Intl.DateTimeFormat("en-LB", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function CrewApp() {
  const [tab, setTab] = useState("crew");
  const [modal, setModal] = useState(null);
  const [selectedId, setSelectedId] = useState(0);
  const [accountName, setAccountName] = useState("");
  const [favorCompleted, setFavorCompleted] = useState(false);
  const [missions, setMissions] = useState(initialMissions);
  const [sound, setSound] = useState(false);
  const [ghost, setGhost] = useState(false);
  const [mapTarget, setMapTarget] = useState(null);
  const [push, setPush] = useState(true);
  const [proximityAlerts, setProximityAlerts] = useState(true);
  const [toast, setToast] = useState(null);
  const [heartPops, setHeartPops] = useState(0);
  const [linked, setLinked] = useState(false);
  const [messages, setMessages] = useState(initialMessages);
  const [filter, setFilter] = useState("Active");
  const [history, setHistory] = useState(initialHistory);
  const toastTimer = useRef(null);
  const nextMissionId = useRef(initialMissions.length + 1);
  const changeWaypoint = useCallback((coordinates) => {
    setMapTarget(coordinates ? { coordinates } : null);
  }, []);
  const members = crew.map((person) => {
    if (person.id === 0 && accountName) return { ...person, name: accountName };
    if (person.id === 1 && favorCompleted) {
      return { ...person, relationship: Math.min(100, person.relationship + 5) };
    }
    return person;
  });
  const selected = members[selectedId];

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Pop-ups read like the game's objective cards: "TITLE · detail line".
  function notify(message, cue = "notification", person) {
    const [title, detail] = message.split(" · ");
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), title, detail, cue, person });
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

  function missionAction(id, status) {
    setMissions((previous) =>
      previous.map((mission) =>
        mission.id === id
          ? { ...mission, status, ready: status === "accepted" ? 3 : mission.ready }
          : mission,
      ),
    );
    // The full-screen Mission Passed card is hidden for now; outcomes use pop-ups.
    if (status === "accepted") notify("MISSION ACCEPTED · You're in", "star");
    else notify(status === "delayed" ? "MISSION DELAYED · Crew notified" : "INVITATION DECLINED");
  }

  function complete(mission, passed) {
    notify(
      passed ? "MISSION PASSED · +250 XP" : "MISSION FAILED · No XP this time",
      passed ? "passed" : "failed",
    );
    navigator.vibrate?.([40, 60, 100]);
    setMissions((previous) => previous.filter(({ id }) => id !== mission.id));
    if (passed) {
      setHistory((previous) => [
        {
          title: mission.title.replaceAll("\n", " "),
          date: "Today · " + mission.location,
          xp: 250,
          mission,
        },
        ...previous,
      ]);
    }
  }

  function send(message) {
    setMessages((previous) => [...previous, { name: "You", text: message, time: "Now" }]);
    audioCue("click", sound);
  }

  function addMission(form, waypoint) {
    const id = nextMissionId.current++;
    const date = new Date(form.get("date"));
    const mission = {
      id,
      title: form.get("title").trim(),
      description: form.get("description").trim(),
      date: missionDate.format(date),
      location: form.get("location").trim() || "Dropped waypoint",
      waypoint,
      ready: 1,
      players: crew.length,
      stars: Number(form.get("stars")),
      type: form.get("type"),
      status: "pending",
    };
    setMissions((previous) => [mission, ...previous]);
    setModal(null);
    goToActiveMissions();
    notify("MISSION CREATED · Invite preview");
  }

  function replayMission(entry) {
    const id = nextMissionId.current++;
    const template = initialMissions[0];
    setMissions((previous) => [
      ...previous,
      {
        ...template,
        ...entry.mission,
        id,
        title: entry.title,
        waypoint: entry.mission?.waypoint ?? null,
        ready: entry.mission ? 1 : template.ready,
        status: "pending",
      },
    ]);
    setFilter("Active");
    notify("MISSION REPLAY AVAILABLE");
  }

  function openMissionWaypoint(mission) {
    setMapTarget({ coordinates: mission.waypoint, label: mission.location });
    switchTab("map");
  }

  function openNotification(index) {
    const destinations = ["missions", "map", "favor", "progress"];
    const destination = destinations[index];
    setModal(destination === "favor" ? destination : null);
    if (destination === "missions") goToActiveMissions();
    else if (destination !== "favor") setTab(destination);
  }

  return (
    <>
      <AppShell
        tab={tab}
        onTabChange={switchTab}
        onNotifications={() => setModal("notifications")}
        onProfile={() => openProfile(members[0])}
        profileName={members[0].name}
        minimap={tab === "crew" || tab === "map" ? null : <HudMinimap ghost={ghost} />}
      >
        {tab === "crew" && <InstallPrompt />}
        {tab === "crew" && (
          <CrewDashboard
            members={members}
            favorCompleted={favorCompleted}
            mission={missions[0]}
            ghost={ghost}
            linked={linked}
            onInvite={() => setModal("invite")}
            onCreate={() => setModal("create")}
            onMissionAction={missionAction}
            onComplete={complete}
            onOpenWaypoint={openMissionWaypoint}
            onMap={() => switchTab("map")}
            onFavor={() => setModal("favor")}
            onProfile={openProfile}
            onLink={() => {
              setLinked(!linked);
              notify(linked ? "SIGNAL WEAK · 4.2 km away" : "CREW LINKED · In range");
            }}
          />
        )}
        {tab === "missions" && (
          <Missions
            filter={filter}
            onFilterChange={setFilter}
            onCreate={() => setModal("create")}
            missions={missions}
            history={history}
            onMissionAction={missionAction}
            onComplete={complete}
            onOpenWaypoint={openMissionWaypoint}
            onReplay={replayMission}
          />
        )}
        {tab === "map" && (
          <MapScreen
            ghost={ghost}
            onGhostChange={setGhost}
            waypoint={mapTarget?.coordinates}
            waypointLabel={mapTarget?.label}
            onWaypointChange={changeWaypoint}
            notify={notify}
          />
        )}
        {tab === "radio" && <RadioScreen messages={messages} onSend={send} notify={notify} />}
        {tab === "progress" && <Progress history={history} />}
        {tab === "settings" && (
          <SettingsScreen
            push={push}
            setPush={setPush}
            proximityAlerts={proximityAlerts}
            setProximityAlerts={setProximityAlerts}
            sound={sound}
            setSound={setSound}
            ghost={ghost}
            setGhost={setGhost}
            accountName={accountName}
            onAccount={() => {
              if (accountName) {
                setAccountName("");
                notify("DEMO PROFILE SIGNED OUT");
              } else setModal("auth");
            }}
            onAlertPreview={() => notify("MISSION INVITE · Late Night Manoushe Run")}
          />
        )}
      </AppShell>
      {toast && (
        <div key={toast.id} className="crew-toast" role="status">
          <span className="crew-toast-head">
            {toast.person === undefined ? (
              <span className="crew-toast-badge">
                <Zap size={20} aria-hidden="true" />
              </span>
            ) : (
              <Portrait person={toast.person} className="crew-toast-badge" />
            )}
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
        selected={selected}
        notify={notify}
        onClose={() => setModal(null)}
        onCreate={addMission}
        members={members}
        onSignIn={(name) => {
          setAccountName(name);
          setModal(null);
          setTab("crew");
          notify(`DEMO PROFILE · ${name}`);
        }}
        accountName={accountName}
        onOpenAccount={() => setModal("auth")}
        favorScore={members[1].relationship}
        favorCompleted={favorCompleted}
        onCompleteFavor={() => {
          setFavorCompleted(true);
          setModal(null);
          setHeartPops((count) => count + 1);
          notify("FAVOR COMPLETED · Karim appreciated that", "heart", 1);
        }}
        onOpenNotification={openNotification}
      />
    </>
  );
}
