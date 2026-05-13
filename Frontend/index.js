import { initMap } from './map-core.js';

/**
 * Fetches a local GeoJSON file and creates a Leaflet GeoJSON layer from it.
 * @param {string} name - The name of the layer.
 * @param {string} url - The URL or path to the GeoJSON file.
 * @param {object} options - The Leaflet style and onEachFeature options.
 * @returns {Promise<L.GeoJSON|null>} A promise that resolves to the Leaflet GeoJSON layer or null on error.
 */
async function loadGeoJSON(name, url, options) {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch GeoJSON: ${response.statusText}`);
        }
        const data = await response.json();
        
        const layer = L.geoJSON(data, options);
        return layer;
    } catch (error) {
        console.error(`There was a problem loading the GeoJSON layer "${name}":`, error);
        return null;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('home-map');
  
    if (map && layerControl) {

        const geojsonOptions = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                // Directly create the tooltip string here
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top"
                    });
                }
            }
        };

        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptions)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });
    }

    
});


// ------------------------------------------------------------------
// Part 1: New Legend Control Implementation
// ------------------------------------------------------------------
L.Control.Legend = L.Control.extend({
    options: {
        position: 'bottomleft',
        title: 'Legend',
        wmsUrl: '',
        layerName: ''
    },

    onAdd: function (map) {
        const div = L.DomUtil.create('div', 'info legend');
        const title = L.DomUtil.create('h4', '', div);
        title.innerHTML = this.options.title;
        
        const legendImg = L.DomUtil.create('img', '', div);
        legendImg.src = `${this.options.wmsUrl}?REQUEST=GetLegendGraphic&VERSION=1.1.0&FORMAT=image/png&LAYER=${this.options.layerName}&STYLE=`;
        
        return div;
    }
});

L.control.legend = function (opts) {
    return new L.Control.Legend(opts);
};

//Health
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('health-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';
        
        // ------------------------------------------------------------------
        // Part 2: Define WMS Raster Layers
        // ------------------------------------------------------------------
        const healthDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:density_hlth_gama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        // ------------------------------------------------------------------
        // Part 3: Define GeoJSON Layers
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };

        const geojsonOptionsHealth = {
            pointToLayer: function (feature, latlng) {
                return L.circleMarker(latlng, {
                    radius: 4,
                    fillColor: "#08a5ff",
                    color: "#05507d",
                    weight: 1.5,
                    opacity: 1,
                    fillOpacity: 0.8
                });
            },
            onEachFeature: function (feature, layer) {
                if (feature.properties) {
                    const facilityName = feature.properties.NAME || "N/A";
                    const facilityType = feature.properties.UnitTypeNa || "N/A";
                    const tooltipHtml = `<b>Name:</b> ${facilityName}<br><b>Type:</b> ${facilityType}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'health-facility-tooltip'
                    });
                }
            }
        };

        // ------------------------------------------------------------------
        // Part 4: Add Layers and Legend to the Map
        // ------------------------------------------------------------------
        
        // Add WMS layer to map and control
        healthDensityLayer.addTo(map);
        layerControl.addOverlay(healthDensityLayer, "Health Density");

        // Add GeoJSON layers to map and control
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        loadGeoJSON("GAMA Health", "data/health_facilities_gama.geojson", geojsonOptionsHealth)
            .then(healthGeoJSONLayer => {
                if (healthGeoJSONLayer) {
                    // healthGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(healthGeoJSONLayer, "Health Facilities");
                }
            });

        // Create and add the legend for the Health Density layer
        const healthLegend = L.control.legend({
            position: 'bottomleft',
            title: 'Health Density',
            wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
            layerName: 'webApp:density_hlth_gama'
        });
        
        // Show the legend only when the layer is active
        healthLegend.addTo(map);

        map.on('overlayadd', function(eventLayer) {
            if (eventLayer.name === 'Health Facilities (Density)') {
                healthLegend.addTo(map);
            }
        });

        map.on('overlayremove', function(eventLayer) {
            if (eventLayer.name === 'Health Facilities (Density)') {
                healthLegend.remove();
            }
        });
    }
});


//Education
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('edu-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';
        
        // ------------------------------------------------------------------
        // Part 2: Define WMS Raster Layers
        // ------------------------------------------------------------------
        const educationDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:density_eduGama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        // ------------------------------------------------------------------
        // Part 3: Define GeoJSON Layers
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "white",
                weight: 1,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };

        const geojsonOptionsEducation = {
            pointToLayer: function (feature, latlng) {
                return L.circleMarker(latlng, {
                    radius: 4,
                    fillColor: "#08a5ff",
                    color: "#05507d",
                    weight: 1.5,
                    opacity: 1,
                    fillOpacity: 0.8
                });
            },
            onEachFeature: function (feature, layer) {
                if (feature.properties) {
                    const facilityName = feature.properties.name || "N/A";
                    const facilityType = feature.properties.amenity || "N/A";
                    const tooltipHtml = `<b>Name:</b> ${facilityName}<br><b>Type:</b> ${facilityType}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'Education-facility-tooltip'
                    });
                }
            }
        };

        // ------------------------------------------------------------------
        // Part 4: Add Layers and Legend to the Map
        // ------------------------------------------------------------------
        
        // Add WMS layer to map and control
        educationDensityLayer.addTo(map);
        layerControl.addOverlay(educationDensityLayer, "Education Density");

        // Add GeoJSON layers to map and control
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        loadGeoJSON("GAMA Education", "data/schools_gama.geojson", geojsonOptionsEducation)
            .then(educationGeoJSONLayer => {
                if (educationGeoJSONLayer) {
                    // educationGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(educationGeoJSONLayer, "Education Facilities");
                }
            });

        // Create and add the legend for the Health Density layer
        const educationLegend = L.control.legend({
            position: 'bottomleft',
            title: 'Education Density',
            wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
            layerName: 'webApp:density_eduGama'
        });
        
        // Show the legend only when the layer is active
        educationLegend.addTo(map);

        map.on('overlayadd', function(eventLayer) {
            if (eventLayer.name === 'Education Facilities (Density)') {
                educationLegend.addTo(map);
            }
        });

        map.on('overlayremove', function(eventLayer) {
            if (eventLayer.name === 'Education Facilities (Density)') {
                healthLegend.remove();
            }
        });
    }
});


//Transportion
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('trans-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';
        
        // ------------------------------------------------------------------
        // Part 2: Define WMS Raster Layers
        // ------------------------------------------------------------------
        const transportDensityLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:trans_density_new',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        // ------------------------------------------------------------------
        // Part 3: Define GeoJSON Layers
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 1,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };

        const geojsonOptionstransport = {
            pointToLayer: function (feature, latlng) {
                return L.circleMarker(latlng, {
                    radius: 4,
                    fillColor: "#08a5ff",
                    color: "#05507d",
                    weight: 1.5,
                    opacity: 1,
                    fillOpacity: 0.8
                });
            },
            onEachFeature: function (feature, layer) {
                if (feature.properties) {
                    const facilityName = feature.properties.name || "N/A";
                    const facilityType = feature.properties.highway || "N/A";
                    const tooltipHtml = `<b>Name:</b> ${facilityName}<br><b>Type:</b> ${facilityType}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'Transport-facility-tooltip'
                    });
                }
            }
        };

        // ------------------------------------------------------------------
        // Part 4: Add Layers and Legend to the Map
        // ------------------------------------------------------------------
        
        // Add WMS layer to map and control
        transportDensityLayer.addTo(map);
        layerControl.addOverlay(transportDensityLayer, "Transportation Density");

        // Add GeoJSON layers to map and control
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    // gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        loadGeoJSON("GAMA Transportation", "data/trans_gama.geojson", geojsonOptionstransport)
            .then(transportGeoJSONLayer => {
                if (transportGeoJSONLayer) {
                    // transportGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(transportGeoJSONLayer, "Transportation Facilities");
                }
            });

        // Create and add the legend for the Health Density layer
        const transportLegend = L.control.legend({
            position: 'bottomleft',
            title: 'Transportation Density',
            wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
            layerName: 'webApp:trans_density_new'
        });
        
        // Show the legend only when the layer is active
        transportLegend.addTo(map);

        map.on('overlayadd', function(eventLayer) {
            if (eventLayer.name === 'Transport Facilities (Density)') {
                transportLegend.addTo(map);
            }
        });

        map.on('overlayremove', function(eventLayer) {
            if (eventLayer.name === 'Transport Facilities (Density)') {
                transportLegend.remove();
            }
        });
    }
});

//Green spaces
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('green-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';
        let activeLegend = null;
        
        // ------------------------------------------------------------------
        // Part 1: Define WMS Raster Layers
        // ------------------------------------------------------------------
        const ndvi_1Layer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:ndvi_gama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        const ndvi_2Layer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:ndvi_gama_1',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        const greenSpacesLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:green_spaces_gama_ndvi',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });
        
        // ------------------------------------------------------------------
        // Part 2: Define GeoJSON Layer (GAMA Map)
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };

        // ------------------------------------------------------------------
        // Part 3: Define all Legends in an Object
        // ------------------------------------------------------------------
        const legends = {
            'Green Spaces': L.control.legend({
                position: 'bottomleft',
                title: 'Green Spaces Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:green_spaces_gama_ndvi'
            }),
            'NDVI 1': L.control.legend({
                position: 'bottomleft',
                title: 'NDVI 1 Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:ndvi_gama'
            }),
            'NDVI 2': L.control.legend({
                position: 'bottomleft',
                title: 'NDVI 2 Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:ndvi_gama_1'
            })
        };
        
        // ------------------------------------------------------------------
        // Part 4: Add Layers and Listeners to the Map
        // ------------------------------------------------------------------
        
        // Add WMS layers to map and control
        layerControl.addOverlay(greenSpacesLayer, "Green Spaces");
        layerControl.addOverlay(ndvi_1Layer, "NDVI 1");
        layerControl.addOverlay(ndvi_2Layer, "NDVI 2");

        // Add GeoJSON layer to map and control
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        // Set the initial layer and legend to show
        greenSpacesLayer.addTo(map);
        activeLegend = legends['Green Spaces'];
        activeLegend.addTo(map);

        // Listen for layer additions and manage exclusive legend display
        map.on('overlayadd', function(eventLayer) {
            // Remove the current legend if one is active
            if (activeLegend) {
                activeLegend.remove();
            }
            // If the added layer has a legend, show it
            if (legends[eventLayer.name]) {
                activeLegend = legends[eventLayer.name];
                activeLegend.addTo(map);
            } else {
                activeLegend = null; // Clear active legend if no legend exists for the layer
            }
        });

        // Listen for layer removals and clear the active legend if it's the one being removed
        map.on('overlayremove', function(eventLayer) {
            if (activeLegend && eventLayer.name === activeLegend.options.title.replace(' Legend', '')) {
                activeLegend.remove();
                activeLegend = null;
            }
        });
    }
});

//flood
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('flood-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';
        let activeLegend = null;
        
        // ------------------------------------------------------------------
        // Part 1: Define WMS Raster Layers
        // ------------------------------------------------------------------
        const lulcLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:lulc_gama_3',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });
        
        const slopeLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:slope_gama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        const demLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:DEM_GAMA',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        const ndviLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:ndvi_gama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        const floodLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:flood_gama',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });
        
        // ------------------------------------------------------------------
        // Part 2: Define GeoJSON Layer (for interactivity)
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };
        
        // ------------------------------------------------------------------
        // Part 3: Define Legends and map them by Layer Name
        // ------------------------------------------------------------------
        const legends = {
            'LULC': L.control.legend({
                position: 'bottomleft',
                title: 'LULC Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:lulc_gama_3'
            }),
            'Slope': L.control.legend({
                position: 'bottomleft',
                title: 'Slope Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:slope_gama'
            }),
            'DEM': L.control.legend({
                position: 'bottomleft',
                title: 'DEM Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:DEM_GAMA'
            }),
            'NDVI': L.control.legend({
                position: 'bottomleft',
                title: 'NDVI Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:ndvi_gama'
            }),
            'Flood': L.control.legend({
                position: 'bottomleft',
                title: 'Flood Legend',
                wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
                layerName: 'webApp:flood_gama'
            })
        };
        
        // ------------------------------------------------------------------
        // Part 4: Add Layers and Listeners to the Map
        // ------------------------------------------------------------------
        // Add WMS layers to the layer control
        layerControl.addOverlay(lulcLayer, "LULC");
        layerControl.addOverlay(slopeLayer, "Slope");
        layerControl.addOverlay(demLayer, "DEM");
        layerControl.addOverlay(ndviLayer, "NDVI");
        layerControl.addOverlay(floodLayer, "Flood");

        // Add GeoJSON layer to map and control
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(gamaGeoJSONLayer => {
                if (gamaGeoJSONLayer) {
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map (Interactive)");
                }
            });

        // Show Flood layer and its legend by default
        floodLayer.addTo(map);
        activeLegend = legends['Flood'];
        activeLegend.addTo(map);

        // Manage exclusive legend display
        map.on('overlayadd', function(eventLayer) {
            if (activeLegend) {
                activeLegend.remove();
            }
            if (legends[eventLayer.name]) {
                activeLegend = legends[eventLayer.name];
                activeLegend.addTo(map);
            } else {
                activeLegend = null;
            }
        });

        map.on('overlayremove', function(eventLayer) {
            if (activeLegend && eventLayer.name === activeLegend.options.title.replace(' Legend', '')) {
                activeLegend.remove();
                activeLegend = null;
            }
        });
    }
});

//Spatial Liveability Index
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('live-map');

    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';

        // ------------------------------------------------------------------
        // Part 1: Define WMS Raster Layer
        // ------------------------------------------------------------------
        const spatialIndexLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:final_SI_Index',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });

        // ------------------------------------------------------------------
        // Part 2: Define the Legend
        // ------------------------------------------------------------------
        const spatialIndexLegend = L.control.legend({
            position: 'bottomleft',
            title: 'Spatial Liveability Legend',
            wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
            layerName: 'webApp:final_SI_Index'
        });

        // ------------------------------------------------------------------
        // Part 3: Define GeoJSON Layer (GAMA Map)
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };
        
        // ------------------------------------------------------------------
        // Part 4: Add Layers and Event Listeners
        // ------------------------------------------------------------------
        // Add layers to layer control
        layerControl.addOverlay(spatialIndexLayer, "Spatial Liveability Index");
        let gamaGeoJSONLayer;
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(layer => {
                if (layer) {
                    gamaGeoJSONLayer = layer;
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        // Add the liveability layer and legend to the map by default
        spatialIndexLayer.addTo(map);
        spatialIndexLegend.addTo(map);

        // Listen for layer additions and removals to manage the legend
        map.on('overlayadd', function(eventLayer) {
            if (eventLayer.name === 'Spatial Liveability Index') {
                spatialIndexLegend.addTo(map);
            }
        });

        map.on('overlayremove', function(eventLayer) {
            if (eventLayer.name === 'Spatial Liveability Index') {
                spatialIndexLegend.remove();
            }
        });
    }
});

//Population Density
document.addEventListener('DOMContentLoaded', () => {
    const { map, layerControl } = initMap('popDens-map');
    
    if (map && layerControl) {

        const GEOSERVER_URL = 'http://localhost:8080';

        // ------------------------------------------------------------------
        // Part 1: Define WMS Raster Layer
        // ------------------------------------------------------------------
        const popdenseLayer = L.tileLayer.wms(`${GEOSERVER_URL}/geoserver/webApp/wms`, {
            layers: 'webApp:pop_density_2',
            format: 'image/png',
            transparent: true,
            version: '1.1.0'
        });
        
        // ------------------------------------------------------------------
        // Part 2: Define GeoJSON Layer (GAMA Map)
        // ------------------------------------------------------------------
        const geojsonOptionsGama = {
            style: {
                color: "black",
                weight: 2,
                fillOpacity: 0
            },
            onEachFeature: (feature, layer) => {
                if (feature.properties) {
                    const districtName = feature.properties.ADM2_EN || "N/A";
                    const tooltipHtml = `District: ${districtName}`;
                    layer.bindTooltip(tooltipHtml, {
                        permanent: false,
                        direction: "top",
                        className: 'district-tooltip-large'
                    });
                }
            }
        };
        
        // ------------------------------------------------------------------
        // Part 3: Define the Legend
        // ------------------------------------------------------------------
        const popdenseLegend = L.control.legend({
            position: 'bottomleft',
            title: 'Population Density Legend',
            wmsUrl: `${GEOSERVER_URL}/geoserver/webApp/wms`,
            layerName: 'webApp:pop_density_2'
        });
        
        // ------------------------------------------------------------------
        // Part 4: Add Layers and Listeners to the Map
        // ------------------------------------------------------------------
        
        // Add WMS layer to map and control
        layerControl.addOverlay(popdenseLayer, "Population Density");

        // Add GeoJSON layer to map and control
        let gamaGeoJSONLayer;
        loadGeoJSON("GAMA Map", "data/gama_gmap.geojson", geojsonOptionsGama)
            .then(layer => {
                if (layer) {
                    gamaGeoJSONLayer = layer;
                    gamaGeoJSONLayer.addTo(map);
                    layerControl.addOverlay(gamaGeoJSONLayer, "GAMA Map");
                }
            });

        // Set the initial layer and legend to show
        popdenseLayer.addTo(map);
        popdenseLegend.addTo(map);

        // Listen for layer additions and manage the legend
        map.on('overlayadd', function(eventLayer) {
            if (eventLayer.name === 'Population Density') {
                popdenseLegend.addTo(map);
            }
        });

        // Listen for layer removals and manage the legend
        map.on('overlayremove', function(eventLayer) {
            if (eventLayer.name === 'Population Density') {
                popdenseLegend.remove();
            }
        });
    }
});

