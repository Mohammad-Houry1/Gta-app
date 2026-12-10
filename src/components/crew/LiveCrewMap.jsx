import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ListSkeleton } from "./Skeletons";
import styles from "./CrewMap.module.css";
import {
  addCrewBlips,
  addCrewLayers,
  addPlacePins,
  distanceLabel,
  gpsGranted,
  hotspotData,
  hottestOf,
  loadGameStyle,
  loadRenderer,
  mapOptions,
  markerElement,
  minutesLabel,
  placeIcon,
  routeData,
  useRoadRoute,
  watchPosition,
  zoneMiddle,
} from "./gameMap";

// `places` are the crew's hotspots (null while they load), `target` is the next
// mission's pin and `blips` are friends sharing their location.
export default function LiveCrewMap({
  ghost,
  waypoint,
  onWaypointChange,
  picker,
  target = null,
  places: placesProp = [],
  blips = [],
}) {
  // null while the crew's hotspots load.
  const loadingPlaces = placesProp === null;
  const places = placesProp ?? [];
  const canvas = useRef(null);
  const frame = useRef(null);
  const card = useRef(null);
  const cardId = useId();
  // Opens on your pin, else the next mission, the crew's top spot or a friend;
  // with none of those, on your own position once GPS is allowed.
  const lookAt =
    waypoint ??
    target ??
    (placesProp?.[0] && zoneMiddle(placesProp[0].zone)) ??
    blips[0]?.coordinates;
  const start = useRef(lookAt);
  const follow = useRef(true);
  const [surface, setSurface] = useState(null);
  const [mapState, setMapState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [position, setPosition] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [foreground, setForeground] = useState(() => !document.hidden);
  const [pins, setPins] = useState([]);
  const [open, setOpen] = useState(null);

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
        ...mapOptions,
        container: canvas.current,
        style,
        center: start.current ?? [0, 20],
        zoom: start.current ? 15.3 : 1.5,
        // The game's pause map is top-down and always north-up.
        maxPitch: 0,
        dragRotate: false,
        attributionControl: false,
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new library.AttributionControl({ compact: true }), "bottom-right");
      map.on("dragstart", () => {
        follow.current = false;
        setOpen(null);
      });
      // Tapping a place icon opens its card instead of dropping a waypoint.
      map.on("click", ({ lngLat, originalEvent }) => {
        if (originalEvent.target.closest?.("[data-place]")) return;
        setOpen(null);
        onWaypointChange(lngLat.wrap().toArray());
      });
      map.once("load", () => {
        clearTimeout(timeout);
        addCrewLayers(map, { route: [], heat: !picker });
        setOpen(null);
        if (!start.current && !picker) gpsGranted().then((granted) => granted && setTracking(true));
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

  // Crew data that arrives after the map opened gives it somewhere to look.
  const lookAtKey = lookAt?.join() ?? "";
  useEffect(() => {
    if (!surface || start.current || !lookAtKey) return;
    start.current = lookAtKey.split(",").map(Number);
    surface.map.jumpTo({ center: start.current, zoom: 15.3 });
  }, [surface, lookAtKey]);

  // Friends sharing their location, redrawn as they move.
  const latestBlips = useRef(blips);
  latestBlips.current = blips;
  const blipsKey = blips.map(({ label, coordinates }) => label + coordinates).join();
  useEffect(() => {
    if (!surface || picker) return;
    const markers = addCrewBlips(surface.map, surface.Marker, latestBlips.current);
    return () => markers.forEach((marker) => marker.remove());
  }, [surface, picker, blipsKey]);

  // Heat zones and place icons follow the hotspots as missions pass.
  const latestPlaces = useRef(places);
  latestPlaces.current = places;
  const placesKey = places.map(({ id, hours }) => `${id}:${hours}`).join();
  useEffect(() => {
    if (!surface || picker) return;
    const current = latestPlaces.current;
    surface.map.getSource("crew-heat")?.setData(hotspotData(current));
    const placePins = addPlacePins(surface.map, surface.Marker, true, current);
    setPins(placePins);
    setOpen(null);
    return () => placePins.forEach(({ marker }) => marker.remove());
  }, [surface, picker, placesKey]);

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
    if (coordinates && follow.current) {
      start.current ??= coordinates;
      map.jumpTo({ center: coordinates, zoom: Math.max(map.getZoom(), 15.5) });
    }
    return () => marker?.remove();
  }, [surface, position, tracking, ghost, waypoint, picker]);

  // Where the pin and route point: your own pin, else the next mission's.
  const goal = waypoint ?? (picker ? null : target);
  const goalKey = goal?.join();
  useEffect(() => {
    const spot = goalKey?.split(",").map(Number);
    if (!surface || !spot) return;
    const marker = new surface.Marker({ element: markerElement("pin") }).setLngLat(spot);
    marker.addTo(surface.map);
    return () => marker.remove();
  }, [surface, goalKey]);

  // As in the game, the card sits beside its icon: its left edge 90 units right
  // of the icon's middle (mirrored near the map's right edge), its top 87 above.
  // A phone map is too narrow for that, so there it sits above the icon, or
  // below it. It follows the icon as the map zooms; a drag closes it.
  useLayoutEffect(() => {
    if (!surface || !open) return;
    const { map } = surface;
    function place() {
      const box = frame.current.getBoundingClientRect();
      const icon = open.element.querySelector("svg").getBoundingClientRect();
      const element = card.current;
      const { offsetWidth: width, offsetHeight: height } = element;
      const unit = width / 535;
      const margin = 8;
      const fit = (value, room) => Math.max(margin, Math.min(value, room - margin));
      const x = icon.left + icon.width / 2 - box.left;
      let left = x + 90 * unit;
      let top = fit(icon.top + icon.height / 2 - box.top - 87 * unit, box.height - height);
      if (left + width > box.width - margin) left = x - 90 * unit - width;
      if (left < margin) {
        left = fit(x - width / 2, box.width - width);
        top = icon.top - box.top - margin - height;
        if (top < margin) top = icon.bottom - box.top + margin;
      }
      element.style.translate = `${left}px ${top}px`;
    }
    place();
    map.on("move", place);
    map.on("resize", place);
    return () => {
      map.off("move", place);
      map.off("resize", place);
    };
  }, [surface, open]);

  function toggleTracking() {
    follow.current = true;
    setPosition(null);
    setLocationError("");
    setTracking((current) => !current);
  }

  const isTracking = tracking && !ghost;
  const here = isTracking ? position?.coordinates : null;
  // Pink route along real roads from you to the pin.
  const road = useRoadRoute(!picker && here && goal ? [here, goal] : null);

  useEffect(() => {
    surface?.map.getSource("crew-route")?.setData(routeData(road.line));
  }, [surface, road.line]);

  const distance =
    surface && here && goal
      ? (road.meters ?? surface.LngLat.convert(here).distanceTo(surface.LngLat.convert(goal)))
      : null;
  const distanceText =
    distance === null
      ? null
      : road.seconds === null
        ? `${distanceLabel(distance)} straight-line`
        : `${distanceLabel(distance)} · ${minutesLabel(road.seconds)} drive`;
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
                : goal
                  ? "Next mission pinned · Use my location for the route"
                  : start.current
                    ? "Tap the map to drop a waypoint."
                    : "Use my location to center the map on you.");

  return (
    <section aria-label={picker ? "Waypoint picker" : "Live map"}>
      <div
        className={picker ? `${styles.map} ${styles.pickerMap}` : styles.map}
        ref={frame}
        data-no-swipe
      >
        <div ref={canvas} className={styles.liveCanvas} data-ready={mapState === "ready"} />
        <div className={styles.fade} aria-hidden="true" />
        <div className={styles.hud}>
          <span className={styles.radar}>
            {mapState === "ready"
              ? waypoint
                ? "Waypoint"
                : picker
                  ? "Pick meetup spot"
                  : "Live map"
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
                  center:
                    isTracking && position
                      ? position.coordinates
                      : (waypoint ?? target ?? start.current ?? surface.map.getCenter()),
                  zoom: 15.5,
                  bearing: 0,
                });
              }}
            >
              {picker ? <MapPin size={18} /> : <LocateFixed size={18} />}
            </Button>
          </div>
        )}
        {open && (
          <div key={open.place.id} ref={card} id={cardId} className={styles.placeCard}>
            <strong>{open.place.name}</strong>
            <p>{open.place.about}</p>
            <dl>
              <div>
                <dt>Type</dt>
                <dd>{open.place.type}</dd>
              </div>
              <div>
                <dt>Time together</dt>
                <dd>{open.place.hours} h</dd>
              </div>
            </dl>
          </div>
        )}
        {pins.map(({ place, element }) =>
          createPortal(
            <Button
              variant="ghost"
              size="icon"
              className={styles.pinButton}
              data-place={place.id}
              aria-label={place.name}
              aria-expanded={open?.place === place}
              aria-controls={cardId}
              onClick={() =>
                setOpen((current) => (current?.place === place ? null : { place, element }))
              }
              dangerouslySetInnerHTML={{ __html: placeIcon(place.kind) }}
            />,
            element,
            place.id,
          ),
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
          {loadingPlaces && <ListSkeleton rows={2} label="Loading hotspots" />}
          {!loadingPlaces && places.length === 0 && (
            <p>Pass a mission with a map pin and its spot shows here.</p>
          )}
          <ul>
            {places.map(({ id, name, hours }) => (
              <li key={id} style={{ "--heat": hours / hottestOf(places) }}>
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
          <strong>{distanceText}</strong> to {waypoint ? "your pin" : "the next mission"}.
        </p>
      )}
    </section>
  );
}
