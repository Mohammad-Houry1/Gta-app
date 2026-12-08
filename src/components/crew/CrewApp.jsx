import { useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import AppShell from "./AppShell";
import CrewDashboard from "./CrewDashboard";
import CrewDialogs from "./CrewDialogs";
import MissionResult from "./MissionResult";
import { MapScreen, Missions, Progress, RadioScreen, SettingsScreen } from "./CrewScreens";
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
  const [selected, setSelected] = useState(crew[0]);
  const [missions, setMissions] = useState(initialMissions);
  const [sound, setSound] = useState(false);
  const [ghost, setGhost] = useState(false);
  const [push, setPush] = useState(true);
  const [proximityAlerts, setProximityAlerts] = useState(true);
  const [toast, setToast] = useState("");
  const [result, setResult] = useState(null);
  const [linked, setLinked] = useState(false);
  const [messages, setMessages] = useState(initialMessages);
  const [filter, setFilter] = useState("Active");
  const [history, setHistory] = useState(initialHistory);
  const toastTimer = useRef(null);
  const nextMissionId = useRef(initialMissions.length + 1);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  function notify(message) {
    clearTimeout(toastTimer.current);
    setToast(message);
    audioCue("notification", sound);
    navigator.vibrate?.(30);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }

  function switchTab(id) {
    setTab(id);
    audioCue("click", sound);
  }

  function openProfile(person) {
    setSelected(person);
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
    if (status === "accepted") {
      setResult("accepted");
      audioCue("notification", sound);
    } else {
      notify(status === "delayed" ? "MISSION DELAYED · Crew notified" : "INVITATION DECLINED");
    }
  }

  function complete(mission, passed) {
    const outcome = passed ? "passed" : "failed";
    setResult(outcome);
    audioCue(outcome, sound);
    navigator.vibrate?.([40, 60, 100]);
    setMissions((previous) => previous.filter(({ id }) => id !== mission.id));
    if (passed) {
      setHistory((previous) => [
        {
          title: mission.title.replaceAll("\n", " "),
          date: "Today · " + mission.location,
          xp: 250,
        },
        ...previous,
      ]);
    }
  }

  function send(message) {
    setMessages((previous) => [...previous, { name: "You", text: message, time: "Now" }]);
    audioCue("click", sound);
  }

  function addMission(form) {
    const id = nextMissionId.current++;
    const date = new Date(form.get("date"));
    const mission = {
      id,
      title: form.get("title").trim(),
      description: form.get("description").trim(),
      date: missionDate.format(date),
      location: form.get("location").trim(),
      ready: 1,
      players: crew.length,
      stars: Number(form.get("stars")),
      type: form.get("type"),
      status: "pending",
    };
    setMissions((previous) => [...previous, mission]);
    setModal(null);
    goToActiveMissions();
    notify("NEW MISSION AVAILABLE · Crew invited");
  }

  function replayMission(mission) {
    const id = nextMissionId.current++;
    setMissions((previous) => [...previous, { ...initialMissions[0], id, title: mission.title }]);
    setFilter("Active");
    notify("MISSION REPLAY AVAILABLE");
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
        onProfile={() => openProfile(crew[0])}
      >
        {tab === "crew" && (
          <CrewDashboard
            mission={missions[0]}
            ghost={ghost}
            linked={linked}
            onInvite={() => setModal("invite")}
            onCreate={() => setModal("create")}
            onMissionAction={missionAction}
            onComplete={complete}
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
            onReplay={replayMission}
          />
        )}
        {tab === "map" && <MapScreen ghost={ghost} onGhostChange={setGhost} notify={notify} />}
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
            onLeave={() => setModal("auth")}
            onAlertPreview={() => notify("MISSION INVITE · Late Night Manoushe Run")}
          />
        )}
      </AppShell>
      {toast && (
        <div className="crew-toast" role="status">
          <Zap size={18} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
      <MissionResult result={result} onClose={() => setResult(null)} />
      <CrewDialogs
        modal={modal}
        selected={selected}
        notify={notify}
        onClose={() => setModal(null)}
        onCreate={addMission}
        onSignIn={() => {
          setModal(null);
          setTab("crew");
          notify("WELCOME BACK · Mohamad");
        }}
        onOpenNotification={openNotification}
      />
    </>
  );
}
