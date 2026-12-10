import { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  Ghost,
  LockKeyhole,
  Navigation,
  Plus,
  Radio,
  Shield,
  Target,
  Zap,
  LogOut,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import CrewMap from "./CrewMap";
import { ListSkeleton, MissionSkeleton, StatsSkeleton } from "./Skeletons";
import { distanceLabel, zoneMiddle } from "./gameMap";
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
  onFlow,
  onOpenWaypoint,
  onReplay,
  loading,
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
      {loading && <MissionSkeleton cards={2} />}
      {!loading && filter === "Active" && missions.length === 0 && (
        <div className="empty-mission">
          <CheckCircle2 aria-hidden="true" />
          <h3>No active missions</h3>
          <p>Plan something and the crew gets the invite.</p>
          <Button onClick={onCreate}>Create a mission</Button>
        </div>
      )}
      {!loading && filter === "History" && history.length === 0 && (
        <div className="empty-mission">
          <CheckCircle2 aria-hidden="true" />
          <h3>No passed missions yet</h3>
          <p>Missions the crew confirms show here with the XP they earned.</p>
        </div>
      )}
      <div className="mission-grid" hidden={loading}>
        {filter === "Active"
          ? missions.map((m) => (
              <MissionCard
                key={m.id}
                mission={m}
                onAction={onMissionAction}
                onFlow={onFlow}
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
  nextMission,
  places,
  onMeetUp,
  blips,
}) {
  // The card shows your pin, else the next mission, else the crew's top spot.
  // null places means the crew's hotspots are still loading.
  const top = places?.[0];
  const spot = waypoint
    ? {
        coordinates: waypoint,
        label: waypointLabel || "Dropped waypoint",
        note: "Your pin · This device",
      }
    : nextMission
      ? {
          coordinates: nextMission.waypoint,
          label: nextMission.location,
          note: `Next mission · ${nextMission.title} · ${nextMission.date}`,
        }
      : top
        ? {
            coordinates: zoneMiddle(top.zone),
            label: top.name,
            note: `The usual spot · ${top.hours} h together this month`,
          }
        : null;
  return (
    <>
      <div className="view-toolbar">
        <span className="eyebrow">
          <i className="live-dot" /> CREW RADAR
        </span>
        <div className="setting-inline">
          <Ghost size={17} /> Ghost mode
          <Toggle checked={ghost} onChange={onGhostChange} label="Ghost mode" />
        </div>
      </div>
      <CrewMap
        ghost={ghost}
        waypoint={waypoint}
        onWaypointChange={onWaypointChange}
        target={nextMission?.waypoint}
        places={places}
        blips={blips}
      />
      <div className={styles.mapDestination}>
        <div>
          <h2>{spot?.label ?? "No spot yet"}</h2>
          <p>{spot?.note ?? "Tap the map to drop a pin, then plan a meetup there."}</p>
        </div>
        <Button
          onClick={() => onMeetUp(spot && { coordinates: spot.coordinates, label: spot.label })}
        >
          <Navigation size={17} /> MEET UP HERE
        </Button>
      </div>
    </>
  );
}

const dayKey = (date) => new Date(date).toDateString();

// Days in a row with a passed mission, counting back from today (or yesterday).
function streakDays(history) {
  const days = new Set(history.map(({ mission }) => dayKey(mission.row.finished_at)));
  const day = new Date();
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(day))) {
    count += 1;
    day.setDate(day.getDate() - 1);
  }
  return count;
}

const hoursLabel = (minutes) => `${Math.round((minutes / 60) * 10) / 10}`;

// Every number comes from the crew's passed missions, except `metresTogether`:
// how far you've moved with a crew member in range (null while it loads).
export function Progress({ history, rank, crewAwards, metresTogether, loading }) {
  if (loading)
    return (
      <>
        <StatsSkeleton />
        <div className="section-title history-heading">
          <h2>RECENT MISSIONS</h2>
        </div>
        <ListSkeleton label="Loading missions" />
      </>
    );
  const minutes = history.map(({ mission }) => mission?.flow?.report?.minutes ?? 0);
  const longest = Math.max(0, ...minutes);
  const streak = streakDays(history);
  const stats = [
    ["MISSIONS PASSED", String(history.length), Target],
    ["HOURS TOGETHER", hoursLabel(minutes.reduce((total, value) => total + value, 0)), Clock],
    ["CREW STREAK", `${streak} day${streak === 1 ? "" : "s"}`, Flame],
    [
      "DISTANCE TOGETHER",
      metresTogether === null ? "…" : distanceLabel(metresTogether),
      Navigation,
    ],
  ];
  // [title, how to get it, icon, unlocked]
  const awards = [
    ["THE DAY ONES", `Reach crew rank 4 · Now rank ${rank.level}`, Shield, rank.level >= 4],
    [
      "NEVER A DULL MOMENT",
      `Complete 20 missions · ${Math.min(history.length, 20)}/20`,
      Zap,
      history.length >= 20,
    ],
    [
      "LONGEST HANGOUT",
      longest ? `${hoursLabel(longest)} h on one mission` : "Pass a mission together",
      Clock,
      longest > 0,
    ],
  ];
  return (
    <>
      <div className="stats-grid">
        {stats.map(([label, value, Icon]) => (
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
        {awards.map(([title, desc, Icon, unlocked]) => (
          <div className="achievement" key={title} data-locked={!unlocked || undefined}>
            <Icon size={30} />
            <h2>{title}</h2>
            <p>{desc}</p>
            <span>{unlocked ? "AWARD UNLOCKED" : "LOCKED"}</span>
          </div>
        ))}
      </div>
      <div className="section-title history-heading">
        <h2>CREW AWARDS</h2>
        <span>Last 30 days</span>
      </div>
      <div className="achievement-grid">
        {crewAwards.map(({ title, detail, name }) => (
          <div className="achievement" key={title} data-locked={!name || undefined}>
            <Trophy size={30} />
            <h2>{title}</h2>
            <p>{detail}</p>
            <span>{name ?? "NOBODY YET"}</span>
          </div>
        ))}
      </div>
      <div className="section-title history-heading">
        <h2>RECENT MISSIONS</h2>
      </div>
      {history.length === 0 && (
        <p className="history-empty">Passed missions show here with the XP they earned.</p>
      )}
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
  "Crew proximity alerts": "Tells you when a friend sharing their location is within 150 m.",
  "Share my location":
    "Your crew sees you on their map while the app is open. Ghost mode stops it.",
  "Menu sounds": "Plays clicks and cues as you move through the app.",
  "Ghost mode": "Turns GPS off and hides your position, even on your own map.",
  "Share location with": "Only your crew will ever see where you are.",
  Availability: "What the crew sees next to your name while you have the app open.",
};
// Location sharing: off, for a while, or whenever the app is open.
const shareOptions = ["Off", "1 hour", "Until midnight", "While the app is open"];
function shareEnd(label) {
  if (label === "1 hour") return Date.now() + 3600000;
  if (label === "Until midnight") return new Date().setHours(24, 0, 0, 0);
  return label === "Off" ? null : "open";
}
function shareLabel(until) {
  if (until === "open") return shareOptions[3];
  if (!until || until < Date.now()) return "Off";
  return until - Date.now() <= 3600000 ? "1 hour" : "Until midnight";
}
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
  onPushChange,
  proximityAlerts,
  setProximityAlerts,
  shareUntil,
  setShareUntil,
  shareError,
  onAdmin,
  availability,
  setAvailability,
  sound,
  setSound,
  ghost,
  setGhost,
  accountName,
  onSignOut,
  onAlertPreview,
}) {
  const [active, setActive] = useState("Mission notifications");
  const row = (label) => ({ label, active: active === label, onActivate: () => setActive(label) });
  return (
    <div className={`settings-layout ${styles.settings}`}>
      <section>
        <SectionTitle title="Notifications & Audio" />
        {[
          ["Mission notifications", push, onPushChange],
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
        <SettingRow {...row("Share my location")}>
          <Picker
            label="Share my location"
            options={shareOptions}
            value={shareLabel(shareUntil)}
            onChange={(label) => setShareUntil(shareEnd(label))}
          />
        </SettingRow>
        {shareError && <p role="alert">{shareError}</p>}
        <SettingRow {...row("Availability")}>
          <Picker
            label="Availability"
            options={availabilities}
            value={availability}
            onChange={setAvailability}
          />
        </SettingRow>
        {onAdmin && (
          <div className="history-heading">
            <SectionTitle title="Crew admin" />
            <p>Rename the crew, manage members and invite codes, and edit quick transmissions.</p>
            <Button variant="outline" onClick={onAdmin}>
              <Shield size={17} aria-hidden="true" /> Open crew admin
            </Button>
          </div>
        )}
        <div className="history-heading">
          <SectionTitle title="Account" />
          <p>Signed in · {accountName}</p>
          <Button variant="outline" onClick={onSignOut}>
            <LogOut size={17} aria-hidden="true" /> Sign out
          </Button>
        </div>
      </section>
      <div className="privacy-panel">
        {ghost ? <Ghost size={32} aria-hidden="true" /> : <Shield size={32} aria-hidden="true" />}
        <h2>{ghost ? "Ghost Mode On" : "Crew Visibility"}</h2>
        <p>
          {ghost
            ? "GPS is off and your position is hidden."
            : shareUntil
              ? "Your crew sees you on their map while you share your location."
              : "Your location only shows on your own map. Share it in Location & Privacy."}
        </p>
      </div>
    </div>
  );
}
