import { Check, CheckCircle2, Clock, MapPin, Star, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";

function MissionStatus({ status }) {
  const label = { accepted: "You're in", delayed: "Delayed", declined: "Declined" }[status];
  return label && <span className="mission-tag">{label}</span>;
}

function Stars({ count = 3 }) {
  return (
    <span className="wanted-stars" aria-label={`${count} of 6 wanted stars`}>
      {Array.from({ length: 6 }, (_, i) => (
        <Star
          key={i}
          size={13}
          className={i < count ? "star-active" : ""}
          fill={i < count ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

export default function MissionCard({ mission, onAction, onComplete }) {
  return (
    <article className={`mission-card ${mission.status === "accepted" ? "mission-accepted" : ""}`}>
      <div className="mission-card-top">
        <span>
          <i /> {mission.type}
        </span>
        <Stars count={mission.stars} />
      </div>
      <div className="mission-card-content">
        <MissionStatus status={mission.status} />
        <h2>{mission.title.replaceAll("\n", " ")}</h2>
        <p>{mission.description}</p>
        <div className="mission-details">
          <span>
            <Clock size={14} />
            {mission.date}
          </span>
          <span>
            <MapPin size={14} />
            {mission.location}
          </span>
        </div>
        <div className="mission-ready">
          <div className="avatar-stack">
            {[0, 1, 2, 3].map((i) => (
              <Portrait key={i} person={i} className={i >= mission.ready ? "not-ready" : ""} />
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
      <div className="mission-actions">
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
    </article>
  );
}
