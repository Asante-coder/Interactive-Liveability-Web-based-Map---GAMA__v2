/**
 * spatial-insight.js
 * Listens for polygon draws and map clicks, performs spatial intersection
 * against GAMA district boundaries (Turf.js), and renders results into a
 * collapsible side-tab panel: district tags, summary sentence, analyst notes.
 */

let _panel       = null;
let _body        = null;
let _expanded    = false;
let _drawnLayer  = null;
let _map         = null;

/**
 * @param {L.Map} map
 * @param {GeoJSON.FeatureCollection} gamaFC  raw parsed GAMA district GeoJSON
 * @param {object} config
 * @param {string} config.panelId
 * @param {string} config.pageTitle
 * @param {GeoJSON.FeatureCollection|null} [config.facilityData]
 * @param {string} [config.facilityLabel]
 */
export function initSpatialInsight(map, gamaFC, config) {
    _panel = document.getElementById(config.panelId);
    if (!_panel) return;
    _map = map;

    _buildShell();
    _showPlaceholder();

    map.on('pm:create', (e) => {
        _clearDrawn();           // remove previous shape before storing new one
        _drawnLayer = e.layer;   // track so next draw or click can remove it

        let feature;

        if (e.shape === 'Circle') {
            const c = e.layer.getLatLng();
            const radiusKm = e.layer.getRadius() / 1000;
            feature = turf.circle([c.lng, c.lat], radiusKm, { units: 'kilometers' });
        } else {
            feature = e.layer.toGeoJSON();
        }

        if (e.shape === 'Marker') {
            _runPoint(feature, gamaFC, config, 'Marker');
        } else {
            _runPolygon(feature, gamaFC, config);
        }
    });

    // If user removes a layer via Geoman's delete tool, sync state and reset panel
    map.on('pm:remove', (e) => {
        if (e.layer === _drawnLayer) {
            _drawnLayer = null;
            _showPlaceholder();
            _collapse();
        }
    });

    map.on('click', (e) => {
        if (map.pm.globalDrawModeEnabled()) return;
        _clearDrawn();           // switching to click-point clears any drawn polygon
        const pt = turf.point([e.latlng.lng, e.latlng.lat]);
        _runPoint(pt, gamaFC, config, 'Point');
    });
}

// ---------------------------------------------------------------------------
// Shell / toggle
// ---------------------------------------------------------------------------
function _buildShell() {
    _panel.innerHTML = `
        <div class="ip-body" id="ip-body"></div>
        <button class="ip-tab" id="ip-toggle" aria-label="Toggle insight panel">
            <span class="ip-tab-icon">📍</span>
            <span class="ip-tab-label">Insight</span>
            <span class="ip-chevron">‹</span>
        </button>`;
    _body = document.getElementById('ip-body');

    document.getElementById('ip-toggle').addEventListener('click', () => {
        _expanded = !_expanded;
        _panel.classList.toggle('ip-expanded', _expanded);
    });
}

function _showPlaceholder() {
    if (!_body) return;
    _body.innerHTML = `
        <div class="ip-placeholder">
            <div class="ip-icon">🗺️</div>
            <p class="ip-hint">Click the map or draw a shape to see spatial insights.</p>
        </div>`;
}

function _expand() {
    _expanded = true;
    if (_panel) _panel.classList.add('ip-expanded');
}

function _collapse() {
    _expanded = false;
    if (_panel) _panel.classList.remove('ip-expanded');
}

function _clearDrawn() {
    if (_drawnLayer && _map) {
        _map.removeLayer(_drawnLayer);
        _drawnLayer = null;
    }
}

// ---------------------------------------------------------------------------
// Polygon analysis
// ---------------------------------------------------------------------------
function _runPolygon(drawnFeature, gamaFC, config) {
    const intersecting = [];
    gamaFC.features.forEach(d => {
        try { if (turf.booleanIntersects(drawnFeature, d)) intersecting.push(d); } catch {}
    });
    const areaKm2 = parseFloat((turf.area(drawnFeature) / 1e6).toFixed(2));
    const counts  = _countFacilities(intersecting, config.facilityData);
    _render({ selectionType: 'Polygon', districts: intersecting, areaKm2, counts, config });
}

// ---------------------------------------------------------------------------
// Point analysis
// ---------------------------------------------------------------------------
function _runPoint(pointFeature, gamaFC, config, label) {
    const containing = [];
    gamaFC.features.forEach(d => {
        try { if (turf.booleanPointInPolygon(pointFeature, d)) containing.push(d); } catch {}
    });
    const counts = _countFacilities(containing, config.facilityData);
    const [lng, lat] = pointFeature.geometry.coordinates;
    _render({ selectionType: label, districts: containing, areaKm2: null, counts, config, coords: [lat, lng] });
}

// ---------------------------------------------------------------------------
// Count facilities (points) inside each district
// ---------------------------------------------------------------------------
function _countFacilities(districts, facilityData) {
    if (!facilityData || !facilityData.features) return null;
    return districts.map(district => {
        const count = facilityData.features.filter(f => {
            try { return f.geometry?.type === 'Point' && turf.booleanPointInPolygon(f, district); }
            catch { return false; }
        }).length;
        return { name: district.properties.ADM2_EN || 'Unknown', count };
    });
}

// ---------------------------------------------------------------------------
// Per-district breakdown rows — horizontal bars (polygon + facility data)
// ---------------------------------------------------------------------------
function _breakdownRows(counts) {
    const maxCount = Math.max(...counts.map(d => d.count), 1);
    return counts.map(d => {
        const pct = Math.round((d.count / maxCount) * 100);
        return `
            <div class="ip-breakdown-row">
                <span class="ip-breakdown-name" title="${d.name}">${d.name}</span>
                <div class="ip-breakdown-track">
                    <div class="ip-breakdown-fill" style="width:${pct}%"></div>
                </div>
                <span class="ip-breakdown-count">${d.count}</span>
            </div>`;
    }).join('');
}

// ---------------------------------------------------------------------------
// Render panel content
// ---------------------------------------------------------------------------
function _render({ selectionType, districts, areaKm2, counts, config, coords = null }) {
    if (!_body) return;

    const names        = districts.map(d => d.properties.ADM2_EN || 'Unknown');
    const hasDistricts = names.length > 0;
    const isPoint      = selectionType === 'Point' || selectionType === 'Marker';
    const badgeClass   = isPoint ? 'ip-badge--point' : 'ip-badge--poly';

    if (!hasDistricts) {
        _body.innerHTML = `
            <div class="ip-header">
                <span class="ip-title">Spatial Insight</span>
                <span class="ip-badge ${badgeClass}">${selectionType}</span>
            </div>
            <div class="ip-section">
                <p class="ip-empty">Location falls outside the GAMA study boundary. Try selecting an area within Greater Accra.</p>
            </div>`;
        _expand();
        return;
    }

    const summaryHtml = _summaryText(selectionType, names, areaKm2, counts, config.pageTitle);
    const notes       = _analystNotes(config.pageTitle, names, counts, areaKm2);

    _body.innerHTML = `
        <div class="ip-header">
            <span class="ip-title">Spatial Insight</span>
            <span class="ip-badge ${badgeClass}">${selectionType}</span>
        </div>

        <div class="ip-section">
            <div class="ip-label">District(s)${!isPoint && names.length > 1 ? ` (${names.length})` : ''}</div>
            ${names.map(n => `<span class="ip-tag">${n}</span>`).join('')}
        </div>

        ${isPoint && coords ? `
        <div class="ip-section">
            <div class="ip-label">Coordinates</div>
            <p class="ip-insight-text ip-coords">${coords[0].toFixed(6)}°, ${coords[1].toFixed(6)}°</p>
        </div>` : ''}

        ${areaKm2 !== null ? `
        <div class="ip-section">
            <div class="ip-label">Selection area</div>
            <div class="ip-stat">${areaKm2} <span class="ip-stat-unit">km²</span></div>
        </div>` : ''}

        ${!isPoint && counts && counts.length > 0 ? `
        <div class="ip-section">
            <div class="ip-label">${config.facilityLabel || 'Facilities'} by district</div>
            <div class="ip-breakdown">
                ${_breakdownRows(counts)}
            </div>
        </div>` : ''}

        <div class="ip-section">
            <div class="ip-label">Summary</div>
            <p class="ip-insight-text">${summaryHtml}</p>
        </div>

        <div class="ip-section">
            <div class="ip-label">Analyst Notes</div>
            <ul class="ip-notes">
                ${notes.map(n => `<li>${n}</li>`).join('')}
            </ul>
        </div>

        <div class="ip-clear-wrap">
            <button class="ip-clear-btn" id="ip-clear-btn">Clear selection</button>
        </div>
    `;

    document.getElementById('ip-clear-btn').addEventListener('click', () => {
        _clearDrawn();
        _showPlaceholder();
        _collapse();
    });

    _expand();
}

// ---------------------------------------------------------------------------
// One-sentence summary
// ---------------------------------------------------------------------------
function _summaryText(selectionType, names, areaKm2, counts, pageTitle) {
    const fmt = names.length === 1
        ? `<strong>${names[0]}</strong>`
        : names.slice(0, -1).map(n => `<strong>${n}</strong>`).join(', ')
          + ` and <strong>${names[names.length - 1]}</strong>`;

    const areaNote = areaKm2 !== null ? `, covering <strong>${areaKm2} km²</strong>` : '';

    let facilityNote = '';
    if (counts) {
        const total = counts.reduce((s, d) => s + d.count, 0);
        facilityNote = ` — <strong>${total}</strong> ${pageTitle.toLowerCase()} feature${total !== 1 ? 's' : ''} recorded.`;
    }

    const verb = selectionType === 'Polygon' ? 'Selection intersects' : 'Point falls within';
    return `${verb} ${fmt}${areaNote}.${facilityNote}`;
}

// ---------------------------------------------------------------------------
// Analyst notes — GAMA-specific bullets per indicator
// ---------------------------------------------------------------------------
function _analystNotes(pageTitle, names, counts, areaKm2) {
    const title     = pageTitle.toLowerCase();
    const normNames = names.map(n => n.toLowerCase());
    const notes     = [];

    const total = counts ? counts.reduce((s, d) => s + d.count, 0) : null;

    if (title.includes('health')) {
        if (total !== null)
            notes.push(`<strong>${total}</strong> health facilit${total !== 1 ? 'ies' : 'y'} recorded in the selected area.`);
        if (normNames.some(n => n.includes('accra metro')))
            notes.push('Accra Metropolis holds the highest tertiary hospital concentration in GAMA but also bears the greatest patient load.');
        if (normNames.some(n => n.includes('ashaiman') || n.includes('kpone')))
            notes.push('Ashaiman and Kpone Katamanso are critically underserved relative to population — health facility gaps are a key planning priority.');
        notes.push('Kernel density reflects proximity, not capacity. High counts do not guarantee adequate service levels.');
    }

    if (title.includes('education')) {
        if (total !== null)
            notes.push(`<strong>${total}</strong> school${total !== 1 ? 's' : ''} recorded in the selected area.`);
        if (normNames.some(n => n.includes('accra metro') || n.includes('la dade') || n.includes('korle')))
            notes.push('Central districts have high school density, but many are private institutions with limited access for low-income households.');
        if (normNames.some(n => n.includes('kpone') || n.includes('ga north') || n.includes('weija')))
            notes.push('Peri-urban districts face school-to-student ratio pressure driven by rapid in-migration.');
        notes.push('School proximity alone does not capture quality indicators such as teacher–pupil ratios or infrastructure condition.');
    }

    if (title.includes('transport')) {
        if (normNames.some(n => n.includes('accra') || n.includes('tema')))
            notes.push('The Accra–Tema corridor is the most road-dense route in GAMA; however, peak-hour congestion reduces effective accessibility significantly.');
        if (normNames.some(n => n.includes('kpone') || n.includes('ga north') || n.includes('weija') || n.includes('ga east')))
            notes.push('Peri-urban districts have lower road density and rely heavily on informal transport (trotro / commercial motorcycles).');
        notes.push('Road density does not reflect road quality or service frequency — paved length and transit routes are additional key metrics.');
        if (areaKm2 !== null && areaKm2 > 200)
            notes.push(`Large selection (${areaKm2} km²) spans multiple transport zones — intra-area variation may be significant.`);
    }

    if (title.includes('green')) {
        if (normNames.some(n => n.includes('accra metro') || n.includes('ayawaso') || n.includes('ablekuma') || n.includes('okaikwei')))
            notes.push('High-density central districts have the lowest green space per capita in GAMA — largely below the WHO-recommended 9 m²/person.');
        if (normNames.some(n => n.includes('ga east') || n.includes('ga west') || n.includes('ga south') || n.includes('weija')))
            notes.push('Ga districts and Weija Gbawe retain some peri-urban green areas, but rapid development is reducing vegetated land cover.');
        notes.push('NDVI-derived values capture all vegetated surfaces (gardens, roadsides) — not only publicly accessible parks.');
    }

    if (title.includes('flood')) {
        if (normNames.some(n => n.includes('accra metro') || n.includes('la dade') || n.includes('korle klottey')))
            notes.push('Areas near the Odaw River and Korle Lagoon (Accra Metropolis, La Dade-Kotopon, Korle Klottey) experience recurring seasonal flooding (June–September).');
        if (normNames.some(n => n.includes('ablekuma')))
            notes.push('Ablekuma districts are partly within the Densu River floodplain — growing impervious surfaces have increased surface runoff.');
        if (normNames.some(n => n.includes('tema') || n.includes('ashaiman')))
            notes.push('Tema and Ashaiman have localised flooding from inadequate stormwater drainage in densely built-up areas.');
        notes.push('Flood susceptibility is modelled. Ground-truth verification is recommended before resettlement or infrastructure decisions.');
    }

    if (title.includes('population')) {
        if (normNames.some(n => n.includes('accra metro') || n.includes('la dade') || n.includes('ayawaso') || n.includes('korle')))
            notes.push('The inner-city districts of Accra Metropolis, La Dade-Kotopon, and Ayawaso exceed 10,000 people/km² in some sub-districts.');
        if (normNames.some(n => n.includes('ashaiman')))
            notes.push('Ashaiman is one of the fastest-growing districts by informal population growth in the metropolitan area.');
        if (normNames.some(n => n.includes('kpone') || n.includes('weija') || n.includes('ga north')))
            notes.push('Peri-urban districts are experiencing rapid growth driven by housing affordability and outward urban expansion.');
        notes.push('High density without corresponding service expansion widens infrastructure deficits and deepens urban inequality.');
    }

    if (title.includes('liveability') || title.includes('index')) {
        if (normNames.some(n => n.includes('accra metro') || n.includes('adenta') || n.includes('nkwantanang')))
            notes.push('Higher-scoring districts typically correlate with greater service access, lower flood risk, and more green space — and with higher property values.');
        if (normNames.some(n => n.includes('ashaiman') || n.includes('kpone') || n.includes('weija') || n.includes('ga north')))
            notes.push('Lower-scoring districts show compounding deficits — improving a single indicator (e.g. transport) can unlock disproportionate liveability gains.');
        notes.push('Index weights: Health 30 %, Education 25 %, Transport 20 %, Green Spaces 15 %, Flood Susceptibility 10 %. Adjusting weights changes district rankings.');
        notes.push('Composite scores can mask intra-district variation. Sub-district data is recommended for targeted interventions.');
    }

    if (notes.length === 0)
        notes.push('Select an area within GAMA to see indicator-specific analyst notes.');

    return notes;
}
