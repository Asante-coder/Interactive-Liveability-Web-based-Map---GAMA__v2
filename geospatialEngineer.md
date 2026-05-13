# Geospatial Engineer Implementation Roadmap
## Spatial Selection & Insight Panel — GAMA Interactive Liveability Map

**Author:** Senior Geospatial Engineer  
**Target project:** Interactive Liveability Web-based Map — GAMA  
**Date:** 2026-05-13

---

## 1. Problem Statement

Analysts need immediate spatial context when they draw on the map or click a location. The drawing tools (Leaflet Geoman) allow free drawing but produce no analytical output. The goal is: any polygon drawn or point placed/clicked triggers a collapsible right-side insight panel showing which GAMA districts are selected, a one-sentence summary, and indicator-specific analyst notes.

---

## 2. Solution Architecture

### Panel Layout

The insight panel is a collapsible tab overlay anchored to the right edge of the map container. The map div is **not resized** — it remains at 1100 × 600 px. A 26 px teal tab strip is always visible; clicking it slides in a 272 px content body panel using a CSS width transition.

The panel sits at `z-index: 900`, above map tiles and GeoJSON overlays but below Leaflet controls (zoom, layer switcher, draw toolbar) at ~1000. The panel container uses `pointer-events: none` so map clicks pass through the gap between the body and the tab; `pointer-events: auto` is restored on the body and tab individually.

### Module Structure

A dedicated ES6 module — `Frontend/spatial-insight.js` — is imported by `index.js`. It exports a single initialisation function that accepts the Leaflet map instance, the raw GAMA district GeoJSON, and a page-specific config object. The config carries only: the panel element ID, the page title (used to select appropriate analyst notes), and optional facility point data for counting.

### Spatial Analysis Engine

All spatial operations are performed client-side using **Turf.js 6.x**:

- **Point selection** (map click or marker draw) — `booleanPointInPolygon` identifies which district contains the point.
- **Polygon selection** (rectangle, polygon, circle draw) — `booleanIntersects` identifies all districts that overlap the drawn shape. Circles are converted to polygon geometry via `turf.circle` before intersection.
- **Area calculation** — `turf.area` computes selection area in km² for polygon selections.
- **Facility counting** — for pages with point feature data (health, education), counts how many facility points fall inside each selected district using `booleanPointInPolygon`.

### Panel Content

For each selection the panel renders:

- **District tags** — name badges for every GAMA district intersected or containing the selection.
- **Selection area** — shown in km² for polygon/circle draws only.
- **Summary sentence** — one line stating the selection type, district names, area, and total facility count (where applicable).
- **Analyst notes** — 2–4 GAMA-specific bullet points drawn from documented spatial characteristics of the selected districts and the active indicator.

There is no classification badge and no raster value query. Analyst notes provide the contextual interpretation in plain language.

---

## 3. Files Changed

| File | Change |
|---|---|
| `Frontend/spatial-insight.js` | New module — all spatial logic and panel rendering |
| `Frontend/styles.css` | Added collapsible tab panel CSS (`#insight-panel`, `.ip-body`, `.ip-tab`, `.ip-chevron`, district tags, stat display, notes list) |
| `Frontend/index.js` | Added `initSpatialInsight` call in each page block; removed unused `wmsUrl`, `layerName`, and `rasterThresholds` config keys |
| `Frontend/health.html` | Added `<div id="insight-panel">` inside `#map-container` |
| `Frontend/education.html` | Same |
| `Frontend/transport.html` | Same |
| `Frontend/greenSpaces.html` | Same |
| `Frontend/flood.html` | Same |
| `Frontend/liveabilityIndex.html` | Same |
| `Frontend/popDensity.html` | Same |
| `Frontend/index.html` | Same |
| `Frontend/map-core.js` | No change — existing draw controls and `pm:create` event remain as-is |

---

## 4. Analyst Notes Coverage

The notes engine fires indicator-specific bullets based on the `pageTitle` config value and the names of the intersected districts. Coverage per indicator:

- **Health** — facility count, concentration in Accra Metropolis vs. underserved Ashaiman/Kpone, kernel density caveat (proximity ≠ capacity).
- **Education** — school count, private-institution bias in central districts, peri-urban school-to-student pressure, quality caveat (proximity ≠ attainment).
- **Transport** — Accra–Tema corridor congestion, peri-urban informal transit dependence, road quality caveat (density ≠ service frequency), large-area note.
- **Green Spaces** — low green space per capita in high-density core, NDVI caveat (all vegetation, not only public parks), peri-urban green loss from development.
- **Flood** — recurring flooding near Odaw River and Korle Lagoon, Densu floodplain risk in Ablekuma, stormwater drainage deficit in Tema/Ashaiman, modelling caveat.
- **Population Density** — inner-city density exceeding 10,000/km², Ashaiman informal growth rate, peri-urban expansion, infrastructure deficit warning.
- **Liveability Index** — higher-scoring districts correlated with service access and green space, compounding deficits in lower-scoring districts, index weight disclosure (Health 30%, Education 25%, Transport 20%, Green Spaces 15%, Flood 10%), intra-district variation caveat.

---

## 5. Known Constraints

- **Transport data size** — `trans_gama.geojson` is ~43 MB. Facility counting for transport is intentionally skipped. Analyst notes still provide GAMA-specific context from district names. If counting is required in future, use a GeoServer WFS spatial filter rather than loading the full file client-side.

- **ES6 module scope** — `spatial-insight.js` uses `export`. All HTML pages load `index.js` with `type="module"`, so the import chain works without a build step.

- **Multiple `DOMContentLoaded` listeners** — one listener per page block in `index.js`. Each guards itself with `initMap('specific-id')`, which returns `null` if the target element is absent; only the correct block fires per page load.

- **Draw mode click guard** — the map `click` handler exits early if Leaflet Geoman's global draw mode is active, preventing point analysis from firing mid-draw.

---

## 6. Testing Checklist

- Panel tab visible at right edge on every page load; body hidden until clicked.
- Tab click expands body to 272 px; chevron rotates; second click collapses.
- Map click inside GAMA — panel auto-expands, shows district tag, summary, analyst notes.
- Map click outside GAMA — panel shows "falls outside GAMA study boundary" message.
- Polygon drawn over one district — district tag, area in km², correct analyst notes.
- Polygon drawn over multiple districts — all district tags listed, notes fire for each relevant match.
- Marker draw — identifies district, badge type shows "Marker".
- Circle draw — converted to polygon correctly, district intersection works.
- Health / Education pages — facility count appears in summary sentence.
- Second interaction — panel updates cleanly, no stale content, no console errors.
