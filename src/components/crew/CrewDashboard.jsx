import { CheckCircle2, ChevronRight, Flame, Link2, Plus, Radio, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RelationshipChange, RelationshipHeart } from "./CrewSymbols";
import CrewMap from "./CrewMap";
import MissionCard from "./MissionCard";
import { Portrait, SectionTitle } from "./CrewUI";
import { relationshipTier } from "./data";
import { MissionSkeleton, RosterSkeleton } from "./Skeletons";
import styles from "./CrewDashboard.module.css";

// Real members carry `online` from presence; sample ones count as online unless working.
const isOnline = (person) => person.online ?? person.status !== "Working";

function CrewRoster({ members, onProfile }) {
  return (
    <section className="section-block">
      <SectionTitle icon={Users} title="Crew Members">
        <span>{members.length} / 6 in crew</span>
      </SectionTitle>
      <div className="friends-list">
        {members.map((person) => (
          <Button
            key={person.id}
            variant="ghost"
            className="friend-row"
            onClick={() => onProfile(person)}
          >
            <span className="portrait-wrap">
              <Portrait person={person.id} name={person.name} />
              <i className={isOnline(person) ? "status-online" : "status-away"} />
            </span>
            <span className="friend-info">
              <strong>
                {person.name}
                {person.id === 0 && <small>You</small>}
              </strong>
              <span>{person.status}</span>
              <small>{person.distance}</small>
            </span>
            {person.id === 0 || person.relationship === null ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <span
                className="relationship-mini"
                title={relationshipTier(person.relationship).label}
              >
                <RelationshipHeart size={20} score={person.relationship} />
                <span>{person.relationship}%</span>
              </span>
            )}
          </Button>
        ))}
      </div>
    </section>
  );
}

function CrewLink({ linked, onLink, profileName }) {
  return (
    <section className={`link-panel ${linked ? "is-linked" : ""}`}>
      <SectionTitle icon={Link2} title="Crew Link">
        <span className="signal-label">{linked ? "In range" : "Weak signal"}</span>
      </SectionTitle>
      <div className="link-portraits">
        <Portrait person={0} name={profileName} />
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
  members,
  showSamples,
  favorCompleted,
  mission,
  ghost,
  linked,
  onInvite,
  onCreate,
  onMissionAction,
  onComplete,
  onFlow,
  onOpenWaypoint,
  onMap,
  onFavor,
  onProfile,
  onLink,
  favorCards,
  blips,
  rosterLoading,
  missionsLoading,
}) {
  return (
    <>
      <div className="session-strip">
        <span>
          <i className="live-dot" /> {members.filter(isOnline).length} online now
        </span>
        <Button variant="ghost" onClick={onInvite}>
          <Plus size={16} aria-hidden="true" /> Invite a friend
        </Button>
      </div>
      <div className={styles.dashboard}>
        <div className={styles.column}>
          <section className={styles.briefing} aria-label="Crew briefing">
            <CrewMap
              compact
              ghost={ghost}
              onOpenMap={onMap}
              demo={showSamples}
              target={mission?.waypoint}
              blips={blips}
            />
            {missionsLoading ? (
              <div className={styles.mission}>
                <MissionSkeleton />
              </div>
            ) : mission ? (
              <div className={styles.mission}>
                <MissionCard
                  mission={mission}
                  onAction={onMissionAction}
                  onComplete={onComplete}
                  onFlow={onFlow}
                  onOpenWaypoint={onOpenWaypoint}
                />
              </div>
            ) : (
              <div className={`${styles.mission} empty-mission`}>
                <CheckCircle2 aria-hidden="true" />
                <h3>All caught up</h3>
                <Button onClick={onCreate}>Create a mission</Button>
              </div>
            )}
          </section>
          {/* Laid out like the game's objective card: portrait + title, then
              "+♥ … will appreciate this", then the task line. */}
          {/* Sample favor, Crew Link and streak show only in the signed-out demo
              until favors, locations and stats come from the server. */}
          {favorCards}
          {showSamples && (
            <Button variant="ghost" className="appreciation" onClick={onFavor}>
              <span className="appreciation-head">
                <Portrait person={1} className="appreciation-portrait" />
                <strong>Pick up his usual order</strong>
              </span>
              <span className="appreciation-reward">
                <RelationshipChange size={19} />
                {favorCompleted ? "Favor completed" : "Karim will appreciate this"}
              </span>
              <span className="appreciation-detail">
                Bring him his favorite iced coffee before meeting the crew.
              </span>
            </Button>
          )}
        </div>
        <div className={styles.column}>
          {rosterLoading ? (
            <RosterSkeleton />
          ) : (
            <CrewRoster members={members} onProfile={onProfile} />
          )}
          {showSamples && (
            <>
              <CrewLink linked={linked} onLink={onLink} profileName={members[0].name} />
              <div className="daily-stat">
                <Flame size={22} aria-hidden="true" />
                <div>
                  <strong>7-day streak</strong>
                  <span>Your longest crew streak yet.</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
