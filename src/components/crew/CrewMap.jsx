import { useId } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import LiveCrewMap from "./LiveCrewMap";
import LiveMinimap from "./LiveMinimap";
import styles from "./CrewMap.module.css";

function PlayerMarker({ x, y, label, className }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"} className={className}>
      <circle r="11" />
      <text textAnchor="middle" dominantBaseline="central">
        {label}
      </text>
    </g>
  );
}

function BeirutMap({ ghost, demo = true }) {
  const routeGradient = useId();
  return (
    <svg
      viewBox="0 0 560 360"
      preserveAspectRatio="xMidYMid slice"
      className={styles.world}
      role="img"
      aria-label="Illustrated Beirut map with a pink route to Furn Beaino"
    >
      <defs>
        <linearGradient
          id={routeGradient}
          gradientUnits="userSpaceOnUse"
          x1="227"
          y1="247"
          x2="409"
          y2="170"
        >
          <stop stopColor="var(--primary)" stopOpacity="0.22" />
          <stop offset="0.38" stopColor="var(--primary)" stopOpacity="0.88" />
          <stop offset="1" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <rect width="560" height="360" className={styles.water} />
      <path
        d="M106 0H560V360H83L96 321 80 289 96 251 116 227 113 199 149 169 163 137 184 116 184 93 155 77 148 55 119 46 109 26Z"
        className={styles.land}
      />
      <path
        d="M106 0L109 26 119 46 148 55 155 77 184 93V116L163 137 149 169 113 199 116 227 96 251 80 289 96 321 83 360"
        className={styles.coast}
      />
      <path
        d="M72 0l2 25 23 32 31 14 16 26 20 8m-24 46-21 30-24 18-3 27-18 22-17 41 15 34-10 37"
        className={styles.shallows}
      />
      <path
        d="M182 166l48-50 26 8 12 24-38 47-38 1-14-11zm240-131 65-12 15 41-33 19-40-12zM98 290l17-33 22 3 12 29-23 28-24-5zm139-44 37 15-5 23-37-8z"
        className={styles.park}
      />
      <path
        d="M178 12l28 8 18 32-19 15-33-15-12-29zm64 34 24 1 16 26-12 16-40-12zm69 11 36 1 22 54-22 11-27-20zm79 23 31 1 21 31-37 19-18-15zm-93 61 26 4 14 33-20 10-30-24zm110 18 36-19 21 23-38 24zm69-41 37-14 24 17-19 36-30 7zm-269 98 21-8 30 4 7 28-34-5zm119-9 32-4 17 34-29 12-20-15zm75 13 22-18 35 8 13 25-50 16zm82-3 35-20 28 24-16 27-36 12zm-292 54 19-9 23 24-13 28-42-19zm118 26 22-17 31 8 14 31-38 16zm87-4 45-15 41 19-12 33-56 12z"
        className={styles.blocks}
      />
      <path
        d="M128 1l22 45 52 33 48 19 44 18 61 16 48 12 58-18 99-18M165 139l49-35 38 8 32 26 49 16 51 5 67 29 109-28M123 206l58 8 55-20 56 4 59-17 66 6 55 26 88-6M103 263l53-30 58 1 43 18 47 17 53-18 48 17 58-9 97-14M102 322l50-21 28-40 39-32 21-44 28-30 12-35 21-68 22-52M161 360l31-42 46-18 45-20 22-55 10-34 21-39-4-38-18-42M271 360l31-41 66-31 20-27 11-41-21-62-14-38 13-34 23-26-3-60M369 360l15-34 26-27 44-16 33-37 5-49-11-34-6-36-17-26 63-36 35-7M495 360l17-35 22-29 8-49-19-44 5-28 32-39"
        className={styles.streets}
      />
      <path
        d="M135 359l22-39 33-19 48-1 45-20 51-12 57 18 45-17 77-13 47 8M191 0l11 25 29 22 49 9 72-6 36-9 47 22 86 2 39-8"
        className={styles.avenues}
      />
      <path d="M227 247l13-47 39-2 35-9 20-34 50 4 25 11" className={styles.routeOutline} />
      <path
        d="M227 247l13-47 39-2 35-9 20-34 50 4 25 11"
        stroke={`url(#${routeGradient})`}
        className={styles.route}
      />
      <text x="294" y="232" className={styles.place}>
        Hamra
      </text>
      <text x="206" y="91" className={styles.place}>
        Ain El Mreisseh
      </text>
      <text x="25" y="145" transform="rotate(-25 25 145)" className={styles.sea}>
        Mediterranean
      </text>
      {demo && (
        <>
          <PlayerMarker x={272} y={167} label="K" className={styles.karim} />
          <PlayerMarker x={376} y={209} label="S" className={styles.sarah} />
          <g transform="translate(409 170)" className={styles.waypoint}>
            <circle r="9" />
            <circle r="3" />
          </g>
        </>
      )}
      {!ghost && (
        <g transform="translate(227 247)" className={styles.location}>
          <circle r="13" />
          <path d="M0-7 6 6 0 3-6 6Z" />
        </g>
      )}
    </svg>
  );
}

// The HUD minimap shows the drawn map until the live tiles arrive.
export function HudMinimap({ ghost, demo, target, blips }) {
  return (
    <LiveMinimap
      ghost={ghost}
      demo={demo}
      target={target}
      blips={blips}
      fallback={<BeirutMap ghost={ghost} demo={demo} />}
    />
  );
}

export default function CrewMap({
  compact = false,
  ghost = false,
  onOpenMap,
  waypoint,
  onWaypointChange,
  picker = false,
  demo = true,
  target = null,
  places,
  blips,
}) {
  const illustration = <BeirutMap ghost={ghost} demo={demo} />;
  if (!compact) {
    return (
      <LiveCrewMap
        ghost={ghost}
        fallback={picker ? null : illustration}
        waypoint={waypoint}
        onWaypointChange={onWaypointChange}
        picker={picker}
        demo={demo}
        target={target}
        blips={blips}
        places={places}
      />
    );
  }

  return (
    <div className={styles.map + " " + styles.compact}>
      <LiveMinimap
        ghost={ghost}
        demo={demo}
        target={target}
        blips={blips}
        fallback={illustration}
        card
      />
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
