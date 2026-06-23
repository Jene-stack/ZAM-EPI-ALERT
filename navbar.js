// navbar.js — runs on every page
// Shows latest prediction in the navbar badge
import { db, collection, getDocs, 
         query, orderBy, limit } from "./firebase.js";

async function updateNavBadge() {
  try {
    // Gets the single most recent cholera entry
    const q = query(
      collection(db, "choleraCases"),
      orderBy("timestamp", "desc"),
      limit(1)
    );

    const snap = await getDocs(q);
    if (snap.empty) return;

    const latest = snap.docs[0].data();
    const cases  = latest.cases;
    const loc    = latest.location;

    // Determine risk
    let levelText, colour;
    if (cases >= 20) {
      levelText = "HIGH";
      colour = "#C0392B";
    } else if (cases >= 10) {
      levelText = "MED";
      colour = "#E67E22";
    } else {
      levelText = "LOW";
      colour = "#27AE60";
    }

    //badge elements
    const scoreEl    = document.getElementById("nav-risk-score");
    const locationEl = document.getElementById("nav-risk-location");
    const badgeEl    = document.getElementById("nav-risk-badge");

    if (!scoreEl) return; // badge not on this page

    scoreEl.textContent    = levelText;
    locationEl.textContent = loc;
    badgeEl.style.borderColor = colour;
    scoreEl.style.color       = colour;

  } catch (err) {
    console.warn("Nav badge update failed:", err);
  }
}

updateNavBadge();