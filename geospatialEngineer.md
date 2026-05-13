# Geospatial Engineer Implementation Roadmap
## Spatial Selection & Insight Panel — GAMA Interactive Liveability Map

**Author:** Senior Geospatial Engineer  
**Target project:** Interactive Liveability Web-based Map — GAMA  
**Date:** 2026-05-13

---

## 1. Problem Statement

Analysts need immediate spatial context when they draw on the map or click a location. The drawing tools (Leaflet Geoman) allow free drawing but produce no analytical output. The goal is: any polygon drawn or point placed/clicked triggers a collapsible right-side insight panel showing which GAMA districts are selected, their individual facility counts (polygon, health/education pages), a summary sentence, and indicator-specific analyst notes.

---

## 2. Solution Architecture

### 2.1 Panel Layout

The insight panel is a collapsible tab overlay anchored to the right edge of the map container. The map div is **not resized** — it remains at 1100 × 600 px. A 26 px teal tab strip is always visible; clicking it slides in a 272 px content body panel using a CSS width transition.

```
+---------------------------------------------------------------------+
|  #map-container  (position: relative)                               |
|                                                                     |
|  +-----------------------------------------------------------+  |
|  |  map div  (1100 x 600 px -- unchanged)                    |  |
|  |                                                           |  |
|  |  [OpenStreetMap base tiles]                               |  |
|  |  [WMS raster overlays]                                    |  |
|  |  [GAMA district GeoJSON boundaries]                       |  |
|  |  [Health / school point markers]                          |  |
|  |                                                           |  |
|  |  Leaflet controls (z-index ~1000):                        |  |
|  |    [+/-]  [Layers]  [Draw toolbar]  [Measure]  [Search]  |  |
|  |                                                           |  |
|  |                      +--------------------+ +---+         |  |
|  |  Insight panel       |  .ip-body          | |   |         |  |
|  |  (z-index: 900)      |  (width: 0 px      | | P |         |  |
|  |                      |   -> 272 px on     | | I |         |  |
|  |                      |      expand)       | | N |         |  |
|  |                      |                    | |   |         |  |
|  |                      |  District(s) (3)   | | I |         |  |
|  |                      |  [Accra Metro]     | | N |         |  |
|  |                      |  [La Dade-Kotopon] | | S |         |  |
|  |                      |  [Korle Klottey]   | | I |         |  |
|  |                      |                    | | G |         |  |
|  |                      |  Selection area    | | H |         |  |
|  |                      |  12.40 km2         | | T |         |  |
|  |                      |                    | |   |         |  |
|  |                      |  Health Fac. by    | | < |         |  |
|  |                      |  district          | |   |         |  |
|  |                      |  Accra  [====] 47  | | 2 |         |  |
|  |                      |  La Dad [==]   18  | | 6 |         |  |
|  |                      |  Korle  [=]     9  | | p |         |  |
|  |                      |                    | | x |         |  |
|  |                      |  Summary --------- | |   |         |  |
|  |                      |  Polygon intersects| +---+         |  |
|  |                      |  3 districts...    |               |  |
|  |                      |                    |               |  |
|  |                      |  Analyst Notes --- |               |  |
|  |                      |  - Accra Metro     |               |  |
|  |                      |    holds highest   |               |  |
|  |                      |    concentration.. |               |  |
|  |                      +--------------------+               |  |
|  +-----------------------------------------------------------+  |
+---------------------------------------------------------------------+
```

**Key layout constraints:**
- `z-index: 900` keeps the panel above tiles and GeoJSON overlays but below Leaflet controls at ~1000.
- `pointer-events: none` on `#insight-panel` passes map clicks through the gap; `pointer-events: auto` is restored on `.ip-body` and `.ip-tab` individually.
- The body width animates via a CSS `transition` (0 to 272 px), keeping the animation GPU-composited and avoiding map layout reflow.

---

### 2.2 Module Architecture

```
Frontend/
|
+-- index.html              Home page (GAMA boundary only)
+-- health.html             Health accessibility page
+-- education.html          Education accessibility page
+-- transport.html          Transportation accessibility page
+-- greenSpaces.html        Green spaces / NDVI page
+-- flood.html              Flood susceptibility page
+-- liveabilityIndex.html   Composite liveability index page
+-- popDensity.html         Population density page
|
+-- map-core.js             Initialises Leaflet map + Geoman draw tools
|                           Returns { map, layerControl }
|                           No changes needed for insight panel
|
+-- index.js                One DOMContentLoaded block per page
|   |                       Loads GeoJSON, adds WMS layers, wires legend,
|   |                       then calls initSpatialInsight(...)
|   |
|   +-- imports ----------> spatial-insight.js
|                           Exported: initSpatialInsight(map, gamaFC, config)
|                           Internal functions:
|                             _buildShell       shell + tab toggle
|                             _showPlaceholder  idle state
|                             _expand           auto-open on analysis
|                             _runPolygon       polygon/circle path
|                             _runPoint         click/marker path
|                             _countFacilities  per-district counts
|                             _breakdownRows    CSS bar rows (polygon)
|                             _render           full panel HTML
|                             _summaryText      one-sentence summary
|                             _analystNotes     GAMA-specific bullets
|
+-- styles.css              All panel styles:
|                             #insight-panel, .ip-body, .ip-tab,
|                             .ip-chevron, .ip-header, .ip-tag,
|                             .ip-stat, .ip-insight-text, .ip-notes,
|                             .ip-breakdown-*, district tags
|
+-- data/
    +-- gama_gmap.geojson              25 GAMA districts (ADM2_EN)
    +-- health_facilities_gama.geojson Point features for counting
    +-- schools_gama.geojson           Point features for counting

GeoServer (localhost:8080) -- webApp workspace
    +-- density_hlth_gama          Health kernel density (WMS)
    +-- density_eduGama            Education kernel density (WMS)
    +-- trans_density_new          Transport density (WMS)
    +-- green_spaces_gama_ndvi     NDVI / green spaces (WMS)
    +-- ndvi_gama / ndvi_gama_1    Raw NDVI rasters (WMS)
    +-- flood_gama                 Flood susceptibility (WMS)
    +-- lulc_gama_3 / slope_gama / DEM_GAMA  Flood inputs (WMS)
    +-- final_SI_Index             Composite liveability index (WMS)
    +-- pop_density_2              Population density (WMS)
```

---

### 2.3 Spatial Analysis Engine

All spatial operations run client-side using **Turf.js 6.x** (no server round-trip for intersection):

- **Point selection** (map click or marker draw) — `booleanPointInPolygon` identifies which district contains the point.
- **Polygon selection** (rectangle, freehand polygon, circle draw) — `booleanIntersects` identifies all districts that overlap the drawn shape. Circles are converted to polygon geometry via `turf.circle` before intersection.
- **Area calculation** — `turf.area` computes selection area in km2 for polygon/circle draws.
- **Facility counting** — for health and education pages, counts Point features inside each selected district using `booleanPointInPolygon` applied to the facility GeoJSON.

---

### 2.4 Panel Content

For each selection the panel renders:

- **District tags** — name badges for every GAMA district intersected or containing the selection. When a polygon spans multiple districts, the count is shown inline in the label (e.g. "District(s) (3)").
- **Selection area** — shown in km2 for polygon/circle draws only.
- **Facility breakdown** — polygon selections only, and only on pages with facility point data (health, education). Renders one horizontal bar per intersected district showing its individual facility count, normalised against the district with the highest count. Built from inline CSS — no Chart.js.
- **Summary sentence** — one line stating the selection type, district names, area, and total facility count (where applicable).
- **Analyst notes** — 2–4 GAMA-specific bullet points drawn from documented spatial characteristics of the selected districts and the active indicator.

There is no classification badge and no raster value query. Analyst notes provide the contextual interpretation in plain language.

---

## 3. User Interaction Flow

```
User action
    |
    +-> Map click (outside draw mode)
    |       |
    |       +- Guard: globalDrawModeEnabled() -> exit (no analysis during draw)
    |       |
    |       +- turf.point([lng, lat])
    |               |
    |               +-> _runPoint(point, gamaFC, config, 'Point')
    |
    +-> Draw complete (pm:create event fires)
            |
            +- shape === 'Circle'
            |       +- turf.circle([lng, lat], radiusKm) -> polygon feature
            |
            +- shape === 'Marker'
            |       +- e.layer.toGeoJSON() -> point feature
            |               +-> _runPoint(..., 'Marker')
            |
            +- shape === 'Rectangle' / 'Polygon'
                    +- e.layer.toGeoJSON() -> polygon feature
                            +-> _runPolygon(feature, gamaFC, config)


_runPolygon(drawnFeature, gamaFC, config)
    |
    +- For each of 25 GAMA districts:
    |       turf.booleanIntersects(drawnFeature, district)
    |       -> collect intersecting districts[]
    |
    +- turf.area(drawnFeature) / 1e6  -> areaKm2
    |
    +- _countFacilities(districts, config.facilityData)
    |       -> [{ name, count }, ...]  or null
    |
    +-> _render({ selectionType:'Polygon', districts, areaKm2, counts, config })


_runPoint(pointFeature, gamaFC, config, label)
    |
    +- For each of 25 GAMA districts:
    |       turf.booleanPointInPolygon(pointFeature, district)
    |       -> collect containing districts[]  (usually 0 or 1)
    |
    +- _countFacilities(districts, config.facilityData)
    |
    +-> _render({ selectionType:label, districts, areaKm2:null, counts, config })


_render(...)
    |
    +- districts.length === 0
    |       -> "falls outside GAMA boundary" message
    |       -> _expand()
    |       -> return
    |
    +- _summaryText(selectionType, names, areaKm2, counts, pageTitle)
    |       -> "Polygon intersects <X>, <Y> and <Z>, covering 12.4 km2 -- 74 health features."
    |
    +- _analystNotes(pageTitle, names, counts, areaKm2)
    |       -> 2-4 HTML bullet strings, indicator + district specific
    |
    +- _breakdownRows(counts)  [polygon + facilityData only]
    |       -> one bar row per district
    |       -> bar width = (district count / max count) x 100%
    |       -> pure CSS -- no Chart.js
    |
    +- Inject HTML into .ip-body:
    |       [header + Polygon/Point/Marker badge]
    |       [district name tags -- "(N)" count label when polygon multi-district]
    |       [area stat -- polygon only]
    |       [facility breakdown bars -- polygon + facilityData only]
    |       [summary sentence]
    |       [analyst notes list]
    |
    +- _expand()  ->  panel slides open automatically
```

---

## 4. Files Changed

| File | Change |
|---|---|
| `Frontend/spatial-insight.js` | New module — all spatial logic and panel rendering |
| `Frontend/styles.css` | Added collapsible tab panel CSS and `.ip-breakdown-*` bar styles |
| `Frontend/index.js` | Added `initSpatialInsight` call in each page block; removed unused `wmsUrl`, `layerName`, `rasterThresholds` config keys |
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

## 5. Analyst Notes Coverage

The notes engine fires indicator-specific bullets based on the `pageTitle` config value and the names of the intersected districts. Coverage per indicator:

- **Health** — facility count, concentration in Accra Metropolis vs. underserved Ashaiman/Kpone, kernel density caveat (proximity not equal to capacity).
- **Education** — school count, private-institution bias in central districts, peri-urban school-to-student pressure, quality caveat (proximity not equal to attainment).
- **Transport** — Accra–Tema corridor congestion, peri-urban informal transit dependence, road quality caveat (density not equal to service frequency), large-area note.
- **Green Spaces** — low green space per capita in high-density core, NDVI caveat (all vegetation, not only public parks), peri-urban green loss from development.
- **Flood** — recurring flooding near Odaw River and Korle Lagoon, Densu floodplain risk in Ablekuma, stormwater drainage deficit in Tema/Ashaiman, modelling caveat.
- **Population Density** — inner-city density exceeding 10,000/km2, Ashaiman informal growth rate, peri-urban expansion, infrastructure deficit warning.
- **Liveability Index** — higher-scoring districts correlated with service access and green space, compounding deficits in lower-scoring districts, index weight disclosure (Health 30%, Education 25%, Transport 20%, Green Spaces 15%, Flood 10%), intra-district variation caveat.

---

## 6. Known Constraints

- **Transport data size** — `trans_gama.geojson` is ~43 MB. Facility counting for transport is intentionally skipped. Analyst notes still provide GAMA-specific context from district names. If counting is required in future, use a GeoServer WFS spatial filter rather than loading the full file client-side.

- **ES6 module scope** — `spatial-insight.js` uses `export`. All HTML pages load `index.js` with `type="module"`, so the import chain works without a build step.

- **Multiple `DOMContentLoaded` listeners** — one listener per page block in `index.js`. Each guards itself with `initMap('specific-id')`, which returns `null` if the target element is absent; only the correct block fires per page load.

- **Draw mode click guard** — the map `click` handler exits early if Leaflet Geoman's global draw mode is active, preventing point analysis from firing mid-draw.

- **Circle geometry** — Leaflet's native `Circle.toGeoJSON()` returns a Point, not a polygon. Turf's `booleanIntersects` requires a polygon, so circles are converted via `turf.circle([lng, lat], radiusKm)` before intersection testing.

- **Name-based analyst notes** — district matching uses partial lowercase string checks against `ADM2_EN` property values. Correct partial strings: `accra metro`, `la dade`, `nkwantanang`, `adenta`, `korle klottey`, `ashaiman`, `kpone`, `ablekuma`, `ayawaso`, `okaikwei`, `weija`, `ga east`, `ga west`, `ga north`, `tema`.

---

## 7. Testing Checklist

- Panel tab visible at right edge on every page load; body hidden until clicked.
- Tab click expands body to 272 px; chevron rotates 180 degrees; second click collapses.
- Map click inside GAMA — panel auto-expands, shows district tag, summary, analyst notes.
- Map click outside GAMA — panel shows "falls outside GAMA study boundary" message.
- Polygon over one district — district tag, area in km2, analyst notes; no breakdown bars (single district, bar would just be 100%).
- Polygon over multiple districts — district count label shows "(N)", all tags listed, notes fire for relevant matches.
- Polygon on health/education page — facility breakdown bars appear, one row per intersected district, bar widths proportional to count.
- Polygon on transport/green/flood/liveability/population pages — breakdown section hidden (no facilityData).
- Marker draw — identifies district, selection badge shows "Marker".
- Circle draw — converted to polygon correctly, district intersection and breakdown work.
- Health / Education pages — facility count appears in summary sentence AND in breakdown bars.
- Second interaction — panel updates cleanly, breakdown bars re-render, no stale content, no console errors.
- Leaflet controls (zoom, layers, draw toolbar) remain fully clickable when panel is expanded.
