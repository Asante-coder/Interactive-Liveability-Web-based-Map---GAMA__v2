import { initMap } from './map-core.js';
import { initSpatialInsight } from './spatial-insight.js';

// ---------------------------------------------------------------------------
// Shared utility: fetch GeoJSON and return both the raw data and Leaflet layer
// ---------------------------------------------------------------------------
async function fetchGeoJSON(url, options) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to load ${url}: ${response.statusText}`);
    const data = await response.json();
    return { data, layer: L.geoJSON(data, options) };
}

// ---------------------------------------------------------------------------
// Legend Control
// ---------------------------------------------------------------------------
L.Control.Legend = L.Control.extend({
    options: { position: 'bottomleft', title: 'Legend', wmsUrl: '', layerName: '' },
    onAdd: function (map) {
        const div = L.DomUtil.create('div', 'info legend');
        const title = L.DomUtil.create('h4', '', div);
        title.innerHTML = this.options.title;
        const img = L.DomUtil.create('img', '', div);
        img.src = `${this.options.wmsUrl}?REQUEST=GetLegendGraphic&VERSION=1.1.0&FORMAT=image/png&LAYER=${this.options.layerName}&STYLE=`;
        return div;
    }
});
L.control.legend = (opts) => new L.Control.Legend(opts);

// ---------------------------------------------------------------------------
// Home page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('home-map');
    if (!result) return;
    const { map, layerControl } = result;

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top' });
        }
    };

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'GAMA Overview',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});

// ---------------------------------------------------------------------------
// Health page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('health-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';

    const healthDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
        layers: 'webApp:density_hlth_gama', format: 'image/png', transparent: true, version: '1.1.0'
    });

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const healthStyle = {
        pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
            radius: 4, fillColor: '#08a5ff', color: '#05507d',
            weight: 1.5, opacity: 1, fillOpacity: 0.8
        }),
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(
                    `<b>Name:</b> ${feature.properties.NAME || 'N/A'}<br><b>Type:</b> ${feature.properties.UnitTypeNa || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'health-facility-tooltip' });
        }
    };

    healthDensityLayer.addTo(map);
    layerControl.addOverlay(healthDensityLayer, 'Health Density');

    const healthLegend = L.control.legend({
        position: 'bottomleft', title: 'Health Density',
        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:density_hlth_gama'
    });
    healthLegend.addTo(map);

    map.on('overlayadd',    e => { if (e.name === 'Health Density') healthLegend.addTo(map); });
    map.on('overlayremove', e => { if (e.name === 'Health Density') healthLegend.remove(); });

    Promise.all([
        fetchGeoJSON('data/gama_gmap.geojson', gamaStyle),
        fetchGeoJSON('data/health_facilities_gama.geojson', healthStyle)
    ]).then(([{ data: gamaRaw, layer: gamaLayer }, { data: healthRaw, layer: healthLayer }]) => {
        gamaLayer.addTo(map);
        layerControl.addOverlay(gamaLayer, 'GAMA Map');
        layerControl.addOverlay(healthLayer, 'Health Facilities');

        initSpatialInsight(map, gamaRaw, {
            panelId: 'insight-panel',
            pageTitle: 'Health Accessibility',
            facilityData: healthRaw,
            facilityLabel: 'Health Facilities'
        });
    }).catch(console.error);
});

// ---------------------------------------------------------------------------
// Education page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('edu-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';

    const educationDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
        layers: 'webApp:density_eduGama', format: 'image/png', transparent: true, version: '1.1.0'
    });

    const gamaStyle = {
        style: { color: 'white', weight: 1, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const schoolStyle = {
        pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
            radius: 4, fillColor: '#08a5ff', color: '#05507d',
            weight: 1.5, opacity: 1, fillOpacity: 0.8
        }),
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(
                    `<b>Name:</b> ${feature.properties.name || 'N/A'}<br><b>Type:</b> ${feature.properties.amenity || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'Education-facility-tooltip' });
        }
    };

    educationDensityLayer.addTo(map);
    layerControl.addOverlay(educationDensityLayer, 'Education Density');

    const educationLegend = L.control.legend({
        position: 'bottomleft', title: 'Education Density',
        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:density_eduGama'
    });
    educationLegend.addTo(map);

    map.on('overlayadd',    e => { if (e.name === 'Education Density') educationLegend.addTo(map); });
    map.on('overlayremove', e => { if (e.name === 'Education Density') educationLegend.remove(); });

    Promise.all([
        fetchGeoJSON('data/gama_gmap.geojson', gamaStyle),
        fetchGeoJSON('data/schools_gama.geojson', schoolStyle)
    ]).then(([{ data: gamaRaw, layer: gamaLayer }, { data: schoolsRaw, layer: schoolsLayer }]) => {
        gamaLayer.addTo(map);
        layerControl.addOverlay(gamaLayer, 'GAMA Map');
        layerControl.addOverlay(schoolsLayer, 'Education Facilities');

        initSpatialInsight(map, gamaRaw, {
            panelId: 'insight-panel',
            pageTitle: 'Educational Accessibility',
            facilityData: schoolsRaw,
            facilityLabel: 'Schools'
        });
    }).catch(console.error);
});

// ---------------------------------------------------------------------------
// Transportation page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('trans-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';

    const transportDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
        layers: 'webApp:trans_density_new', format: 'image/png', transparent: true, version: '1.1.0'
    });

    const gamaStyle = {
        style: { color: 'black', weight: 1, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    transportDensityLayer.addTo(map);
    layerControl.addOverlay(transportDensityLayer, 'Transportation Density');

    const transportLegend = L.control.legend({
        position: 'bottomleft', title: 'Transportation Density',
        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:trans_density_new'
    });
    transportLegend.addTo(map);

    map.on('overlayadd',    e => { if (e.name === 'Transportation Density') transportLegend.addTo(map); });
    map.on('overlayremove', e => { if (e.name === 'Transportation Density') transportLegend.remove(); });

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'Transportation Accessibility',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});

// ---------------------------------------------------------------------------
// Green Spaces page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('green-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';
    let activeLegend = null;

    const ndvi_1Layer     = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:ndvi_gama',            format: 'image/png', transparent: true, version: '1.1.0' });
    const ndvi_2Layer     = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:ndvi_gama_1',          format: 'image/png', transparent: true, version: '1.1.0' });
    const greenSpacesLayer= L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:green_spaces_gama_ndvi',format: 'image/png', transparent: true, version: '1.1.0' });

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const legends = {
        'Green Spaces': L.control.legend({ position: 'bottomleft', title: 'Green Spaces Legend', wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:green_spaces_gama_ndvi' }),
        'NDVI 1':       L.control.legend({ position: 'bottomleft', title: 'NDVI 1 Legend',        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:ndvi_gama' }),
        'NDVI 2':       L.control.legend({ position: 'bottomleft', title: 'NDVI 2 Legend',        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:ndvi_gama_1' })
    };

    layerControl.addOverlay(greenSpacesLayer, 'Green Spaces');
    layerControl.addOverlay(ndvi_1Layer, 'NDVI 1');
    layerControl.addOverlay(ndvi_2Layer, 'NDVI 2');

    greenSpacesLayer.addTo(map);
    activeLegend = legends['Green Spaces'];
    activeLegend.addTo(map);

    map.on('overlayadd', (e) => {
        if (activeLegend) activeLegend.remove();
        activeLegend = legends[e.name] || null;
        if (activeLegend) activeLegend.addTo(map);
    });
    map.on('overlayremove', (e) => {
        if (activeLegend && e.name === activeLegend.options.title.replace(' Legend', '')) {
            activeLegend.remove();
            activeLegend = null;
        }
    });

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'Green Spaces',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});

// ---------------------------------------------------------------------------
// Flood page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('flood-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';
    let activeLegend = null;

    const lulcLayer  = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:lulc_gama_3',  format: 'image/png', transparent: true, version: '1.1.0' });
    const slopeLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:slope_gama',   format: 'image/png', transparent: true, version: '1.1.0' });
    const demLayer   = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:DEM_GAMA',     format: 'image/png', transparent: true, version: '1.1.0' });
    const ndviLayer  = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:ndvi_gama',    format: 'image/png', transparent: true, version: '1.1.0' });
    const floodLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, { layers: 'webApp:flood_gama',   format: 'image/png', transparent: true, version: '1.1.0' });

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const legends = {
        'LULC':  L.control.legend({ position: 'bottomleft', title: 'LULC Legend',  wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:lulc_gama_3' }),
        'Slope': L.control.legend({ position: 'bottomleft', title: 'Slope Legend', wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:slope_gama' }),
        'DEM':   L.control.legend({ position: 'bottomleft', title: 'DEM Legend',   wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:DEM_GAMA' }),
        'NDVI':  L.control.legend({ position: 'bottomleft', title: 'NDVI Legend',  wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:ndvi_gama' }),
        'Flood': L.control.legend({ position: 'bottomleft', title: 'Flood Legend', wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:flood_gama' })
    };

    layerControl.addOverlay(lulcLayer,  'LULC');
    layerControl.addOverlay(slopeLayer, 'Slope');
    layerControl.addOverlay(demLayer,   'DEM');
    layerControl.addOverlay(ndviLayer,  'NDVI');
    layerControl.addOverlay(floodLayer, 'Flood');

    floodLayer.addTo(map);
    activeLegend = legends['Flood'];
    activeLegend.addTo(map);

    map.on('overlayadd', (e) => {
        if (activeLegend) activeLegend.remove();
        activeLegend = legends[e.name] || null;
        if (activeLegend) activeLegend.addTo(map);
    });
    map.on('overlayremove', (e) => {
        if (activeLegend && e.name === activeLegend.options.title.replace(' Legend', '')) {
            activeLegend.remove();
            activeLegend = null;
        }
    });

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map (Interactive)');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'Flood Susceptibility',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});

// ---------------------------------------------------------------------------
// Spatial Liveability Index page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('live-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';

    const spatialIndexLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
        layers: 'webApp:final_SI_Index', format: 'image/png', transparent: true, version: '1.1.0'
    });

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const spatialIndexLegend = L.control.legend({
        position: 'bottomleft', title: 'Spatial Liveability Legend',
        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:final_SI_Index'
    });

    layerControl.addOverlay(spatialIndexLayer, 'Spatial Liveability Index');
    spatialIndexLayer.addTo(map);
    spatialIndexLegend.addTo(map);

    map.on('overlayadd',    e => { if (e.name === 'Spatial Liveability Index') spatialIndexLegend.addTo(map); });
    map.on('overlayremove', e => { if (e.name === 'Spatial Liveability Index') spatialIndexLegend.remove(); });

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'Spatial Liveability',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});

// ---------------------------------------------------------------------------
// Population Density page
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    const result = initMap('popDens-map');
    if (!result) return;
    const { map, layerControl } = result;

    const GEOSERVER_URL = 'http://localhost:8080';

    const popdenseLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
        layers: 'webApp:pop_density_2', format: 'image/png', transparent: true, version: '1.1.0'
    });

    const gamaStyle = {
        style: { color: 'black', weight: 2, fillOpacity: 0 },
        onEachFeature: (feature, layer) => {
            if (feature.properties)
                layer.bindTooltip(`District: ${feature.properties.ADM2_EN || 'N/A'}`,
                    { permanent: false, direction: 'top', className: 'district-tooltip-large' });
        }
    };

    const popdenseLegend = L.control.legend({
        position: 'bottomleft', title: 'Population Density Legend',
        wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`, layerName: 'webApp:pop_density_2'
    });

    layerControl.addOverlay(popdenseLayer, 'Population Density');
    popdenseLayer.addTo(map);
    popdenseLegend.addTo(map);

    map.on('overlayadd',    e => { if (e.name === 'Population Density') popdenseLegend.addTo(map); });
    map.on('overlayremove', e => { if (e.name === 'Population Density') popdenseLegend.remove(); });

    fetchGeoJSON('data/gama_gmap.geojson', gamaStyle)
        .then(({ data: gamaRaw, layer: gamaLayer }) => {
            gamaLayer.addTo(map);
            layerControl.addOverlay(gamaLayer, 'GAMA Map');

            initSpatialInsight(map, gamaRaw, {
                panelId: 'insight-panel',
                pageTitle: 'Population Density',
                facilityData: null,
                facilityLabel: null
            });
        })
        .catch(console.error);
});
