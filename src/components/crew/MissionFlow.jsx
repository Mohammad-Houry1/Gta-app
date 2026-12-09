import { Check, CheckCircle2, Clock, Flag, MapPin, ThumbsDown, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./MissionFlow.module.css";

const timeLeft = new Intl.DateTimeFormat("en-LB", {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

function duration(minutes) {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

// A shared mission's actions, following docs/game-rules.md: answer the invite,
// check in from 30 minutes before, end it, then the participants confirm or dispute.
export default function MissionFlow({ mission, onAction, onFlow }) {
  const { flow } = mission;
  const act = (kind) => () => onFlow(kind, mission);
  const cancel = flow.canCancel && flow.state === "active" && (
    <Button variant="ghost" className={styles.cancel} onClick={act("cancel")}>
      <X size={13} /> Cancel mission
    </Button>
  );

  if (flow.state === "confirming") {
    const { report } = flow;
    return (
      <div className={styles.flow}>
        <p className={styles.note}>
          <strong>Ended by {report.by}</strong> · {duration(report.minutes)} ·{" "}
          {flow.participants.length} people · {flow.confirms}/{flow.participants.length} confirmed ·
          votes close {timeLeft.format(new Date(report.closesAt))}
        </p>
        {flow.checkedIn && !flow.myVote ? (
          <div className={styles.actions}>
            <Button onClick={act("confirm")}>
              <CheckCircle2 size={15} /> CONFIRM
            </Button>
            <Button variant="ghost" onClick={act("dispute")}>
              <ThumbsDown size={15} /> DISPUTE
            </Button>
          </div>
        ) : (
          <p className={styles.waiting}>
            {flow.myVote === "confirm"
              ? "You confirmed. Waiting for the crew."
              : flow.myVote === "dispute"
                ? "You disputed it. Waiting for the crew."
                : "The crew is confirming this mission."}
          </p>
        )}
      </div>
    );
  }

  if (flow.checkInOpen) {
    const waitingFor = 2 - flow.participants.length;
    return (
      <div className={styles.flow}>
        <p className={styles.note}>
          {flow.participants.length
            ? `Here: ${flow.participants.join(", ")}`
            : "Check in when you get there."}
        </p>
        <div className={styles.actions}>
          {flow.checkedIn ? (
            <Button disabled={waitingFor > 0} onClick={act("end")}>
              <Flag size={15} /> {waitingFor > 0 ? `WAITING FOR ${waitingFor} MORE` : "END MISSION"}
            </Button>
          ) : (
            <Button onClick={act("checkIn")}>
              <MapPin size={15} /> I'M HERE
            </Button>
          )}
        </div>
        {cancel}
      </div>
    );
  }

  return (
    <div className={styles.flow}>
      <div className={`${styles.actions} ${styles.three}`}>
        <Button
          onClick={() => onAction(mission.id, "accepted")}
          disabled={mission.status === "accepted"}
        >
          <Check size={15} /> {mission.status === "accepted" ? "YOU'RE IN" : "ACCEPT"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => onAction(mission.id, "delayed")}
          disabled={mission.status === "delayed"}
        >
          <Clock size={15} /> DELAY
        </Button>
        <Button
          variant="ghost"
          onClick={() => onAction(mission.id, "declined")}
          disabled={mission.status === "declined"}
        >
          <X size={15} /> {mission.status === "declined" ? "DECLINED" : "DECLINE"}
        </Button>
      </div>
      {cancel}
    </div>
  );
}
