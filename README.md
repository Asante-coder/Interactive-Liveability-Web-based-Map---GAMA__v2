# Interactive Liveability Web-based Map — GAMA

An interactive GIS web application for visualising and analysing urban liveability indicators across the **Greater Accra Metropolitan Area (GAMA), Ghana**.

---

## Overview

This project provides a browser-based mapping tool that lets planners, researchers, and the public explore spatial data on key dimensions of urban liveability in GAMA, including healthcare and educational accessibility, transportation networks, green spaces, flood susceptibility, population density, and a composite spatial liveability index.

**Study area:** Greater Accra Metropolitan Area (GAMA), Ghana  
**Map centre:** 5.675°N, 0.210°W (Zoom 10)  
**Architecture:** Vanilla HTML/CSS/JavaScript + Leaflet.js + GeoServer WMS back-end

---

## Pages

| Page | Indicator | Analysis method |
|---|---|---|
| `index.html` | Landing / overview | Navigation hub |
| `health.html` | Health spatial accessibility | Kernel Density Estimation of health facilities |
| `education.html` | Educational spatial accessibility | Kernel Density of schools |
| `transport.html` | Transportation accessibility | Kernel Density of transport networks |
| `greenSpaces.html` | Green spaces | NDVI + Land Use Land Cover (LULC) analysis |
| `flood.html` | Flood susceptibility | Multi-variate model (elevation, slope, LULC, NDVI) |
| `liveabilityIndex.html` | Spatial liveability index | Composite weighted index |
| `popDensity.html` | Population density | Population distribution surface |


---

## Features

### Map interaction
- Toggle between **OpenStreetMap** and **OpenStreetMap Humanitarian** base maps
- **Layer control** for all raster and vector overlays
- **Hover tooltips** for district names and facility details
- **Address/place search** (Leaflet Control Geocoder)
- **Distance measurement** (Leaflet Ruler)
- **Drawing tools** — draw and edit markers, polylines, polygons, and circles (Leaflet Geoman)
- **Print / export** map (Leaflet EasyPrint)
- **Scale bar** (metric + imperial)
- **Dynamic legends** — exclusive single-legend display, fetched from GeoServer

### Raster WMS layers (served via GeoServer)
| Layer name | Description |
|---|---|
| `density_hlth_gama` | Health facility kernel density |
| `density_eduGama` | Education facility kernel density |
| `trans_density_new` | Transportation network density |
| `green_spaces_gama_ndvi` | Green spaces (NDVI-derived) |
| `ndvi_gama` / `ndvi_gama_1` | NDVI surfaces |
| `lulc_gama_3` | Land Use Land Cover |
| `DEM_GAMA` | Digital Elevation Model |
| `slope_gama` | Slope |
| `flood_gama` | Flood susceptibility |
| `pop_density_2` | Population density |
| `final_SI_Index` | Spatial Liveability Index |

### Vector overlays (GeoJSON)
| File | Contents |
|---|---|
| `gama_gmap.geojson` | GAMA district administrative boundaries |
| `health_facilities_gama.geojson` | Health facility point locations |
| `schools_gama.geojson` | School and educational facility points |
| `trans_gama.geojson` | Transportation network polylines |

---

## Project Structure

```
Interactive-Liveability-Web-based-Map---GAMA___2/
├── Frontend/
│   ├── index.html              # Landing page
│   ├── health.html
│   ├── education.html
│   ├── transport.html
│   ├── greenSpaces.html
│   ├── flood.html
│   ├── liveabilityIndex.html
│   ├── popDensity.html
│   ├── team.html
│   ├── index.js                # Core map logic for all pages
│   ├── map-core.js             # Reusable map initialisation module
│   ├── styles.css              # Application styles
│   ├── config.json             # WMS base URL configuration
│   ├── data/
│   │   ├── gama_gmap.geojson
│   │   ├── health_facilities_gama.geojson
│   │   ├── schools_gama.geojson
│   │   └── trans_gama.geojson
│   └── lib/
│       ├── leaflet-ruler.js
│       └── leaflet-ruler.css
├── asset/
│   └── north.png               # North arrow image
└── README.md
```

---

## Prerequisites

| Requirement | Details |
|---|---|
| **GeoServer** | Version 2.x, running at `http://localhost:8080/geoserver` |
| **Workspace** | `webApp` workspace configured in GeoServer |
| **WMS layers** | All layers listed above published in GeoServer |
| **Web server** | Any static file server (e.g. VS Code Live Server, Python `http.server`) |
| **Browser** | Any modern browser with ES6 module support (Chrome, Firefox, Edge, Safari) |

> The application fetches WMS tiles and legend graphics directly from your local GeoServer instance. CORS must be enabled on GeoServer for the browser to load tiles.

---

## Getting Started

### 1. Set up GeoServer

1. Install and start [GeoServer](https://geoserver.org/) (default port `8080`).
2. Create a workspace named `webApp`.
3. Publish all required raster layers (listed above) into that workspace.
4. Enable CORS in GeoServer (`webxml` filter or `web.xml` configuration).

### 2. Configure the WMS base URL

Open [Frontend/config.json](Frontend/config.json) and confirm (or update) the URL:

```json
{
  "WMS_BASE_URL": "http://localhost:8080/geoserver/webApp/wms"
}
```

### 3. Serve the frontend

**Option A — VS Code Live Server**

Install the [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) extension, then click **Go Live**. The project is pre-configured for port `5501` (`.vscode/settings.json`).

**Option B — Python**

```bash
cd Frontend
python -m http.server 5501
```

Then open `http://localhost:5501/index.html` in your browser.

---

## Dependencies

All front-end dependencies are loaded via CDN at runtime — no package install step is required.

| Library | Version | Purpose |
|---|---|---|
| [Leaflet](https://leafletjs.com/) | 1.9.4 | Core mapping library |
| [Leaflet Geoman](https://geoman.io/leaflet-geoman) | latest | Drawing and editing tools |
| [Leaflet Control Geocoder](https://github.com/perliedman/leaflet-control-geocoder) | latest | Address search |
| [Leaflet Ruler](Frontend/lib/leaflet-ruler.js) | local | Distance measurement |
| [Leaflet EasyPrint](Frontend/leaflet-easyPrint-gh-pages/) | local | Map print/export |

---

## Data Sources

| Dataset | Format | Source |
|---|---|---|
| GAMA administrative boundaries | GeoJSON | OpenStreetMap / local processing |
| Health facilities | GeoJSON | Ghana Health Service / OpenStreetMap |
| Schools | GeoJSON | OpenStreetMap |
| Transportation network | GeoJSON | OpenStreetMap |
| Raster layers (NDVI, LULC, DEM, etc.) | GeoTIFF served via WMS | Remote sensing / spatial analysis outputs |

Metadata for vector datasets is documented in the accompanying `.qmd` files inside `Frontend/data/`.

---

## Development Notes

- The map dimensions are fixed at **1100 × 600 px** in CSS.
- `map-core.js` exports a single `initMap(mapId)` function used by every page.
- `index.js` handles WMS layer creation, GeoJSON loading, legend management, and all plugin initialisation.
- The `trans_gama.geojson` file is approximately **43 MB** — expect a slow initial load for the transport page without a tile server.

---

## Contributing

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Commit your changes: `git commit -m "add: description"`.
4. Push to the branch: `git push origin feature/your-feature`.
5. Open a pull request.

---

---

## License

This project is for academic and research purposes. Please contact the project team before reusing data or code.
