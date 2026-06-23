// ============================================
// report.js — Questionnaire Report Dashboard
// ============================================
import { db, collection, addDoc, serverTimestamp } from "./firebase.js";

// ---- ELEMENT REFERENCES ----
const submitBtn    = document.getElementById("submit-btn");
const submitBanner = document.getElementById("submit-banner");
const gpsBtn       = document.getElementById("gps-btn");
const gpsCoords    = document.getElementById("gps-coords");
const gpsStatus    = document.getElementById("gps-status");

// ---- STATE ----
const answers = {
  area: null,
  incidentType: null,
  severity: null,
  description: null,
  latitude: null,
  longitude: null,
  fullName: null,
  nrc: null,
  phone: null
};

let capturedLat = null;
let capturedLng = null;
const TOTAL_STEPS = 6;

// ============================================
// PROGRESS BAR
// ============================================
function updateProgress(step) {
  const pct = (step / TOTAL_STEPS) * 100;
  document.getElementById("progress-fill").style.width = pct + "%";
  document.getElementById("progress-label").textContent =
    `Step ${step} of ${TOTAL_STEPS}`;
}

// ============================================
// STEP NAVIGATION
// ============================================
function showStep(n) {
  document.querySelectorAll(".q-step").forEach(s => s.classList.remove("active"));
  const target = document.getElementById(`step-${n}`);
  if (target) {
    target.classList.add("active");
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  updateProgress(n);
}

// ============================================
// CHOICE SELECTION
// ============================================
document.querySelectorAll(".q-choice").forEach(choice => {
  choice.addEventListener("click", () => {
    const field = choice.dataset.field;
    // Deselect siblings
    document.querySelectorAll(`.q-choice[data-field="${field}"]`)
      .forEach(c => c.classList.remove("selected"));
    choice.classList.add("selected");
    answers[field] = choice.dataset.value;
  });
});

// ============================================
// NEXT BUTTON LOGIC
// ============================================
document.querySelectorAll(".q-next").forEach(btn => {
  btn.addEventListener("click", () => {
    const step = parseInt(btn.dataset.step);

    if (step === 1) {
      if (!answers.area) {
        alert("Please select a location to continue.");
        return;
      }
    }

    if (step === 2) {
      if (!answers.incidentType) {
        alert("Please select an incident type to continue.");
        return;
      }
    }

    if (step === 3) {
      if (!answers.severity) {
        alert("Please select a severity level to continue.");
        return;
      }
    }

    if (step === 4) {
      const desc = document.getElementById("description").value.trim();
      if (desc.length < 20) {
        const errEl = document.getElementById("err-desc");
        errEl.style.display = "block";
        errEl.style.color   = "var(--color-danger)";
        errEl.style.fontSize = "0.8rem";
        errEl.style.marginTop = "0.4rem";
        return;
      }
      document.getElementById("err-desc").style.display = "none";
      answers.description = desc;
      answers.latitude    = capturedLat;
      answers.longitude   = capturedLng;
    }

    if (step === 5) {
      const name  = document.getElementById("full-name").value.trim();
      const phone = document.getElementById("phone").value.trim();
      const nrc   = document.getElementById("nrc").value.trim();

      let valid = true;

      if (!name) {
        showFieldError("err-name"); valid = false;
      } else { hideFieldError("err-name"); }

      const phoneDigits = phone.replace(/\D/g, "");
      if (phoneDigits.length !== 10) {
        showFieldError("err-phone"); valid = false;
      } else { hideFieldError("err-phone"); }

      const nrcDigits = nrc.replace(/\D/g, "");
      if (nrcDigits.length < 6) {
        showFieldError("err-nrc"); valid = false;
      } else { hideFieldError("err-nrc"); }

      if (!valid) return;

      answers.fullName = name;
      answers.phone    = phone;
      answers.nrc      = nrc;

      populateReview();
    }

    showStep(step + 1);
  });
});

// ============================================
// BACK BUTTON LOGIC
// ============================================
document.querySelectorAll(".q-back").forEach(btn => {
  btn.addEventListener("click", () => {
    const step = parseInt(btn.dataset.step);
    showStep(step - 1);
  });
});

// ============================================
// FIELD ERROR HELPERS
// ============================================
function showFieldError(id) {
  const el = document.getElementById(id);
  if (el) {
    el.style.display   = "block";
    el.style.color     = "var(--color-danger)";
    el.style.fontSize  = "0.8rem";
    el.style.marginTop = "0.4rem";
  }
}

function hideFieldError(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = "none";
}

// ============================================
// POPULATE REVIEW STEP
// ============================================
function populateReview() {
  document.getElementById("review-area").textContent     = answers.area || "—";
  document.getElementById("review-type").textContent     = answers.incidentType || "—";
  document.getElementById("review-severity").textContent = answers.severity || "—";
  document.getElementById("review-desc").textContent     = answers.description || "—";
  document.getElementById("review-gps").textContent      =
    answers.latitude ? `${answers.latitude}, ${answers.longitude}` : "Not captured";
  document.getElementById("review-name").textContent     = answers.fullName || "—";
  document.getElementById("review-phone").textContent    = answers.phone || "—";
}

// ============================================
// GPS CAPTURE
// ============================================
gpsBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    gpsStatus.textContent  = "GPS not supported in this browser.";
    gpsStatus.className    = "gps-status failed";
    return;
  }

  gpsStatus.textContent = "Detecting your location...";
  gpsStatus.className   = "gps-status loading";
  gpsBtn.disabled       = true;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      capturedLat          = position.coords.latitude.toFixed(5);
      capturedLng          = position.coords.longitude.toFixed(5);
      gpsCoords.value      = `${capturedLat}, ${capturedLng}`;
      gpsStatus.textContent = "✓ Location captured";
      gpsStatus.className  = "gps-status found";
      gpsBtn.disabled      = false;
    },
    () => {
      gpsStatus.textContent = "Could not detect location. You can continue without it.";
      gpsStatus.className  = "gps-status failed";
      gpsBtn.disabled      = false;
    }
  );
});

// ============================================
// FORMAT REFERENCE
// ============================================
function formatReference(docId) {
  return `RPT-${docId.slice(0, 8).toUpperCase()}`;
}

// ============================================
// OFFLINE-AWARE SAVE
// ============================================
async function saveReport(reportData) {
  if (navigator.onLine) {
    const docRef = await addDoc(collection(db, "reports"), {
      ...reportData,
      timestamp: serverTimestamp()
    });
    return { success: true, id: docRef.id, offline: false };
  } else {
    const queue  = JSON.parse(localStorage.getItem("offlineReports") || "[]");
    const tempId = `OFFLINE-${Date.now()}`;
    queue.push({ ...reportData, tempId, timestamp: new Date().toISOString() });
    localStorage.setItem("offlineReports", JSON.stringify(queue));
    return { success: true, id: tempId, offline: true };
  }
}

// ============================================
// OFFLINE SYNC
// ============================================
window.addEventListener("online", async () => {
  const queue = JSON.parse(localStorage.getItem("offlineReports") || "[]");
  if (queue.length === 0) return;

  const synced = [];
  for (const report of queue) {
    try {
      const { tempId, ...data } = report;
      data.timestamp = serverTimestamp();
      await addDoc(collection(db, "reports"), data);
      synced.push(tempId);
    } catch (err) {
      console.error(`Sync failed for ${report.tempId}:`, err);
    }
  }

  const remaining = queue.filter(r => !synced.includes(r.tempId));
  localStorage.setItem("offlineReports", JSON.stringify(remaining));

  if (synced.length > 0) {
    alert(`✓ ${synced.length} offline report(s) synced!`);
  }
});

// ============================================
// SUBMIT
// ============================================
submitBtn.addEventListener("click", async () => {
  submitBanner.className   = "submit-banner";
  submitBanner.textContent = "";

  const report = {
    fullName:     answers.fullName,
    nrc:          answers.nrc,
    phone:        answers.phone,
    area:         answers.area,
    incidentType: answers.incidentType,
    severity:     answers.severity,
    description:  answers.description,
    latitude:     answers.latitude,
    longitude:    answers.longitude,
    status:       "Pending"
  };

  try {
    submitBtn.disabled    = true;
    submitBtn.textContent = "Submitting...";

    const result = await saveReport(report);

    if (result.offline) {
      submitBanner.textContent = `📴 Saved offline. Will sync when connected. Ref: ${result.id}`;
      submitBanner.className   = "submit-banner warning";
    } else {
      submitBanner.textContent = `✓ Report submitted! Reference: ${formatReference(result.id)}`;
      submitBanner.className   = "submit-banner success";
    }

    submitBanner.scrollIntoView({ behavior: "smooth" });

    // Reset after 3 seconds
    setTimeout(() => {
      showStep(1);
      Object.keys(answers).forEach(k => answers[k] = null);
      capturedLat = null;
      capturedLng = null;
      document.querySelectorAll(".q-choice").forEach(c => c.classList.remove("selected"));
      document.getElementById("description").value = "";
      document.getElementById("gps-coords").value  = "";
      document.getElementById("gps-status").textContent = "";
      document.getElementById("full-name").value = "";
      document.getElementById("phone").value     = "";
      document.getElementById("nrc").value       = "";
      submitBanner.className = "submit-banner";
    }, 3000);

  } catch (error) {
    submitBanner.textContent = "Failed to submit. Please try again.";
    submitBanner.className   = "submit-banner error";
  } finally {
    submitBtn.disabled    = false;
    submitBtn.textContent = "Submit Report ✓";
  }
});

// Initialise progress bar
updateProgress(1);
