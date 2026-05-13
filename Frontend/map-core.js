
export function initMap(mapId) {
    // Check if the map container element exists
    const mapContainer = document.getElementById(mapId);
    if (!mapContainer) {
        console.error(`Map container with ID "${mapId}" not found.`);
        return null;
    }

    //Intialise map
    var map = L.map(mapId).setView([5.675362, -0.210071], 10);

    // ********
// Linear measurement

// *********
L.control.ruler().addTo(map);



// ********
// Draw interactions

// *********
map.pm.addControls({
        position: 'bottomright',
        editControls: false
    });

var drawnItems = new L.FeatureGroup().addTo(map);
    map.on("pm:create", function (e) {
        var type = e.shape,
            layer = e.layer;

        if (type === 'Marker') {
            layer.bindPopup('A popup!');
        }

        drawnItems.addLayer(layer);
    });

map.on('pm:remove', function(e) {
        console.log('Layer removed:', e.layer);
    });

    map.on('pm:globaleditmodetoggled', function(e) {
        console.log('Edit mode toggled:', e.enabled);
    });






//Basemap OSM and Study Area
var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map)

var osmHOT = L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors, Tiles style by Humanitarian OpenStreetMap Team hosted by OpenStreetMap France'});


var ug = L.marker([5.650999, -0.183458]).bindPopup('<b>Department of Geography & Resource Development</b><br>University of Ghana..'),
    accra    = L.marker([5.551150, -0.204982]).bindPopup('Accra Cental.'),
    tema    = L.marker([5.645210, -0.001596]).bindPopup('<b>Tema</b><br>Community 1.'),
    weija    = L.marker([5.564385, -0.332169]).bindPopup('Weija.'),
    oyibi    = L.marker([5.813361, -0.119713]).bindPopup('Oyibi.')

var places = L.layerGroup([ug, accra, tema, weija, oyibi]);

new L.Control.Geocoder().addTo(map);

L.control.scale({
    metric: true, // Display metric units (e.g., meters, kilometers)
    imperial: true, // Display imperial units (e.g., feet, miles)
    maxWidth: 200, // Maximum width of the scale bar in pixels
    position: 'bottomleft' // Position on the map (e.g., 'bottomleft', 'bottomright')
}).addTo(map)

//  L.control.layers(overlayMaps).addTo(map);

var baseMaps = {
    "OpenStreetMap": osm,
    "OpenStreetMap.HOT": osmHOT
};

var overlayMaps = {
    "Places": places
};

var layerControl = L.control.layers(baseMaps, overlayMaps).addTo(map);

// Return both the map and the layer control
return { map, layerControl };


}

