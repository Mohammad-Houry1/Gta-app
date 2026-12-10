import { CheckCircle2, ChevronRight, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RelationshipHeart } from "./CrewSymbols";
import CrewMap from "./CrewMap";
import MissionCard from "./MissionCard";
import { Portrait, SectionTitle } from "./CrewUI";
import { relationshipTier } from "./data";
import { MissionSkeleton, RosterSkeleton } from "./Skeletons";
import styles from "./CrewDashboard.module.css";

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
              <i className={person.online ? "status-online" : "status-away"} />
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

export default function CrewDashboard({
  members,
  mission,
  ghost,
  onInvite,
  onCreate,
  onMissionAction,
  onFlow,
  onOpenWaypoint,
  onMap,
  onProfile,
  favorCards,
  blips,
  places,
  rosterLoading,
  missionsLoading,
}) {
  return (
    <>
      <div className="session-strip">
        <span>
          <i className="live-dot" /> {members.filter(({ online }) => online).length} online now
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
              target={mission?.waypoint}
              places={places}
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
          {/* Favors are laid out like the game's objective card: portrait + title,
              then "+♥ … will appreciate this", then the task line. */}
          {favorCards}
        </div>
        <div className={styles.column}>
          {rosterLoading ? (
            <RosterSkeleton />
          ) : (
            <CrewRoster members={members} onProfile={onProfile} />
          )}
        </div>
      </div>
    </>
  );
}
