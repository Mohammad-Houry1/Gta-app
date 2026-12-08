import {
  CheckCircle2,
  ChevronRight,
  Coffee,
  Flame,
  Heart,
  Link2,
  Plus,
  Radio,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import CrewMap from "./CrewMap";
import MissionCard from "./MissionCard";
import { Portrait, SectionTitle } from "./CrewUI";
import { crew } from "./data";
import styles from "./CrewDashboard.module.css";

function CrewRoster({ onProfile }) {
  return (
    <section className="section-block">
      <SectionTitle icon={Users} title="Crew Members">
        <span>3 / 4 online</span>
      </SectionTitle>
      <div className="friends-list">
        {crew.map((person) => (
          <Button
            key={person.id}
            variant="ghost"
            className="friend-row"
            onClick={() => onProfile(person)}
          >
            <span className="portrait-wrap">
              <Portrait person={person.id} />
              <i className={person.id === 3 ? "status-away" : "status-online"} />
            </span>
            <span className="friend-info">
              <strong>
                {person.name}
                {person.id === 0 && <small>You</small>}
              </strong>
              <span>{person.status}</span>
              <small>{person.distance}</small>
            </span>
            {person.id === 0 ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <span className="relationship-mini">
                <Heart size={14} fill="currentColor" aria-hidden="true" />
                <span>{person.relationship}%</span>
              </span>
            )}
          </Button>
        ))}
      </div>
    </section>
  );
}

function CrewLink({ linked, onLink }) {
  return (
    <section className={`link-panel ${linked ? "is-linked" : ""}`}>
      <SectionTitle icon={Link2} title="Crew Link">
        <span className="signal-label">{linked ? "In range" : "Weak signal"}</span>
      </SectionTitle>
      <div className="link-portraits">
        <Portrait person={0} />
        <span className="energy-line">
          <Zap size={18} aria-hidden="true" />
        </span>
        <Portrait person={3} />
      </div>
      <p>{linked ? "You and Jad are now linked." : "Jad is 4.2 km away."}</p>
      <Button variant="ghost" className="link-button" onClick={onLink}>
        {linked ? "Ping Jad again" : "Ping Jad"} <Radio size={15} aria-hidden="true" />
      </Button>
    </section>
  );
}

export default function CrewDashboard({
  mission,
  ghost,
  linked,
  onInvite,
  onCreate,
  onMissionAction,
  onComplete,
  onMap,
  onFavor,
  onProfile,
  onLink,
}) {
  return (
    <>
      <div className="session-strip">
        <span>
          <i className="live-dot" /> Crew online
        </span>
        <Button variant="ghost" onClick={onInvite}>
          <Plus size={16} aria-hidden="true" /> Invite a friend
        </Button>
      </div>
      <div className={styles.dashboard}>
        <div className={styles.column}>
          <section className={styles.briefing} aria-label="Crew briefing">
            <CrewMap compact ghost={ghost} onOpenMap={onMap} />
            {mission ? (
              <div className={styles.mission}>
                <MissionCard mission={mission} onAction={onMissionAction} onComplete={onComplete} />
              </div>
            ) : (
              <div className={`${styles.mission} empty-mission`}>
                <CheckCircle2 aria-hidden="true" />
                <h3>All caught up</h3>
                <Button onClick={onCreate}>Create a mission</Button>
              </div>
            )}
          </section>
          <Button variant="ghost" className="appreciation" onClick={onFavor}>
            <span className="appreciation-icon">
              <Coffee size={21} aria-hidden="true" />
            </span>
            <span className="appreciation-copy">
              <strong>Pick up his usual order</strong>
              <span>
                <Heart size={12} fill="currentColor" aria-hidden="true" /> Karim will appreciate
                this
              </span>
            </span>
            <ChevronRight size={17} aria-hidden="true" />
          </Button>
        </div>
        <div className={styles.column}>
          <CrewRoster onProfile={onProfile} />
          <CrewLink linked={linked} onLink={onLink} />
          <div className="daily-stat">
            <Flame size={22} aria-hidden="true" />
            <div>
              <strong>7-day streak</strong>
              <span>Your longest crew streak yet.</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
