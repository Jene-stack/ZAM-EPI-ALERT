// ============================================
// water.js — Water Quality Dashboard
// ============================================
import { db, collection, addDoc, getDocs,
         query, orderBy, serverTimestamp,
         limit } from "./firebase.js";

// ---- GET ELEMENTS ----
const wLocation   = document.getElementById("w-location");
const wDate       = document.getElementById("w-date");
const wChlorine   = document.getElementById("w-chlorine");
const wPumping    = document.getElementById("w-pumping");
const wProduction = document.getElementById("w-production");
const wRainfall   = document.getElementById("w-rainfall");
const wSubmitBtn  = document.getElementById("w-submit-btn");
const wBanner     = document.getElementById("water-banner");
const tableBody   = document.getElementById("water-table-body");
const chartSelect = document.getElementById("chart-location");

// Chart.js instance
let waterChart = null;

// ============================================
// STEP 1: AUTO-FETCH LUSAKA RAINFALL
// ============================================
async function fetchRainfall() {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    "?latitude=-15.4166&longitude=28.2833" +
    "&daily=precipitation_sum&timezone=Africa%2FLusaka&forecast_days=1";

  try {
    const response = await fetch(url);
    const data = await response.json();
    const rainfall = data.daily.precipitation_sum[0] ?? 0;
    wRainfall.value = rainfall;
    document.getElementById("stat-rainfall").textContent = rainfall;
  } catch (error) {
    console.warn("Rainfall fetch failed:", error);
    wRainfall.placeholder = "Enter manually";
  }
}

fetchRainfall();

// ============================================
// STEP 2: VALIDATION
// ============================================
function validateWaterForm() {
  let valid = true;

  const checks = [
    { el: wLocation,   errId: "w-err-location",
      test: () => wLocation.value !== "" },
    { el: wDate,       errId: "w-err-date",
      test: () => wDate.value !== "" },
    { el: wChlorine,   errId: "w-err-chlorine",
      test: () => wChlorine.value !== "" &&
                  +wChlorine.value >= 0 && +wChlorine.value <= 5 },
    { el: wPumping,    errId: "w-err-pumping",
      test: () => wPumping.value !== "" &&
                  +wPumping.value >= 0 && +wPumping.value <= 24 },
    { el: wProduction, errId: "w-err-production",
      test: () => wProduction.value !== "" && +wProduction.value >= 0 },
    { el: wRainfall,   errId: "w-err-rainfall",
      test: () => wRainfall.value !== "" && +wRainfall.value >= 0 },
  ];

  checks.forEach(({ el, errId, test }) => {
    const errorEl = document.getElementById(errId);
    if (!test()) {
      el.classList.add("error");
      el.classList.remove("success");
      errorEl.classList.add("visible");
      valid = false;
    } else {
      el.classList.remove("error");
      el.classList.add("success");
      errorEl.classList.remove("visible");
    }
  });

  return valid;
}

// ============================================
// STEP 3: SAVE READING TO FIREBASE
// ============================================
wSubmitBtn.addEventListener("click", async () => {
  wBanner.className = "submit-banner";

  if (!validateWaterForm()) {
    wBanner.textContent = "Please fix the errors above.";
    wBanner.className = "submit-banner error";
    return;
  }

  try {
    wSubmitBtn.disabled = true;
    wSubmitBtn.textContent = "Saving...";

    const reading = {
      location:   wLocation.value,
      date:       wDate.value,
      chlorine:   parseFloat(wChlorine.value),
      pumping:    parseFloat(wPumping.value),
      production: parseFloat(wProduction.value),
      rainfall:   parseFloat(wRainfall.value),
      timestamp:  serverTimestamp()
    };

    await addDoc(collection(db, "waterReadings"), reading);

    wBanner.textContent = "✓ Reading saved successfully!";
    wBanner.className = "submit-banner success";

    loadWaterData();
    updateWaterRiskBadge();

    // Reset fields
    wLocation.value = "";
    wChlorine.value = "";
    wPumping.value = "";
    wProduction.value = "";
    document.querySelectorAll(
      "#w-location, #w-date, #w-chlorine, #w-pumping, #w-production, #w-rainfall"
    ).forEach(el => el.classList.remove("success", "error"));

  } catch (error) {
    console.error("Save failed:", error);
    wBanner.textContent = "Failed to save. Check console for details.";
    wBanner.className = "submit-banner error";
  } finally {
    wSubmitBtn.disabled = false;
    wSubmitBtn.textContent = "Save Reading →";
  }
});

// ============================================
// STEP 4: LOAD DATA FROM FIREBASE
// ============================================
async function loadWaterData() {
  try {
    const q = query(
      collection(db, "waterReadings"),
      orderBy("timestamp", "desc")
    );
    const snapshot = await getDocs(q);

    const entries = [];
    snapshot.forEach(doc => {
      entries.push({ id: doc.id, ...doc.data() });
    });

    // Update stat cards with most recent entry
    if (entries.length > 0) {
      const latest = entries[0];
      document.getElementById("stat-chlorine").textContent =
        latest.chlorine ?? "—";
      document.getElementById("stat-production").textContent =
        latest.production ?? "—";
      document.getElementById("stat-pumping").textContent =
        latest.pumping ?? "—";
    }

    renderTable(entries.slice(0, 10));
    renderChart(entries, chartSelect.value);

  } catch (error) {
    console.error("Failed to load water data:", error);
    tableBody.innerHTML = `
      <tr><td colspan="6">
        <div style="text-align:center; padding:2rem;
                    color:var(--color-text-muted);">
          <div style="font-size:2rem;">📋</div>
          <div style="font-weight:600;">Failed to load data</div>
        </div>
      </td></tr>`;
  }
}

// ============================================
// STEP 5: RENDER TABLE
// ============================================
function renderTable(entries) {
  if (entries.length === 0) {
    tableBody.innerHTML = `
      <tr><td colspan="6">
        <div style="text-align:center; padding:3rem;
                    color:var(--color-text-muted);">
          <div style="font-size:2rem; margin-bottom:0.5rem;">📋</div>
          <div style="font-weight:600;">No entries yet</div>
          <div style="font-size:0.85rem; margin-top:0.25rem;">
            Saved entries will appear here
          </div>
        </div>
      </td></tr>`;
    return;
  }

  tableBody.innerHTML = entries.map(entry => {
    // Use the manually entered date field if available
    const displayDate = entry.date || 
      (entry.timestamp?.toDate
        ? entry.timestamp.toDate().toLocaleDateString("en-ZM")
        : "—");

    return `
      <tr>
        <td>${displayDate}</td>
        <td>${entry.location}</td>
        <td>${entry.chlorine} mg/L</td>
        <td>${entry.pumping} hrs</td>
        <td>${entry.production?.toLocaleString()} m³</td>
        <td>${entry.rainfall} mm</td>
      </tr>`;
  }).join("");
}

// ============================================
// STEP 6: RENDER CHART
// ============================================
function renderChart(allEntries, location) {
  const filtered = allEntries
    .filter(e => e.location === location)
    .reverse()
    .slice(-12);

  // FIXED: safe label generation with fallback
  const labels = filtered.map(e => {
    if (e.date) {
      const dateObj = new Date(e.date);
      // Check if date is valid before formatting
      if (!isNaN(dateObj.getTime())) {
        return dateObj.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short"
        });
      }
    }
    // Fallback for old entries that only have month
    const months = ["","Jan","Feb","Mar","Apr","May","Jun",
                    "Jul","Aug","Sep","Oct","Nov","Dec"];
    return months[e.month] || "?";
  });

  const chlorineData = filtered.map(e => e.chlorine);
  const rainfallData = filtered.map(e => e.rainfall);

  if (waterChart) waterChart.destroy();

  const ctx = document.getElementById("water-chart").getContext("2d");

  waterChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Chlorine (mg/L)",
          data: chlorineData,
          borderColor: "#E67E22",
          backgroundColor: "rgba(43, 206, 247, 0.1)",
          tension: 0.3,
          yAxisID: "y"
        },
        {
          label: "Rainfall (mm)",
          data: rainfallData,
          borderColor: "#22e6e6",
          backgroundColor: "rgba(230,126,34,0.1)",
          tension: 0.3,
          yAxisID: "y1"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#ECF0F1", font: { family: "Inter" } }
        }
      },
      scales: {
        x: {
          ticks: { color: "#95A5A6" },
          grid:  { color: "rgba(255,255,255,0.05)" }
        },
        y: {
          type: "linear",
          position: "left",
          ticks: { color: "#0D6E6E" },
          grid:  { color: "rgba(255,255,255,0.05)" },
          title: { display: true, text: "Chlorine", color: "#0D6E6E" }
        },
        y1: {
          type: "linear",
          position: "right",
          ticks: { color: "#E67E22" },
          grid:  { drawOnChartArea: false },
          title: { display: true, text: "Rainfall", color: "#E67E22" }
        }
      }
    }
  });
}

// Rebuild chart when location selector changes
chartSelect.addEventListener("change", () => loadWaterData());

// ============================================
// WATER RISK BADGE (top right of header)
// ============================================
async function updateWaterRiskBadge() {
  const ring    = document.getElementById("water-risk-ring");
  const scoreEl = document.getElementById("water-risk-score");
  if (!ring || !scoreEl) return;

  try {
    const q = query(
      collection(db, "waterReadings"),
      orderBy("timestamp", "desc"),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;

    const latest = snap.docs[0].data();

    const response = await fetch("http://127.0.0.1:5000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location:   latest.location,
        chlorine:   latest.chlorine,
        rain:       latest.rainfall,
        pumping:    latest.pumping,
        production: latest.production,
        month:      new Date().getMonth() + 1
      })
    });

    const result = await response.json();
    const score  = result.predicted_cases;
    const CIRC   = 239;
    const offset = CIRC * (1 - score / 10);
    const colour = score >= 7 ? "#C0392B"
                 : score >= 4 ? "#E67E22"
                 : "#27AE60";

    ring.style.strokeDashoffset = offset;
    ring.style.stroke           = colour;
    scoreEl.textContent         = score.toFixed(1);
    scoreEl.style.color         = colour;

  } catch (err) {
    console.warn("Water badge failed:", err);
  }
}

// ============================================
// LOADING STATE + DATE AUTO-FILL + INIT
// ============================================
const statRainfall   = document.getElementById("stat-rainfall");
const statChlorine   = document.getElementById("stat-chlorine");
const statProduction = document.getElementById("stat-production");
const statPumping    = document.getElementById("stat-pumping");

statRainfall.textContent   = "...";
statChlorine.textContent   = "...";
statProduction.textContent = "...";
statPumping.textContent    = "...";

const today         = new Date();
const todayFormatted = today.toISOString().split("T")[0];
document.getElementById("w-date").value = todayFormatted;

loadWaterData();
updateWaterRiskBadge();
