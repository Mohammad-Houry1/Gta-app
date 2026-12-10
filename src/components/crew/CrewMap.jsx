import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import LiveCrewMap from "./LiveCrewMap";
import LiveMinimap from "./LiveMinimap";
import styles from "./CrewMap.module.css";

// The HUD minimap in the app header.
export function HudMinimap({ ghost, target, blips, places }) {
  return <LiveMinimap ghost={ghost} target={target} blips={blips} places={places} />;
}

export default function CrewMap({
  compact = false,
  ghost = false,
  onOpenMap,
  waypoint,
  onWaypointChange,
  picker = false,
  target = null,
  places,
  blips,
}) {
  if (!compact) {
    return (
      <LiveCrewMap
        ghost={ghost}
        waypoint={waypoint}
        onWaypointChange={onWaypointChange}
        picker={picker}
        target={target}
        blips={blips}
        places={places}
      />
    );
  }

  return (
    <div className={styles.map + " " + styles.compact}>
      <LiveMinimap ghost={ghost} target={target} blips={blips} places={places} card />
      <div className={styles.fade} aria-hidden="true" />
      <div className={styles.hud}>
        <span className={styles.radar}>{ghost ? "Ghost Mode" : "Crew Radar"}</span>
        <Button variant="ghost" className={styles.mapLink} onClick={onOpenMap}>
          Open map <ArrowUpRight size={15} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
