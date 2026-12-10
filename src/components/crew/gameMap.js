import { useEffect, useMemo, useState } from "react";
import styles from "./CrewMap.module.css";

// Shared by the full map and the HUD minimap. Mapbox draws the map; the token
// (VITE_MAPBOX_TOKEN) is a public one, limited to the app's addresses in Mapbox.
const token = import.meta.env.VITE_MAPBOX_TOKEN;
const styleUrl = `https://api.mapbox.com/styles/v1/mapbox/streets-v12?access_token=${token}`;
const directionsUrl = "https://api.mapbox.com/directions/v5/mapbox/driving/";
const metres = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const kilometres = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
let renderer;
let baseStyle;

export function distanceLabel(meters) {
  return meters < 1000 ? `${metres.format(meters)} m` : `${kilometres.format(meters / 1000)} km`;
}

// Every map draws its labels in the app font instead of Mapbox's fonts.
export const mapOptions = { localFontFamily: "'Passion One', sans-serif" };

// Loaded on first use, so the map library stays out of the app's first download.
export function loadRenderer() {
  renderer ??= Promise.all([import("mapbox-gl"), import("mapbox-gl/dist/mapbox-gl.css")])
    .then(([{ default: mapboxgl }]) => {
      if (!token) throw new Error("Add VITE_MAPBOX_TOKEN to .env.local");
      mapboxgl.accessToken = token;
      return mapboxgl;
    })
    .catch((error) => {
      renderer = undefined;
      throw error;
    });
  return renderer;
}

const routeCache = new Map();

// Driving route along real roads from Mapbox Directions, for `ends` = [from, to]
// as [lng, lat]. Until it arrives, or if it can't be fetched, the line is straight
// and `seconds` is null.
export function useRoadRoute(ends) {
  // ponytail: ends rounded to ~100 m so a moving GPS fix doesn't refetch every
  // second; switch to "refetch after moving 100 m" if routes feel stale.
  const key =
    ends
      ?.flat()
      .map((value) => value.toFixed(3))
      .join(",") ?? "";
  const [road, setRoad] = useState(null);

  useEffect(() => {
    if (!key) return;
    let active = true;
    if (!routeCache.has(key)) {
      const [a, b, c, d] = key.split(",");
      routeCache.set(
        key,
        fetch(
          `${directionsUrl}${a},${b};${c},${d}?geometries=geojson&overview=full&access_token=${token}`,
        )
          .then((response) => (response.ok ? response.json() : null))
          .then((body) => body?.routes?.[0] ?? null)
          .catch(() => {
            routeCache.delete(key);
            return null;
          }),
      );
    }
    routeCache.get(key).then((route) => active && route && setRoad({ key, route }));
    return () => {
      active = false;
    };
  }, [key]);

  // Memoised on the rounded ends, so the map only redraws when the route changes.
  const route = road?.key === key ? road.route : null;
  return useMemo(() => {
    if (!key) return { line: [], meters: null, seconds: null };
    const numbers = key.split(",").map(Number);
    const straight = [numbers.slice(0, 2), numbers.slice(2)];
    if (!route) return { line: straight, meters: null, seconds: null };
    const { geometry, distance, duration } = route;
    return { line: geometry.coordinates, meters: distance, seconds: duration };
  }, [key, route]);
}

const nameCache = new Map();

// A short street or neighbourhood name for a [lng, lat] point, from Mapbox's
// reverse geocoding; null when it can't be looked up.
export function placeName([lng, lat]) {
  const key = `${lng.toFixed(4)},${lat.toFixed(4)}`;
  if (!nameCache.has(key))
    nameCache.set(
      key,
      fetch(
        `https://api.mapbox.com/search/geocode/v6/reverse?longitude=${lng}&latitude=${lat}&types=street,neighborhood,locality,place&limit=1&access_token=${token}`,
      )
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => body?.features?.[0]?.properties?.name ?? null)
        .catch(() => {
          nameCache.delete(key);
          return null;
        }),
    );
  return nameCache.get(key);
}

export function minutesLabel(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function routeData(coordinates) {
  return {
    type: "FeatureCollection",
    features:
      coordinates.length < 2
        ? []
        : [
            {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates },
            },
          ],
  };
}

export function routeLength(coordinates, LngLat) {
  return coordinates
    .slice(1)
    .reduce(
      (total, point, i) => total + LngLat.convert(coordinates[i]).distanceTo(LngLat.convert(point)),
      0,
    );
}

export const hottestOf = (places) => Math.max(1, ...places.map(({ hours }) => hours));

// Heat zones for `places` ({ id, zone, hours }): hotter where the crew spent longer.
export function hotspotData(places) {
  const hottest = hottestOf(places);
  return {
    type: "FeatureCollection",
    features: places.map(({ id, zone, hours }) => ({
      type: "Feature",
      properties: { id, heat: hours / hottest },
      geometry: { type: "Polygon", coordinates: [[...zone, zone[0]]] },
    })),
  };
}

// Pause map, measured from the released game's top-down city map: one flat
// blue-grey land, pale grey roads, steel-blue buildings, teal sea, sand beaches.
const mapColors = {
  land: "#aab4be",
  building: "#a0b4c8",
  buildingEdge: "#8296b4",
  park: "#78aa96",
  sand: "#d2c8a0",
  water: "#3592b0",
  road: "#d2d2dc",
  casing: "#b4b4be",
};

// HUD minimap, sampled from gameplay: the same map seen darker, lavender 3D blocks.
const minimapColors = {
  land: "#888688",
  building: "#7f8192",
  park: "#607e6b",
  sand: "#a8987a",
  water: "#3f64a3",
  road: "#a39b9c",
  casing: "#a39b9c",
};

// Layers the game's map doesn't have: points of interest, transit, shields,
// paths, rail, boundaries, hillshade and the like.
const hiddenLayers =
  /poi|transit|aeroway|airport|housenum|number|admin|shield|golf|ferry|aerialway|hillshade|structure|turning|crosswalk|level-crossing|oneway|depth|shadow|entrance|intersection|pattern|path|steps|pedestrian|rail|natural|state|country|continent|building/;
const parkClasses = ["park", "grass", "wood", "scrub", "pitch", "cemetery", "agriculture"];

function restyleMap(original, { labels, minimap }) {
  const colors = minimap ? minimapColors : mapColors;
  const layers = [];
  for (const layer of original.layers) {
    if (hiddenLayers.test(layer.id)) continue;
    if (layer.type === "symbol") {
      // The game's map is nearly bare: white district names only, none on the minimap.
      if (labels && /settlement/.test(layer.id))
        layers.push({
          ...layer,
          paint: {
            ...layer.paint,
            "text-color": "#f4f6f8",
            "text-halo-color": "rgba(68,78,92,0.5)",
            "text-halo-width": 1.2,
          },
        });
      continue;
    }
    let paint;
    if (layer.type === "background") paint = { "background-color": colors.land };
    else if (layer.id === "landuse")
      // The game's land is one flat colour; parks are green and beaches sand.
      paint = {
        "fill-color": [
          "match",
          ["get", "class"],
          parkClasses,
          colors.park,
          "sand",
          colors.sand,
          colors.land,
        ],
        "fill-opacity": 1,
      };
    else if (layer.type === "fill") {
      if (/water/.test(layer.id)) paint = { "fill-color": colors.water };
      else if (/landcover|park/.test(layer.id))
        paint = { "fill-color": colors.park, "fill-opacity": 1 };
      else if (/road/.test(layer.id)) paint = { "fill-color": colors.road };
    } else if (layer.type === "line") {
      if (/waterway/.test(layer.id)) paint = { "line-color": colors.water };
      else if (/road|bridge|tunnel/.test(layer.id))
        paint = { "line-color": /case/.test(layer.id) ? colors.casing : colors.road };
    }
    layers.push(paint ? { ...layer, paint: { ...layer.paint, ...paint } } : layer);
  }
  // Buildings under the labels: flat steel blue with a darker edge on the
  // top-down pause map, lavender 3D blocks on the tilted minimap.
  const building = {
    id: "crew-buildings",
    source: "composite",
    "source-layer": "building",
    filter: ["!=", ["get", "underground"], "true"],
    minzoom: 14,
  };
  const firstLabel = layers.findIndex(({ type }) => type === "symbol");
  layers.splice(
    firstLabel === -1 ? layers.length : firstLabel,
    0,
    minimap
      ? {
          ...building,
          type: "fill-extrusion",
          paint: {
            "fill-extrusion-color": colors.building,
            "fill-extrusion-height": ["coalesce", ["get", "height"], 6],
            "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
            "fill-extrusion-opacity": 0.95,
          },
        }
      : {
          ...building,
          type: "fill",
          paint: { "fill-color": colors.building, "fill-outline-color": colors.buildingEdge },
        },
  );
  // Flat map, no globe or haze.
  const style = { ...original, projection: { name: "mercator" }, layers };
  delete style.fog;
  return style;
}

export async function loadGameStyle({ labels = true, minimap = false } = {}) {
  baseStyle ??= fetch(styleUrl).then((response) => {
    if (!response.ok) throw new Error("Could not load map style");
    return response.json();
  });
  try {
    return restyleMap(await baseStyle, { labels, minimap });
  } catch (error) {
    baseStyle = undefined;
    throw error;
  }
}

// Heat zones, the pink GPS route and crew blips, shared by the map and the minimap.
export function addCrewLayers(map, { route, heat = true, minimap = false }) {
  const scale = minimap ? 0.75 : 1;
  const heatLevel = (cool, hot) => ["interpolate", ["linear"], ["get", "heat"], 0, cool, 1, hot];
  if (heat) {
    map.addSource("crew-heat", { type: "geojson", data: hotspotData([]) });
    map.addLayer({
      id: "crew-heat-fill",
      source: "crew-heat",
      type: "fill",
      // Minimap: the zone fills the view in solid red, as in gameplay. Pause map:
      // a light red veil that deepens where the crew spends the most time.
      paint: minimap
        ? { "fill-color": "#a82420", "fill-opacity": heatLevel(0.5, 0.62) }
        : { "fill-color": "#d85a5f", "fill-opacity": heatLevel(0.3, 0.42) },
    });
    map.addLayer({
      id: "crew-heat-line",
      source: "crew-heat",
      type: "line",
      // The pause map rims each zone with a thin navy line.
      paint: {
        "line-color": minimap ? "#7e1714" : "#3d4565",
        "line-width": 1.5,
        "line-opacity": minimap ? 0.95 : 0.85,
      },
    });
  }
  map.addSource("crew-route", { type: "geojson", lineMetrics: true, data: routeData(route) });
  map.addLayer({
    id: "crew-route",
    source: "crew-route",
    type: "line",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-width": 9 * scale,
      "line-gradient": [
        "interpolate",
        ["linear"],
        ["line-progress"],
        0,
        "rgba(240,120,181,0.1)",
        0.28,
        "rgba(240,120,181,0.9)",
        1,
        "#f078b5",
      ],
    },
  });
}

// Crew blips for friends sharing their location ({ label, coordinates }).
export function addCrewBlips(map, Marker, blips) {
  return blips.map(({ label, coordinates }) => {
    const element = document.createElement("div");
    element.className = styles.blip;
    element.textContent = label;
    element.setAttribute("aria-hidden", "true");
    return new Marker({ element }).setLngLat(coordinates).addTo(map);
  });
}

// Place pins from the game's pause map, measured at 1080p: a 26×24 rounded
// square with a short point, a 2px near-black outline, a pastel fill and a
// dark symbol. The symbols are drawn for this app.
const pinShape =
  "M5 1h16a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-4l-4 5-4-5H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z";
const line = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const pinSymbols = {
  // Fork and knife, the sign the game's map filter uses for food.
  food: `<path ${line} stroke-width="1.7" d="M7.2 5v4a2 2 0 0 0 4 0V5M9.2 5v4M9.2 11v8.4M16 5.2v14.2"/><path fill="currentColor" d="M16 5.2c1.9.6 2.9 2.7 2.9 5.9v2.4H16Z"/>`,
  // A star for a crew spot from a passed mission, whatever kind of place it is.
  spot: `<path fill="currentColor" d="M13 4.6l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7Z"/>`,
  cafe: `<path fill="currentColor" d="M6.8 9.4H17v3.8a4.3 4.3 0 0 1-4.3 4.3h-1.6a4.3 4.3 0 0 1-4.3-4.3Z"/><path ${line} stroke-width="1.6" d="M17 10.4h.9a2.1 2.1 0 0 1 0 4.2H17M6 19.6h12M10 4.6c-.9.8-.9 1.8 0 2.6M13.6 4.6c-.9.8-.9 1.8 0 2.6"/>`,
};
// Outdoor spots get no pin: the game draws its fishing spots as a lavender
// silhouette with the same outline, so the Corniche bench is a bench.
const bench =
  "M5 3h18a1.5 1.5 0 0 1 0 3H5a1.5 1.5 0 0 1 0-3ZM4 9.5h20a1.5 1.5 0 0 1 0 3H4a1.5 1.5 0 0 1 0-3ZM7 5h2v5H7Zm12 0h2v5h-2ZM5.5 12H8v7H5.5ZM20 12h2.5v7H20Z";

export function placeIcon(kind) {
  return kind in pinSymbols
    ? `<svg viewBox="0 0 26 30" aria-hidden="true"><path class="${styles.pinShape}" d="${pinShape}"/>${pinSymbols[kind]}</svg>`
    : `<svg viewBox="0 0 28 22" aria-hidden="true" class="${styles.bench}"><path class="${styles.silhouette}" d="${bench}"/></svg>`;
}

// Interactive pins come back empty, for the map to render their buttons into.
export function addPlacePins(map, Marker, interactive, places) {
  return places.map((place) => {
    const element = document.createElement("div");
    element.className = styles.placePin;
    if (!interactive) {
      element.setAttribute("aria-hidden", "true");
      element.innerHTML = placeIcon(place.kind);
    }
    // It sits in the middle of the hangout's zone.
    const marker = new Marker({ element, anchor: place.kind in pinSymbols ? "bottom" : "center" })
      .setLngLat(zoneMiddle(place.zone))
      .addTo(map);
    return { place, element, marker };
  });
}

export function markerElement(kind) {
  const element = document.createElement("div");
  element.className = kind === "position" ? styles.positionMarker : styles.pinMarker;
  element.setAttribute("aria-hidden", "true");
  return element;
}

export async function gpsGranted() {
  const native = globalThis.Capacitor?.Plugins?.Geolocation;
  if (native) {
    const permission = await native.checkPermissions();
    return permission.location === "granted" || permission.coarseLocation === "granted";
  }
  const status = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null);
  return status?.state === "granted";
}

export async function watchPosition(onPosition, onError) {
  const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 };
  // Android app: keeps sharing while the app is in the background, with a
  // notification. Stops when the app is swiped away.
  const background = globalThis.Capacitor?.Plugins?.BackgroundGeolocation;
  if (background) {
    const id = await background.addWatcher(
      {
        backgroundTitle: "Monkee",
        backgroundMessage: "Sharing your location with your crew.",
        requestPermissions: true,
        stale: false,
        distanceFilter: 15,
      },
      (location, error) => {
        if (location) {
          const { longitude, latitude, accuracy, bearing, time } = location;
          onPosition({
            coords: { longitude, latitude, accuracy, heading: bearing },
            timestamp: time ?? Date.now(),
          });
        } else if (error?.code === "NOT_AUTHORIZED") {
          onError(
            new Error("Allow location access in your phone settings to share your location."),
          );
        } else if (error) onError(error);
      },
    );
    return () => background.removeWatcher({ id }).catch(() => {});
  }

  const native = globalThis.Capacitor?.Plugins?.Geolocation;
  if (native) {
    const permission = await native.checkPermissions();
    if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
      const result = await native.requestPermissions();
      if (result.location !== "granted" && result.coarseLocation !== "granted") {
        throw new Error("Allow location access in your phone settings to use this feature.");
      }
    }
    const id = await native.watchPosition(options, (position, error) => {
      if (position) onPosition(position);
      else if (error) onError(error);
    });
    return () => native.clearWatch({ id }).catch(() => {});
  }

  if (!window.isSecureContext || !navigator.geolocation) {
    throw new Error("Open an installed build or a secure preview to use GPS.");
  }

  const id = navigator.geolocation.watchPosition(onPosition, onError, options);
  return () => navigator.geolocation.clearWatch(id);
}

// The middle of a zone's corners, as [lng, lat].
export const zoneMiddle = (zone) =>
  [0, 1].map((axis) => zone.reduce((total, point) => total + point[axis], 0) / zone.length);

// An eight-sided zone about `radius` metres around a point, for heat areas.
export function zoneAround([lng, lat], radius = 110) {
  const dLat = radius / 111320;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)];
  });
}
