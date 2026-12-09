import { useEffect, useRef, useState } from "react";
import { demoMeetupWaypoint, demoRoute } from "./data";
import {
  addCrewBlips,
  addCrewLayers,
  distanceLabel,
  gpsGranted,
  loadGameStyle,
  loadRenderer,
  markerElement,
  routeData,
  routeLength,
  watchPosition,
} from "./gameMap";
import styles from "./LiveMinimap.module.css";

function routeFor(fix, ghost) {
  if (ghost) return [];
  return fix ? [fix.coordinates, demoMeetupWaypoint] : demoRoute;
}

// The game's HUD minimap: tilted 3D streets, heat zones, the pink GPS route,
// your arrow in the middle and an N badge riding the rim. Uses GPS only when
// location access was already granted; otherwise it shows the demo position.
export default function LiveMinimap({ ghost = false, fallback = null, card = false }) {
  const canvas = useRef(null);
  const [surface, setSurface] = useState(null);
  const [failed, setFailed] = useState(false);
  const [fix, setFix] = useState(null);

  useEffect(() => {
    let map;
    let cancelled = false;
    (async () => {
      const library = await loadRenderer();
      const style = await loadGameStyle({ labels: false, minimap: true });
      if (cancelled) return;
      map = new library.Map({
        container: canvas.current,
        style,
        center: demoRoute[0],
        zoom: 15.4,
        pitch: 52,
        interactive: false,
        attributionControl: false,
      });
      map.once("load", () => {
        addCrewLayers(map, { route: demoRoute, minimap: true });
        addCrewBlips(map, library.Marker);
        new library.Marker({ element: markerElement("pin") })
          .setLngLat(demoMeetupWaypoint)
          .addTo(map);
        setSurface({ map, LngLat: library.LngLat });
      });
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (ghost) return;
    let active = true;
    let stop;
    gpsGranted()
      .then(
        (granted) =>
          granted &&
          watchPosition(
            ({ coords }) =>
              active &&
              setFix({
                coordinates: [coords.longitude, coords.latitude],
                heading: Number.isFinite(coords.heading) ? coords.heading : 0,
              }),
            () => {},
          ),
      )
      .then((unsubscribe) => {
        if (active) stop = unsubscribe || undefined;
        else if (unsubscribe) unsubscribe();
      })
      .catch(() => {});
    return () => {
      active = false;
      stop?.();
      setFix(null);
    };
  }, [ghost]);

  const route = routeFor(fix, ghost);
  const bearing = fix && !ghost ? fix.heading : 0;

  useEffect(() => {
    if (!surface) return;
    const live = fix && !ghost;
    surface.map.jumpTo({
      center: live ? fix.coordinates : demoRoute[0],
      bearing: live ? fix.heading : 0,
    });
    surface.map.getSource("crew-route")?.setData(routeData(routeFor(fix, ghost)));
  }, [surface, fix, ghost]);

  // North sits where the rim meets the map's north, like the game's N badge.
  const angle = (-bearing * Math.PI) / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const reach = Math.min(0.5 / Math.max(Math.abs(dx), 1e-6), 0.5 / Math.max(Math.abs(dy), 1e-6));

  return (
    <span className={styles.frame} data-card={card}>
      <span className={styles.screen} data-ready={Boolean(surface)}>
        {!surface && fallback}
        {failed && !fallback && <span className={styles.offline}>Map offline</span>}
        <span ref={canvas} className={styles.canvas} />
        {surface && (
          <>
            {!ghost && <span className={styles.player} />}
            {route.length > 1 && (
              <span className={styles.distance}>
                {distanceLabel(routeLength(route, surface.LngLat))}
              </span>
            )}
            <span className={styles.credit}>© OpenStreetMap</span>
          </>
        )}
      </span>
      <span
        className={styles.north}
        style={{ left: `${50 + dx * reach * 100}%`, top: `${50 + dy * reach * 100}%` }}
      >
        N
      </span>
    </span>
  );
}
