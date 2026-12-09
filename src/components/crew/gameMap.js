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

// Palette sampled from the game's pause map: near-white ground, bright cyan
// water, mint shallows and parks, white roads, pale grey 3D blocks.
const mapColors = {
  land: "#eceeef",
  blocks: "#e3e6ea",
  building: "#d4d8df",
  park: "#c4e5cf",
  water: "#3aacd1",
  road: "#ffffff",
  casing: "#d3d7dc",
  label: "#5d6473",
};

function restyleMap(original, labels) {
  const layers = [];
  for (const layer of original.layers) {
    if (/poi|transit|aeroway|housenumber|boundary|building/.test(layer.id)) continue;
    if (layer.type === "symbol") {
      // The game's map is nearly bare: district names only, none on the minimap.
      if (labels && layer["source-layer"] === "place")
        layers.push({
          ...layer,
          paint: {
            ...layer.paint,
            "text-color": mapColors.label,
            "text-halo-color": mapColors.land,
            "text-halo-width": 1.4,
          },
        });
      continue;
    }
    let color;
    if (layer.type === "background") color = ["background-color", mapColors.land];
    else if (layer.type === "fill") {
      if (/water/.test(layer.id)) color = ["fill-color", mapColors.water];
      else if (/park|landcover/.test(layer.id)) color = ["fill-color", mapColors.park];
      else if (/residential|landuse/.test(layer.id)) color = ["fill-color", mapColors.blocks];
    } else if (layer.type === "line") {
      if (/waterway/.test(layer.id)) color = ["line-color", mapColors.water];
      else if (/road|highway|bridge|tunnel/.test(layer.id))
        color = ["line-color", /casing/.test(layer.id) ? mapColors.casing : mapColors.road];
    }
    layers.push(color ? { ...layer, paint: { ...layer.paint, [color[0]]: color[1] } } : layer);
  }
  // Pale grey 3D blocks, drawn under the labels like the game's minimap.
  const firstLabel = layers.findIndex(({ type }) => type === "symbol");
  layers.splice(firstLabel === -1 ? layers.length : firstLabel, 0, {
    id: "crew-buildings",
    type: "fill-extrusion",
    source: "openmaptiles",
    "source-layer": "building",
    minzoom: 13,
    paint: {
      "fill-extrusion-color": mapColors.building,
      "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-opacity": 0.95,
    },
  });
  return { ...original, layers };
}

export async function loadGameStyle({ labels = true } = {}) {
  baseStyle ??= fetch(styleUrl).then((response) => {
    if (!response.ok) throw new Error("Could not load map style");
    return response.json();
  });
  try {
    return restyleMap(await baseStyle, labels);
  } catch (error) {
    baseStyle = undefined;
    throw error;
  }
}

// Heat zones, the pink GPS route and crew blips, shared by the map and the minimap.
export function addCrewLayers(map, { route, heat = true, scale = 1 }) {
  if (heat) {
    map.addSource("crew-heat", { type: "geojson", data: hotspotData() });
    map.addLayer({
      id: "crew-heat-fill",
      source: "crew-heat",
      type: "fill",
      paint: {
        // Plain red sampled from the game's minimap heat; the old crimson read pink.
        "fill-color": "#a82420",
        "fill-opacity": ["interpolate", ["linear"], ["get", "heat"], 0, 0.5, 1, 0.62],
      },
    });
    map.addLayer({
      id: "crew-heat-line",
      source: "crew-heat",
      type: "line",
      paint: { "line-color": "#7e1714", "line-width": 2 * scale, "line-opacity": 0.95 },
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
