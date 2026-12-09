import { useEffect, useMemo, useRef, useState } from "react";
import { demoMeetupWaypoint, demoRoute } from "./data";
import {
  addCrewBlips,
  addCrewLayers,
  distanceLabel,
  gpsGranted,
  loadGameStyle,
  loadRenderer,
  mapOptions,
  markerElement,
  minutesLabel,
  routeData,
  routeLength,
  useRoadRoute,
  watchPosition,
} from "./gameMap";
import styles from "./LiveMinimap.module.css";

// The game's HUD minimap: tilted 3D streets, heat zones, the pink GPS route,
// your arrow in the middle and an N badge riding the rim. Uses GPS only when
// location access was already granted; otherwise it shows the demo position.
// `demo` adds the sample crew blips, heat zones and meetup; a signed-in crew
// instead gets a pin and route to `target`, its next mission's waypoint.
export default function LiveMinimap({
  ghost = false,
  fallback = null,
  card = false,
  demo = true,
  target = null,
  blips = [],
}) {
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
        ...mapOptions,
        container: canvas.current,
        style,
        center: demoRoute[0],
        zoom: 15.4,
        pitch: 52,
        interactive: false,
        attributionControl: false,
      });
      map.once("load", () => {
        addCrewLayers(map, { route: [], minimap: true });
        setSurface({ map, Marker: library.Marker, LngLat: library.LngLat });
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

  // Kept stable across renders by its text form, so the pin isn't redrawn each time.
  const destinationKey = (demo ? demoMeetupWaypoint : target)?.join(",") ?? "";
  const destination = useMemo(
    () => (destinationKey ? destinationKey.split(",").map(Number) : null),
    [destinationKey],
  );
  // Without GPS the demo stands at its sample spot; a real crew member has no spot.
  const here = ghost ? null : (fix?.coordinates ?? (demo ? demoRoute[0] : null));
  // Pink route along real roads from you to the meetup pin.
  const road = useRoadRoute(here && destination ? [here, destination] : null);

  // Real crew blips change as friends move; redrawn when a position changes.
  const latestBlips = useRef(blips);
  latestBlips.current = blips;
  const blipsKey = blips.map(({ label, coordinates }) => label + coordinates).join();
  useEffect(() => {
    if (!surface) return;
    const { map, Marker } = surface;
    for (const id of ["crew-heat-fill", "crew-heat-line"])
      map.setLayoutProperty(id, "visibility", demo ? "visible" : "none");
    const blips = demo ? addCrewBlips(map, Marker) : addCrewBlips(map, Marker, latestBlips.current);
    const pin =
      destination &&
      new Marker({ element: markerElement("pin") }).setLngLat(destination).addTo(map);
    return () => {
      blips.forEach((blip) => blip.remove());
      pin?.remove();
    };
  }, [surface, demo, destination, blipsKey]);
  const route = road.line;
  const bearing = fix && !ghost ? fix.heading : 0;

  useEffect(() => {
    if (!surface) return;
    const live = fix && !ghost;
    surface.map.jumpTo({
      center: live ? fix.coordinates : (here ?? destination ?? demoRoute[0]),
      bearing: live ? fix.heading : 0,
    });
  }, [surface, fix, ghost, here, destination]);

  useEffect(() => {
    surface?.map.getSource("crew-route")?.setData(routeData(route));
  }, [surface, route]);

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
            {here && <span className={styles.player} />}
            {route.length > 1 && (
              <span className={styles.distance}>
                {distanceLabel(road.meters ?? routeLength(route, surface.LngLat))}
                {road.seconds !== null && ` · ${minutesLabel(road.seconds)}`}
              </span>
            )}
            <span className={styles.credit}>© Mapbox © OpenStreetMap</span>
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
