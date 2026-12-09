import { crewBlips, crewHotspots } from "./data";
import styles from "./CrewMap.module.css";

// Shared by the full map and the HUD minimap.
const maplibreUrl = "https://unpkg.com/maplibre-gl@6.21.0/dist";
const styleUrl = "https://tiles.openfreemap.org/styles/positron";
const metres = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const kilometres = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
let renderer;
let baseStyle;

export function distanceLabel(meters) {
  return meters < 1000 ? `${metres.format(meters)} m` : `${kilometres.format(meters / 1000)} km`;
}

export function loadRenderer() {
  if (!renderer) {
    if (!document.querySelector("link[data-crew-map-css]")) {
      const sheet = document.createElement("link");
      sheet.rel = "stylesheet";
      sheet.href = maplibreUrl + "/maplibre-gl.css";
      sheet.dataset.crewMapCss = "";
      document.head.append(sheet);
    }
    renderer = import(/* @vite-ignore */ maplibreUrl + "/maplibre-gl.mjs").catch((error) => {
      renderer = undefined;
      throw error;
    });
  }
  return renderer;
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

export const hottest = Math.max(...crewHotspots.map(({ hours }) => hours));

function hotspotData() {
  return {
    type: "FeatureCollection",
    features: crewHotspots.map(({ id, zone, hours }) => ({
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

function restyleMap(original, { labels, minimap }) {
  const colors = minimap ? minimapColors : mapColors;
  const layers = [];
  for (const layer of original.layers) {
    if (/poi|transit|aeroway|housenumber|boundary|building/.test(layer.id)) continue;
    if (layer.type === "symbol") {
      // The game's map is nearly bare: white district names only, none on the minimap.
      if (labels && layer["source-layer"] === "place")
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
    let color;
    if (layer.type === "background") color = ["background-color", colors.land];
    else if (layer.type === "fill") {
      if (/water/.test(layer.id)) color = ["fill-color", colors.water];
      else if (/park|landcover/.test(layer.id)) color = ["fill-color", colors.park];
      // The game's land is one flat colour, so residential blocks blend in.
      else if (/residential|landuse/.test(layer.id)) color = ["fill-color", colors.land];
    } else if (layer.type === "line") {
      if (/waterway/.test(layer.id)) color = ["line-color", colors.water];
      else if (/road|highway|bridge|tunnel/.test(layer.id))
        color = ["line-color", /casing/.test(layer.id) ? colors.casing : colors.road];
    }
    layers.push(color ? { ...layer, paint: { ...layer.paint, [color[0]]: color[1] } } : layer);
  }
  // Sand beaches over the land, under the roads.
  const firstLine = layers.findIndex(({ type }) => type === "line");
  layers.splice(firstLine === -1 ? layers.length : firstLine, 0, {
    id: "crew-sand",
    type: "fill",
    source: "openmaptiles",
    "source-layer": "landcover",
    filter: ["==", ["get", "class"], "sand"],
    paint: { "fill-color": colors.sand },
  });
  // Buildings under the labels: flat steel blue with a darker edge on the
  // top-down pause map, lavender 3D blocks on the tilted minimap.
  const building = {
    id: "crew-buildings",
    source: "openmaptiles",
    "source-layer": "building",
    minzoom: 13,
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
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.95,
          },
        }
      : {
          ...building,
          type: "fill",
          paint: { "fill-color": colors.building, "fill-outline-color": colors.buildingEdge },
        },
  );
  return { ...original, layers };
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
    map.addSource("crew-heat", { type: "geojson", data: hotspotData() });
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

export function addCrewBlips(map, Marker) {
  return crewBlips.map(({ label, coordinates }) => {
    const element = document.createElement("div");
    element.className = styles.blip;
    element.textContent = label;
    element.setAttribute("aria-hidden", "true");
    return new Marker({ element }).setLngLat(coordinates).addTo(map);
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
