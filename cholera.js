// ============================================
// cholera.js — Cholera Dashboard Logic
// ============================================
import { db, collection, addDoc, getDocs,
         query, orderBy, where,
         serverTimestamp } from "./firebase.js";

// ---- ELEMENT REFERENCES ----
const cDate      = document.getElementById("c-date");
const cLocation  = document.getElementById("c-location");
const cCases     = document.getElementById("c-cases");
const cSubmit    = document.getElementById("c-submit-btn");
const cBanner    = document.getElementById("cholera-banner");
const tableBody  = document.getElementById("cases-table-body");
const predictBtn = document.getElementById("predict-btn");

const riskRing     = document.getElementById("risk-ring");
const riskScore    = document.getElementById("risk-score");
const riskLocation = document.getElementById("risk-location");
const riskLevel    = document.getElementById("risk-level-text");

// ============================================
// VALIDATION
// ============================================
function validateCholera() {
  let valid = true;
  const checks = [
    { el: cDate,     errId: "c-err-date",     test: () => cDate.value !== "" },
    { el: cLocation, errId: "c-err-location", test: () => cLocation.value !== "" },
    { el: cCases,    errId: "c-err-cases",    test: () => cCases.value !== "" && +cCases.value >= 0 },
  ];
  checks.forEach(({ el, errId, test }) => {
    const errorEl = document.getElementById(errId);
    if (!test()) {
      el.classList.add("error"); el.classList.remove("success");
      errorEl.classList.add("visible"); valid = false;
    } else {
      el.classList.remove("error"); el.classList.add("success");
      errorEl.classList.remove("visible");
    }
  });
  return valid;
}

// ============================================
// SAVE ENTRY
// ============================================
cSubmit.addEventListener("click", async () => {
  cBanner.className = "submit-banner";
  if (!validateCholera()) {
    cBanner.textContent = "Please fix the errors above.";
    cBanner.className   = "submit-banner error";
    return;
  }
  try {
    cSubmit.disabled    = true;
    cSubmit.textContent = "Saving...";
    const entry = {
      date:      cDate.value,
      location:  cLocation.value,
      cases:     parseInt(cCases.value),
      timestamp: serverTimestamp()
    };
    await addDoc(collection(db, "choleraCases"), entry);
    cBanner.textContent = "✓ Entry saved!";
    cBanner.className   = "submit-banner success";
    loadCases();
    // Auto-trigger prediction after save
    triggerPrediction(cLocation.value);
    cLocation.value = "";
    cCases.value    = "";
  } catch (error) {
    cBanner.textContent = "Failed to save. Try again.";
    cBanner.className   = "submit-banner error";
  } finally {
    cSubmit.disabled    = false;
    cSubmit.textContent = "Save Entry →";
  }
});

// ============================================
// GET PREDICTION BUTTON
// ============================================
if (predictBtn) {
  predictBtn.addEventListener("click", () => {
    const loc = cLocation.value;
    if (!loc) {
      // Try to get location from most recent table entry
      const firstRow = tableBody.querySelector("tr td:nth-child(2)");
      const fallback = firstRow ? firstRow.textContent.trim() : null;
      if (fallback && ["Matero", "Chipata", "Chaisa"].includes(fallback)) {
        triggerPrediction(fallback);
      } else {
        cBanner.textContent = "Select a location above first, then click Get Prediction.";
        cBanner.className   = "submit-banner error";
        setTimeout(() => { cBanner.className = "submit-banner"; }, 3000);
      }
      return;
    }
    triggerPrediction(loc);
  });
}

// ============================================
// LOAD CASES TABLE
// ============================================
async function loadCases() {
  try {
    const q = query(
      collection(db, "choleraCases"),
      orderBy("timestamp", "desc")
    );
    const snapshot = await getDocs(q);
    const entries  = [];
    snapshot.forEach(doc => entries.push({ id: doc.id, ...doc.data() }));

    if (entries.length === 0) {
      tableBody.innerHTML = `
        <tr><td colspan="4">
          <div style="text-align:center;padding:3rem;color:var(--color-text-muted);">
            <div style="font-size:2rem;margin-bottom:0.5rem;">📋</div>
            <div style="font-weight:600;">No entries yet</div>
          </div>
        </td></tr>`;
      return;
    }

    tableBody.innerHTML = entries.map(entry => {
      const level      = entry.cases >= 20 ? "High"
                       : entry.cases >= 10 ? "Medium" : "Low";
      const badgeClass = level === "High"   ? "badge-danger"
                       : level === "Medium" ? "badge-warning" : "badge-safe";
      return `
        <tr>
          <td>${entry.date || "—"}</td>
          <td>${entry.location}</td>
          <td>${entry.cases}</td>
          <td><span class="badge ${badgeClass}">${level}</span></td>
        </tr>`;
    }).join("");

  } catch (error) {
    console.error("Failed to load cases:", error);
  }
}

// ============================================
// BADGE ANIMATION
// ============================================
const CIRCUMFERENCE = 377;

function animateBadge(score, location) {
  const offset = CIRCUMFERENCE * (1 - score / 10);
  let colour, levelText, badgeClass;
  if (score >= 7)      { colour = "#C0392B"; levelText = "HIGH RISK";   badgeClass = "badge-danger"; }
  else if (score >= 4) { colour = "#E67E22"; levelText = "MEDIUM RISK"; badgeClass = "badge-warning"; }
  else                 { colour = "#27AE60"; levelText = "LOW RISK";    badgeClass = "badge-safe"; }

  if (riskRing) {
    riskRing.style.strokeDashoffset = offset;
    riskRing.style.stroke           = colour;
  }
  if (riskScore)    riskScore.textContent    = score.toFixed(1);
  if (riskLocation) riskLocation.textContent = location;
  if (riskLevel) {
    riskLevel.textContent = levelText;
    riskLevel.className   = `badge ${badgeClass}`;
  }
}

// ============================================
// TRIGGER PREDICTION
// FIX: Query without orderBy to avoid composite index requirement.
// Sort by timestamp in JavaScript instead.
// ============================================
async function triggerPrediction(location) {
  if (!location) return;

  // Show loading state on badge
  if (riskScore)    riskScore.textContent    = "...";
  if (riskLocation) riskLocation.textContent = location;
  if (riskLevel)    riskLevel.textContent    = "Loading";

  try {
    // FIX: Use only where() — no orderBy() — avoids composite index
    const waterQuery = query(
      collection(db, "waterReadings"),
      where("location", "==", location)
    );
    const waterSnap = await getDocs(waterQuery);

    if (waterSnap.empty) {
      if (riskScore)    riskScore.textContent    = "?";
      if (riskLocation) riskLocation.textContent = "No water data for " + location;
      if (riskLevel)    riskLevel.textContent    = "Enter water data first";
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

    if (!response.ok) throw new Error(`Flask HTTP ${response.status}`);
    const result = await response.json();
    console.log(`[Cholera] ${location} prediction:`, result);
    animateBadge(result.predicted_cases, location);

  } catch (error) {
    console.error("Prediction error:", error);
    if (riskScore)    riskScore.textContent    = "—";
    if (riskLocation) riskLocation.textContent = error.message.includes("Firebase")
                        ? "Firebase index needed" : "Prediction failed";
    if (riskLevel)    riskLevel.textContent    = "Try again";
  }
}

// ============================================
// AUTO-FILL DATE + INIT
// ============================================
const today          = new Date();
const todayFormatted = today.toISOString().split("T")[0];
if (cDate) cDate.value = todayFormatted;

loadCases();
