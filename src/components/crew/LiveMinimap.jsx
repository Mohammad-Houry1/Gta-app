import { useEffect, useMemo, useRef, useState } from "react";
import {
  addCrewBlips,
  addCrewLayers,
  distanceLabel,
  gpsGranted,
  hotspotData,
  loadGameStyle,
  loadRenderer,
  mapOptions,
  markerElement,
  minutesLabel,
  routeData,
  routeLength,
  useRoadRoute,
  watchPosition,
  zoneMiddle,
} from "./gameMap";
import styles from "./LiveMinimap.module.css";

// The game's HUD minimap: tilted 3D streets, the crew's heat zones (`places`),
// friends' blips, a pin and pink GPS route to `target` (the next mission), your
// arrow in the middle and an N badge riding the rim. Uses GPS only when
// location access was already granted.
export default function LiveMinimap({
  ghost = false,
  card = false,
  target = null,
  blips = [],
  places,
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
        center: [0, 20],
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
  const destinationKey = target?.join(",") ?? "";
  const destination = useMemo(
    () => (destinationKey ? destinationKey.split(",").map(Number) : null),
    [destinationKey],
  );
  const here = ghost ? null : (fix?.coordinates ?? null);
  // Pink route along real roads from you to the meetup pin.
  const road = useRoadRoute(here && destination ? [here, destination] : null);

  // Real crew blips change as friends move; redrawn when a position changes.
  const latestBlips = useRef(blips);
  latestBlips.current = blips;
  const blipsKey = blips.map(({ label, coordinates }) => label + coordinates).join();
  useEffect(() => {
    if (!surface) return;
    const { map, Marker } = surface;
    const blips = addCrewBlips(map, Marker, latestBlips.current);
    const pin =
      destination &&
      new Marker({ element: markerElement("pin") }).setLngLat(destination).addTo(map);
    return () => {
      blips.forEach((blip) => blip.remove());
      pin?.remove();
    };
  }, [surface, destination, blipsKey]);

  // The crew's heat zones, hotter where it spent longer.
  const placesKey = (places ?? []).map(({ id, hours }) => `${id}:${hours}`).join();
  const latestPlaces = useRef(places);
  latestPlaces.current = places;
  useEffect(() => {
    surface?.map.getSource("crew-heat")?.setData(hotspotData(latestPlaces.current ?? []));
  }, [surface, placesKey]);
  // With no GPS and no mission pin, it looks at the crew's top spot or a friend.
  const lookAt =
    destination ?? (places?.[0] && zoneMiddle(places[0].zone)) ?? blips[0]?.coordinates ?? null;
  const lookAtKey = lookAt?.join() ?? "";
  const route = road.line;
  const bearing = fix && !ghost ? fix.heading : 0;

  useEffect(() => {
    if (!surface) return;
    const live = fix && !ghost;
    const center = live ? fix.coordinates : lookAtKey && lookAtKey.split(",").map(Number);
    if (center) surface.map.jumpTo({ center, bearing: live ? fix.heading : 0 });
  }, [surface, fix, ghost, lookAtKey]);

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
        {failed && <span className={styles.offline}>Map offline</span>}
        <span ref={canvas} className={styles.canvas} />
        {surface && (
          <>
            {!fix && !lookAt && <span className={styles.offline}>No location yet</span>}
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
