import { Briefcase, MessageCircle, Navigation, Smile, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RelationshipHeart } from "./CrewSymbols";
import styles from "./MeetUp.module.css";

const moodIcons = { Available: Smile, "On his way": Navigation, Working: Briefcase };

function Tile({ person, selected }) {
  const Mood = moodIcons[person.status] ?? Smile;
  return (
    <figure className={styles.tile} data-selected={selected}>
      <span className={`${styles.face} portrait-${person.id}`} aria-hidden="true">
        {person.name[0]}
      </span>
      <figcaption>{person.name}</figcaption>
      <span className={styles.mood} title={person.status}>
        <Mood size={15} aria-hidden="true" />
      </span>
    </figure>
  );
}

export default function MeetUp({ you, friend, onMeetUp, onCheckIn }) {
  return (
    <section className={styles.meetUp} aria-label={`Meet up with ${friend.name}`}>
      <div className={styles.actions}>
        <Button variant="ghost" className={styles.action} onClick={onMeetUp}>
          MEET UP
          <span className={styles.chipMeet}>
            <Users size={20} aria-hidden="true" />
          </span>
        </Button>
        <Button variant="ghost" className={styles.action} onClick={onCheckIn}>
          CHECK IN
          <span className={styles.chipCheck}>
            <MessageCircle size={20} aria-hidden="true" />
          </span>
        </Button>
      </div>
      <div className={styles.pairRow}>
        <div className={styles.pair}>
          <Tile person={you} />
          {friend.relationship !== null && (
            <span className={styles.heart}>
              <RelationshipHeart size={46} score={friend.relationship} />
            </span>
          )}
          <Tile person={friend} selected />
        </div>
      </div>
    </section>
  );
}
