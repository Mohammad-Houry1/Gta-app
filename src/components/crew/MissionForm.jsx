import { useId, useState } from "react";
import { Check, MapPin, Target } from "lucide-react";
import { Button } from "@/components/ui/Button";
import CrewMap from "./CrewMap";
import styles from "./MissionForm.module.css";

const wantedLevels = [
  "Quick coffee",
  "Casual hangout",
  "Night out",
  "Spontaneous adventure",
  "Crazy road trip",
  "Absolute chaos",
];

// `spot` ({ coordinates, label }) prefills the meetup spot, e.g. from the map.
export default function MissionForm({ members, onCreate, spot }) {
  const pickerId = useId();
  const [waypoint, setWaypoint] = useState(spot?.coordinates ?? null);
  const [pinDraft, setPinDraft] = useState(undefined);
  const [error, setError] = useState("");
  const pickerOpen = pinDraft !== undefined;

  function submit(event) {
    event.preventDefault();
    if (pickerOpen) return;
    const fields = new FormData(event.currentTarget);
    if (!fields.get("title").trim() || !fields.get("description").trim()) {
      setError("Enter a mission title and describe the plan.");
    } else if (!waypoint && !fields.get("location").trim()) {
      setError("Name the meetup spot or pick a waypoint.");
    } else {
      onCreate(fields, waypoint);
    }
  }

  return (
    <>
      <h2>New mission</h2>
      <form className="mission-form" onSubmit={submit}>
        <label>
          Mission title
          <input required name="title" placeholder="Give tonight a name" maxLength={60} />
        </label>
        <label>
          The plan
          <textarea required name="description" placeholder="What are we getting into?" />
        </label>
        <div className="form-grid">
          <label>
            When
            <input required type="datetime-local" name="date" />
          </label>
          <label>
            Mission type
            <select name="type">
              <option>MAIN MISSION</option>
              <option>SIDE MISSION</option>
            </select>
          </label>
        </div>
        <fieldset className={styles.location}>
          <legend>Meetup spot</legend>
          <input
            name="location"
            aria-label="Meetup spot"
            defaultValue={spot?.label ?? ""}
            placeholder="Name the spot or pick it on the map"
            maxLength={100}
          />
          <div className={styles.pinActions}>
            <Button
              variant="outline"
              aria-expanded={pickerOpen}
              aria-controls={pickerOpen ? pickerId : undefined}
              onClick={() => setPinDraft(pickerOpen ? undefined : waypoint)}
            >
              <MapPin size={16} aria-hidden="true" />
              {pickerOpen ? "Cancel map pick" : waypoint ? "Change waypoint" : "Pick on map"}
            </Button>
            {waypoint && !pickerOpen && (
              <Button variant="ghost" onClick={() => setWaypoint(null)}>
                Remove waypoint
              </Button>
            )}
          </div>
          {pickerOpen ? (
            <div className={styles.picker} id={pickerId}>
              <CrewMap picker waypoint={pinDraft} onWaypointChange={setPinDraft} />
              <Button
                disabled={!pinDraft}
                onClick={() => {
                  setWaypoint(pinDraft);
                  setPinDraft(undefined);
                  setError("");
                }}
              >
                <Check size={16} aria-hidden="true" /> Use this waypoint
              </Button>
            </div>
          ) : (
            waypoint && (
              <p role="status" className={styles.selected}>
                <Check size={14} aria-hidden="true" /> Waypoint attached
              </p>
            )
          )}
        </fieldset>
        <label>
          Wanted level
          <select name="stars">
            {wantedLevels.map((level, index) => (
              <option value={index + 1} key={level}>
                {"★".repeat(index + 1)}
                {"☆".repeat(5 - index)} {level}
              </option>
            ))}
          </select>
        </label>
        <span className="form-crew">
          Invite preview <span>{members.map(({ name }) => name).join(" · ")}</span>
        </span>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pickerOpen}>
          <Target size={17} aria-hidden="true" /> Create mission
        </Button>
      </form>
    </>
  );
}
