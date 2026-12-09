import { ArrowUpRight, Check, CheckCircle2, Clock, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";
import { crew } from "./data";
import MissionFlow from "./MissionFlow";
import { WantedStar } from "./CrewSymbols";
import styles from "./MissionCard.module.css";

function MissionStatus({ status }) {
  const label = { accepted: "You're in", delayed: "Delayed", declined: "Declined" }[status];
  return label && <span className={styles.status}>{label}</span>;
}

// Game star states: hollow = not answered yet, solid = you're in, flashing = delayed.
const starModes = { accepted: "solid", delayed: "flashing" };

function Stars({ count = 3, status }) {
  const mode = starModes[status] ?? "hollow";
  return (
    // Keyed by mode so a state change replays the pop-in.
    <span
      key={mode}
      className={styles.stars}
      data-mode={mode}
      role="img"
      aria-label={`${count} of 6 wanted stars, ${mode}`}
    >
      {/* Like the HUD: lit stars sit on the right, unlit ones fill in on the left. */}
      {Array.from({ length: 6 }, (_, i) => (
        <WantedStar key={i} index={5 - i} active={i >= 6 - count} />
      ))}
    </span>
  );
}

// Sample missions show the sample crew, the first `ready` of them in.
function sampleFaces(ready) {
  return crew.map(({ name }, i) => ({ name, ready: i < ready }));
}

export default function MissionCard({ mission, onAction, onComplete, onOpenWaypoint, onFlow }) {
  const title = mission.title.replaceAll("\n", " ");
  return (
    <article className={styles.card} data-status={mission.status}>
      <div className={styles.header}>
        <span>
          <i aria-hidden="true" /> {mission.type}
        </span>
        <Stars count={mission.stars} status={mission.status} />
      </div>
      <div className={styles.content}>
        <MissionStatus status={mission.status} />
        <h2>{title}</h2>
        <p>{mission.description}</p>
        <div className={styles.details}>
          <span>
            <Clock size={14} aria-hidden="true" />
            {mission.date}
          </span>
          {mission.waypoint ? (
            <Button
              variant="ghost"
              className={styles.waypoint}
              aria-label={`Open waypoint for ${title}`}
              onClick={() => onOpenWaypoint(mission)}
            >
              <MapPin size={14} aria-hidden="true" />
              <span>{mission.location}</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Button>
          ) : (
            <span>
              <MapPin size={14} aria-hidden="true" />
              {mission.location}
            </span>
          )}
        </div>
        <div className={styles.ready}>
          <div className={styles.avatars}>
            {(mission.faces ?? sampleFaces(mission.ready)).map(({ name, ready }, i) => (
              <Portrait key={i} person={i} name={name} className={ready ? "" : styles.notReady} />
            ))}
          </div>
          <span>
            <strong>
              {mission.ready}/{mission.players}
            </strong>{" "}
            PLAYERS READY
          </span>
        </div>
      </div>
      {mission.flow ? (
        <MissionFlow mission={mission} onAction={onAction} onFlow={onFlow} />
      ) : (
        <div className={styles.actions}>
          {mission.status === "accepted" ? (
            <>
              <Button onClick={() => onComplete(mission, true)}>
                <CheckCircle2 size={15} /> COMPLETE
              </Button>
              <Button variant="ghost" onClick={() => onComplete(mission, false)}>
                <X size={15} /> CANCEL
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => onAction(mission.id, "accepted")}>
                <Check size={15} /> ACCEPT
              </Button>
              <Button variant="ghost" onClick={() => onAction(mission.id, "delayed")}>
                <Clock size={15} /> DELAY
              </Button>
              <Button
                variant="ghost"
                onClick={() => onAction(mission.id, "declined")}
                disabled={mission.status === "declined"}
              >
                <X size={15} /> {mission.status === "declined" ? "DECLINED" : "DECLINE"}
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
