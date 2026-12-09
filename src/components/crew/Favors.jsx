import { useState } from "react";
import { Check, Coffee, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RelationshipChange } from "./CrewSymbols";
import { Portrait } from "./CrewUI";
import styles from "./Favors.module.css";

// Favors that involve you, laid out like the game's objective card. You do a
// favor for a friend, mark it done, and they confirm it: +5 relationship.
// `onAct(kind, favor)` with kind complete, cancel or confirm.
export function FavorCards({ favors, userId, members, onAct }) {
  const person = (id) => members.find((member) => member.userId === id);
  const mine = favors.filter(
    ({ created_by, for_user, state }) =>
      state !== "confirmed" && (created_by === userId || for_user === userId),
  );
  return mine.map((favor) => {
    const doing = favor.created_by === userId;
    const other = person(doing ? favor.for_user : favor.created_by);
    const name = other?.name ?? "Someone";
    const line = doing
      ? favor.state === "open"
        ? `${name} will appreciate this`
        : `Waiting for ${name} to confirm`
      : favor.state === "open"
        ? `${name} is doing you a favor`
        : `${name} says it's done`;
    return (
      <article key={favor.id} className={`appreciation ${styles.card}`}>
        <span className="appreciation-head">
          <Portrait person={other?.id ?? 0} name={name} className="appreciation-portrait" />
          <strong>{favor.title}</strong>
        </span>
        <span className="appreciation-reward">
          <RelationshipChange size={19} /> {line}
        </span>
        {favor.details && <span className="appreciation-detail">{favor.details}</span>}
        {doing && favor.state === "open" && (
          <span className={styles.actions}>
            <Button onClick={() => onAct("complete", favor)}>
              <Check size={15} /> DONE
            </Button>
            <Button variant="ghost" onClick={() => onAct("cancel", favor)}>
              <X size={15} /> DROP
            </Button>
          </span>
        )}
        {!doing && favor.state === "done" && (
          <span className={styles.actions}>
            <Button onClick={() => onAct("confirm", favor)}>
              <Check size={15} /> CONFIRM · +5
            </Button>
          </span>
        )}
      </article>
    );
  });
}

export function FavorForm({ friend, onOffer }) {
  const [error, setError] = useState("");
  return (
    <>
      <div className="modal-symbol">
        <Coffee size={35} />
      </div>
      <h2>A favor for {friend.name}</h2>
      <p className="favor-heart">
        <RelationshipChange size={19} /> {friend.name} will appreciate this
      </p>
      <form
        className="mission-form"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const title = fields.get("title").trim();
          if (!title) return setError("Say what you'll do.");
          onOffer(title, fields.get("details").trim());
        }}
      >
        <label>
          What will you do?
          <input name="title" placeholder="Pick up his usual order" maxLength={80} />
        </label>
        <label>
          Details
          <textarea name="details" placeholder="Optional" maxLength={300} />
        </label>
        {error && <p role="alert">{error}</p>}
        <p>When it's done, {friend.name} confirms it and you both get +5 relationship.</p>
        <Button type="submit">
          <Check size={17} /> START FAVOR
        </Button>
      </form>
    </>
  );
}
