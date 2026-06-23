// ============================================
// map.js — Risk Map Dashboard
// ============================================
import { db, collection, getDocs,
         query, where } from "./firebase.js";

const LOCATIONS = {
  Matero:  { lat: -15.3833, lng: 28.3167 },
  Chipata: { lat: -15.4167, lng: 28.3500 },
  Chaisa:  { lat: -15.4500, lng: 28.3333 }
};

const BOUNDARIES = {
  Matero: [
    [-15.3650, 28.2900], [-15.3650, 28.3400],
    [-15.4000, 28.3400], [-15.4000, 28.2900]
  ],
  Chipata: [
    [-15.4000, 28.3300], [-15.4000, 28.3700],
    [-15.4300, 28.3700], [-15.4300, 28.3300]
  ],
  Chaisa: [
    [-15.4300, 28.3100], [-15.4300, 28.3500],
    [-15.4700, 28.3500], [-15.4700, 28.3100]
  ]
};

const locationPolygons = {};

// ============================================
// TRIGGER PREDICTION
// ============================================
async function triggerPrediction(location) {
  const scoreEl = document.getElementById(`score-${location}`);
  const levelEl = document.getElementById(`level-${location}`);
  const cardEl  = document.getElementById(`card-${location}`);

  if (scoreEl) scoreEl.textContent = "...";
  if (levelEl) levelEl.textContent = "Loading";

  try {
    // where() — no orderBy
    const waterQuery = query(
      collection(db, "waterReadings"),
      where("location", "==", location)
    );
    const waterSnap = await getDocs(waterQuery);

    if (waterSnap.empty) {
      if (scoreEl) scoreEl.textContent = "?";
      if (levelEl) levelEl.textContent = "No water data";
      return;
    }

    // Sort by timestamp descending in JavaScript
    const docs = waterSnap.docs.map(d => d.data());
    docs.sort((a, b) => {
      const ta = a.timestamp?.seconds || 0;
      const tb = b.timestamp?.seconds || 0;
      return tb - ta;
    });
    const water = docs[0];
    const month = new Date().getMonth() + 1;

    const response = await fetch("http://127.0.0.1:5000/predict", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location,
        chlorine:   water.chlorine,
        rain:       water.rainfall,
        pumping:    water.pumping,
        production: water.production,
        month
      })
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = await response.json();
    const score  = result.predicted_cases;
    console.log(`[Map] ${location}: ${score.toFixed(2)}`);

    let levelText, colour;
    if (score >= 7)      { levelText = "HIGH RISK";   colour = "#C0392B"; }
    else if (score >= 4) { levelText = "MEDIUM RISK"; colour = "#E67E22"; }
    else                 { levelText = "LOW RISK";    colour = "#27AE60"; }

    if (scoreEl) scoreEl.textContent = score.toFixed(1);
    if (levelEl) levelEl.textContent = levelText;
    if (cardEl)  cardEl.style.borderColor = colour;

    if (locationPolygons[location]) {
      locationPolygons[location].setStyle({
        color: colour, fillColor: colour,
        fillOpacity: 0.15, weight: 3
      });
      locationPolygons[location].setPopupContent(
        `<b>${location}</b><br>${levelText}: ${score.toFixed(1)}`
      );
    }

  } catch (error) {
    console.error(`[Map] Prediction failed for ${location}:`, error);
    if (scoreEl) scoreEl.textContent = "—";
    if (levelEl) levelEl.textContent = error.message.includes("fetch")
                   ? "Flask offline" : "Query error — check console";
  }
}

// ============================================
// MAP INIT
// ============================================
document.addEventListener("DOMContentLoaded", () => {

  const map = L.map('map', {
    center: [-15.4166, 28.3300], zoom: 13,
    minZoom: 12, maxZoom: 17, zoomControl: true,
    maxBounds: [[-15.60, 28.10], [-15.20, 28.55]],
    maxBoundsViscosity: 1.0
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors', maxZoom: 19
  }).addTo(map);

  setTimeout(() => map.invalidateSize(), 300);

  // Draws red dashed boundaries
  Object.entries(BOUNDARIES).forEach(([name, coords]) => {
    const polygon = L.polygon(coords, {
      color: '#C0392B', fillColor: '#C0392B',
      fillOpacity: 0.08, weight: 3, dashArray: '6, 4'
    }).addTo(map);

    polygon.bindTooltip(name, {
      permanent: true, direction: 'center', className: 'location-label'
    });
    polygon.bindPopup(`<b>${name}</b><br>Click to load risk`);
    polygon.on('click', () => triggerPrediction(name));
    locationPolygons[name] = polygon;
  });

  // Circle markers
  Object.entries(LOCATIONS).forEach(([name, coords]) => {
    L.circleMarker([coords.lat, coords.lng], {
      radius: 7, fillColor: '#0D6E6E',
      color: '#ECF0F1', weight: 2, fillOpacity: 1
    }).addTo(map)
      .bindPopup(`<b>${name}</b>`)
      .on('click', () => triggerPrediction(name));
  });

  // Auto-load all predictions on page open
  Object.keys(LOCATIONS).forEach(name => triggerPrediction(name));
});
