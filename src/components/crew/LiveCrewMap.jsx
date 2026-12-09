import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./CrewMap.module.css";
import { crewHotspots, demoRoute } from "./data";
import {
  addCrewBlips,
  addCrewLayers,
  distanceLabel,
  hottest,
  loadGameStyle,
  loadRenderer,
  markerElement,
  routeData,
  watchPosition,
} from "./gameMap";

const beirut = [35.4836, 33.8965];

export default function LiveCrewMap({ ghost, fallback, waypoint, onWaypointChange, picker }) {
  const canvas = useRef(null);
  const initialWaypoint = useRef(waypoint);
  const follow = useRef(true);
  const [surface, setSurface] = useState(null);
  const [mapState, setMapState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [position, setPosition] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [foreground, setForeground] = useState(() => !document.hidden);

  useEffect(() => {
    function onVisibilityChange() {
      setForeground(!document.hidden);
      if (document.hidden) setPosition(null);
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    const request = new AbortController();
    let map;
    const timeout = setTimeout(() => {
      request.abort();
      map?.remove();
      map = undefined;
      setMapState("unavailable");
    }, 18000);

    async function openMap() {
      const library = await loadRenderer();
      const style = await loadGameStyle();
      if (request.signal.aborted) return;
      map = new library.Map({
        container: canvas.current,
        style,
        center: initialWaypoint.current ?? beirut,
        zoom: 15.3,
        // The game's pause map is top-down and always north-up.
        maxPitch: 0,
        dragRotate: false,
        attributionControl: false,
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new library.AttributionControl({ compact: true }), "bottom-right");
      map.on("dragstart", () => {
        follow.current = false;
      });
      map.on("click", ({ lngLat }) => onWaypointChange(lngLat.wrap().toArray()));
      map.once("load", () => {
        clearTimeout(timeout);
        addCrewLayers(map, { route: picker ? [] : demoRoute, heat: !picker });
        if (!picker) addCrewBlips(map, library.Marker);
        setSurface({ map, Marker: library.Marker, LngLat: library.LngLat });
        setMapState("ready");
      });
    }

    openMap().catch(() => {
      if (!request.signal.aborted) {
        clearTimeout(timeout);
        map?.remove();
        map = undefined;
        setMapState("unavailable");
      }
    });
    return () => {
      clearTimeout(timeout);
      request.abort();
      map?.remove();
    };
  }, [attempt, onWaypointChange, picker]);

  useEffect(() => {
    if (picker || ghost || !tracking || !foreground) return;
    let active = true;
    let stop;
    const onError = (error) => {
      if (!active) return;
      setPosition(null);
      setLocationError(
        error.code === 1
          ? "Allow location access in your phone settings to use GPS."
          : error instanceof Error
            ? error.message
            : "Couldn't get a GPS fix. Try again.",
      );
      setTracking(false);
    };

    watchPosition(({ coords }) => {
      if (active)
        setPosition({
          coordinates: [coords.longitude, coords.latitude],
          accuracy: coords.accuracy,
          heading: Number.isFinite(coords.heading) ? coords.heading : 0,
        });
    }, onError)
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch(onError);

    return () => {
      active = false;
      stop?.();
    };
  }, [ghost, tracking, foreground, picker]);

  useEffect(() => {
    if (!surface || picker) return;
    const { map, Marker } = surface;
    const coordinates = !ghost && tracking ? position?.coordinates : null;
    const marker =
      coordinates &&
      new Marker({ element: markerElement("position"), rotationAlignment: "map" })
        .setLngLat(coordinates)
        .setRotation(position.heading)
        .addTo(map);
    if (coordinates && follow.current)
      map.jumpTo({ center: coordinates, zoom: Math.max(map.getZoom(), 15.5) });
    map
      .getSource("crew-route")
      ?.setData(
        routeData(
          waypoint ? (coordinates ? [coordinates, waypoint] : []) : coordinates ? [] : demoRoute,
        ),
      );
    return () => marker?.remove();
  }, [surface, position, tracking, ghost, waypoint, picker]);

  useEffect(() => {
    if (!surface || (picker && !waypoint)) return;
    const { map, Marker } = surface;
    const marker = new Marker({ element: markerElement("pin") })
      .setLngLat(waypoint ?? demoRoute.at(-1))
      .addTo(map);
    return () => marker.remove();
  }, [surface, waypoint, picker]);

  function toggleTracking() {
    follow.current = true;
    setPosition(null);
    setLocationError("");
    setTracking((current) => !current);
  }

  const isTracking = tracking && !ghost;
  const distance =
    surface && isTracking && position && waypoint
      ? Math.round(
          surface.LngLat.convert(position.coordinates).distanceTo(surface.LngLat.convert(waypoint)),
        )
      : null;
  const distanceText = distance === null ? null : distanceLabel(distance);
  const status =
    mapState === "unavailable"
      ? "Street tiles need an internet connection."
      : mapState === "loading"
        ? "Loading street map."
        : ghost
          ? "Ghost mode · GPS paused"
          : locationError ||
            (isTracking
              ? position
                ? `GPS active · Accuracy ~${Math.round(position.accuracy)} m`
                : "Finding your location…"
              : waypoint
                ? "Waypoint set on this device"
                : "Tap the map to drop a waypoint.");

  return (
    <section aria-label={picker ? "Waypoint picker" : "Live map"}>
      <div className={picker ? `${styles.map} ${styles.pickerMap}` : styles.map} data-no-swipe>
        {mapState !== "ready" && fallback}
        <div ref={canvas} className={styles.liveCanvas} data-ready={mapState === "ready"} />
        <div className={styles.fade} aria-hidden="true" />
        <div className={styles.hud}>
          <span className={styles.radar}>
            {mapState === "ready"
              ? waypoint
                ? "Waypoint"
                : picker
                  ? "Pick meetup spot"
                  : "Beirut"
              : mapState === "loading"
                ? "Loading map…"
                : "Map unavailable"}
          </span>
        </div>
        {mapState === "ready" && (
          <div className={styles.controls} role="group" aria-label="Map controls">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              onClick={() => surface.map.zoomIn()}
            >
              <Plus size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              onClick={() => surface.map.zoomOut()}
            >
              <Minus size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={picker ? "Pin map center" : "Recenter map"}
              onClick={() => {
                if (picker) {
                  onWaypointChange(surface.map.getCenter().wrap().toArray());
                  return;
                }
                follow.current = true;
                surface.map.easeTo({
                  center: isTracking && position ? position.coordinates : (waypoint ?? beirut),
                  zoom: 15.5,
                  bearing: 0,
                });
              }}
            >
              {picker ? <MapPin size={18} /> : <LocateFixed size={18} />}
            </Button>
          </div>
        )}
      </div>
      {(!picker || mapState === "unavailable") && (
        <div className={styles.liveActions}>
          {!picker && (
            <Button
              variant="outline"
              disabled={ghost || mapState !== "ready"}
              aria-pressed={isTracking}
              onClick={toggleTracking}
            >
              <LocateFixed size={16} aria-hidden="true" />{" "}
              {isTracking ? "Stop GPS" : "Use my location"}
            </Button>
          )}
          {!picker && waypoint && (
            <Button variant="ghost" onClick={() => onWaypointChange(null)}>
              <MapPin size={16} aria-hidden="true" /> Clear pin
            </Button>
          )}
          {mapState === "unavailable" && (
            <Button
              onClick={() => {
                setMapState("loading");
                setAttempt((count) => count + 1);
              }}
            >
              Retry map
            </Button>
          )}
        </div>
      )}
      <p role="status" className={styles.liveStatus}>
        {status}
      </p>
      {!picker && (
        <section className={styles.hotspots} aria-labelledby="crew-hotspots-title">
          <h3 id="crew-hotspots-title">
            Crew hotspots <span>Time together this month</span>
          </h3>
          <ul>
            {crewHotspots.map(({ id, name, hours }) => (
              <li key={id} style={{ "--heat": hours / hottest }}>
                <i aria-hidden="true" />
                {name}
                <strong>{hours} h</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {distanceText && (
        <p className={styles.liveStatus}>
          <strong>{distanceText}</strong> straight-line distance to your pin.
        </p>
      )}
    </section>
  );
}
