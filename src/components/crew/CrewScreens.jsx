import { useState } from "react";
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  Flame,
  Ghost,
  LockKeyhole,
  Navigation,
  Plus,
  Radio,
  Send,
  Shield,
  Target,
  Zap,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import CrewMap from "./CrewMap";
import MissionCard from "./MissionCard";
import { Picker, Portrait, SectionTitle, Toggle } from "./CrewUI";
import styles from "./CrewScreens.module.css";

export function Missions({
  filter,
  onFilterChange,
  onCreate,
  missions,
  history,
  onMissionAction,
  onComplete,
  onOpenWaypoint,
  onReplay,
}) {
  return (
    <>
      <div className="view-toolbar">
        <div className="segmented" role="group" aria-label="Mission filter">
          {["Active", "History"].map((t) => (
            <Button
              variant="ghost"
              aria-pressed={filter === t}
              key={t}
              onClick={() => onFilterChange(t)}
            >
              {t}
            </Button>
          ))}
        </div>
        <Button onClick={onCreate}>
          <Plus size={16} /> NEW MISSION
        </Button>
      </div>
      <div className="mission-grid">
        {filter === "Active"
          ? missions.map((m) => (
              <MissionCard
                key={m.id}
                mission={m}
                onAction={onMissionAction}
                onComplete={onComplete}
                onOpenWaypoint={onOpenWaypoint}
              />
            ))
          : history.map((m, i) => (
              <div className="history-item" key={i}>
                <CheckCircle2 />
                <div>
                  <span className="eyebrow">MISSION PASSED</span>
                  <h2>{m.title}</h2>
                  <p>{m.date}</p>
                </div>
                <strong>+{m.xp} XP</strong>
                <Button
                  variant="ghost"
                  aria-label={`Replay ${m.title}`}
                  onClick={() => onReplay(m)}
                >
                  <Radio size={16} />
                </Button>
              </div>
            ))}
      </div>
    </>
  );
}

export function MapScreen({
  ghost,
  onGhostChange,
  waypoint,
  waypointLabel,
  onWaypointChange,
  notify,
}) {
  const destination = waypoint ? waypointLabel || "Dropped waypoint" : "Furn Beaino";
  return (
    <>
      <div className="view-toolbar">
        <span className="eyebrow">
          <i className="live-dot" /> BEIRUT RADAR
        </span>
        <div className="setting-inline">
          <Ghost size={17} /> Ghost mode
          <Toggle checked={ghost} onChange={onGhostChange} label="Ghost mode" />
        </div>
      </div>
      <CrewMap ghost={ghost} waypoint={waypoint} onWaypointChange={onWaypointChange} />
      <div className={styles.mapDestination}>
        <div>
          <h2>{waypointLabel || (waypoint ? "Selected waypoint" : "The usual spot")}</h2>
          <p>{waypoint ? "Waypoint · This device" : "Furn Beaino · Hamra, Beirut"}</p>
        </div>
        <Button onClick={() => notify(`MEET UP INVITE PREVIEW · ${destination}`)}>
          <Navigation size={17} /> MEET UP HERE
        </Button>
      </div>
    </>
  );
}

export function RadioScreen({ messages, onSend, notify }) {
  const [text, setText] = useState("");
  return (
    <div className="radio-layout">
      <section className="chat-panel">
        <div className="section-title">
          <h2>
            <Radio size={18} /> CREW FREQUENCY
          </h2>
          <span>PRIVATE CHANNEL</span>
        </div>
        <div className="chat-messages">
          {messages.map((m, i) => (
            <div className={`chat-message ${m.name === "You" ? "own" : ""}`} key={i}>
              <Portrait person={m.name === "Karim" ? 1 : m.name === "Sarah" ? 2 : 0} />
              <div>
                <small>
                  {m.name} <span>{m.time}</span>
                </small>
                <p>{m.text}</p>
              </div>
            </div>
          ))}
        </div>
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) {
              onSend(text.trim());
              setText("");
            }
          }}
        >
          <input
            aria-label="Message the crew"
            placeholder="Tune in to the crew…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button size="icon" aria-label="Send message" type="submit">
            <Send size={17} />
          </Button>
        </form>
      </section>
      <section>
        <div className="section-title">
          <h2>QUICK TRANSMISSIONS</h2>
        </div>
        <div className="quick-actions">
          {[
            "I'm outside.",
            "On my way.",
            "Running late.",
            "Come downstairs.",
            "Where are you?",
            "Let's go.",
          ].map((t) => (
            <Button variant="ghost" key={t} onClick={() => onSend(t)}>
              {t}
              <ArrowUpRight size={16} />
            </Button>
          ))}
        </div>
        <div className="radio-vibe">
          <Radio size={32} />
          <span className="eyebrow">TONIGHT’S FREQUENCY</span>
          <h2>
            NO PLANS.
            <br />
            GOOD VIBES.
          </h2>
          <Button variant="ghost" onClick={() => notify("VIBE UPDATED · Night drive")}>
            NIGHT DRIVE <ChevronRight size={15} />
          </Button>
        </div>
      </section>
    </div>
  );
}

export function Progress({ history }) {
  return (
    <>
      <div className="stats-grid">
        {[
          ["MISSIONS PASSED", String(22 + history.length), Target],
          ["HOURS TOGETHER", "128", Clock],
          ["CREW STREAK", "7 days", Flame],
          ["DISTANCE TOGETHER", "342 km", Navigation],
        ].map(([label, value, Icon]) => (
          <div className="stat-item" key={label}>
            <Icon size={24} />
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="section-title">
        <h2>CREW HIGHLIGHTS</h2>
      </div>
      <div className="achievement-grid">
        {[
          ["THE DAY ONES", "Reach crew rank 4", Shield],
          ["NEVER A DULL MOMENT", "Complete 20 missions", Zap],
          ["COFFEE CONNECTION", "Complete 10 favors", Coffee],
        ].map(([title, desc, Icon]) => (
          <div className="achievement" key={title}>
            <Icon size={30} />
            <h2>{title}</h2>
            <p>{desc}</p>
            <span>AWARD UNLOCKED</span>
          </div>
        ))}
      </div>
      <div className="section-title history-heading">
        <h2>RECENT MISSIONS</h2>
      </div>
      {history.map((m, i) => (
        <div className="history-item" key={i}>
          <CheckCircle2 />
          <div>
            <h3>{m.title}</h3>
            <p>{m.date}</p>
          </div>
          <strong>+{m.xp} XP</strong>
        </div>
      ))}
    </>
  );
}

const settingDescriptions = {
  "Mission notifications": "Get a heads-up when the crew posts or changes a mission.",
  "Crew proximity alerts": "Tells you when a crew member is close by.",
  "Menu sounds": "Plays clicks and cues as you move through the app.",
  "Ghost mode": "Hides your pin from the crew until you turn it off.",
  "Share location with": "Only your crew can ever see where you are.",
  "Sharing duration": "How long your location stays shared before it stops on its own.",
  Availability: "What the crew sees next to your name.",
};
const durations = ["This session", "1 hour", "Until midnight"];
const availabilities = ["Available", "Busy", "Sleeping", "Working", "Driving"];

// One settings row. The selected row gets the white highlight and shows its
// description underneath, like the game's settings preview text.
function SettingRow({ label, active, onActivate, children }) {
  return (
    <div
      className="setting-row"
      data-active={active}
      onPointerEnter={onActivate}
      onFocus={onActivate}
      onClick={onActivate}
    >
      <span>{label}</span>
      <span className="setting-control">{children}</span>
      {active && <p className="setting-description">{settingDescriptions[label]}</p>}
    </div>
  );
}

function OnOff({ label, checked, onChange }) {
  return (
    <>
      <span className="setting-state">{checked ? "On" : "Off"}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </>
  );
}

export function SettingsScreen({
  push,
  setPush,
  proximityAlerts,
  setProximityAlerts,
  sound,
  setSound,
  ghost,
  setGhost,
  accountName,
  onAccount,
  onAlertPreview,
}) {
  const [active, setActive] = useState("Mission notifications");
  const [duration, setDuration] = useState(durations[0]);
  const [availability, setAvailability] = useState(availabilities[0]);
  const row = (label) => ({ label, active: active === label, onActivate: () => setActive(label) });
  return (
    <div className={`settings-layout ${styles.settings}`}>
      <section>
        <SectionTitle title="Notifications & Audio" />
        {[
          ["Mission notifications", push, setPush],
          ["Crew proximity alerts", proximityAlerts, setProximityAlerts],
          ["Menu sounds", sound, setSound],
        ].map(([label, value, setter]) => (
          <SettingRow key={label} {...row(label)}>
            <OnOff label={label} checked={value} onChange={setter} />
          </SettingRow>
        ))}
        <div className="setting-row">
          <Button variant="ghost" disabled={!push} onClick={onAlertPreview}>
            <Bell size={16} aria-hidden="true" /> Preview mission alert
          </Button>
        </div>
        <div className="section-title history-heading">
          <h2>LOCATION & PRIVACY</h2>
        </div>
        <SettingRow {...row("Ghost mode")}>
          <OnOff label="Ghost mode" checked={ghost} onChange={setGhost} />
        </SettingRow>
        <SettingRow {...row("Share location with")}>
          <strong>
            Crew only <LockKeyhole size={13} />
          </strong>
        </SettingRow>
        <SettingRow {...row("Sharing duration")}>
          <Picker
            label="Sharing duration"
            options={durations}
            value={duration}
            onChange={setDuration}
          />
        </SettingRow>
        <SettingRow {...row("Availability")}>
          <Picker
            label="Availability"
            options={availabilities}
            value={availability}
            onChange={setAvailability}
          />
        </SettingRow>
        <div className="history-heading">
          <SectionTitle title="Account preview" />
          {accountName && <p>Demo profile · {accountName}</p>}
          <Button variant="outline" onClick={onAccount}>
            {accountName && <LogOut size={17} aria-hidden="true" />}
            {accountName ? "Sign out" : "Sign in or register"}
          </Button>
        </div>
      </section>
      <div className="privacy-panel">
        {ghost ? <Ghost size={32} aria-hidden="true" /> : <Shield size={32} aria-hidden="true" />}
        <h2>{ghost ? "Ghost Mode On" : "Crew Visibility"}</h2>
        <p>
          {ghost
            ? "Your pin is hidden on the demo map."
            : "Your pin appears alongside the crew on the demo map."}
        </p>
      </div>
    </div>
  );
}
