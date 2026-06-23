// auth.js — handles login, logout, and route protection
import { initializeApp } from 
  "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, 
         signOut, onAuthStateChanged } from 
  "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from 
  "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Same config as firebase.js
const firebaseConfig = {
  apiKey: "AIzaSyCOf_w_OIyxMXH04BWwXcwh6kordCXIgDE",
  authDomain: "zam-epi-alert.firebaseapp.com",
  projectId: "zam-epi-alert",
  storageBucket: "zam-epi-alert.firebasestorage.app",
  messagingSenderId: "344946344390",
  appId: "1:344946344390:web:402ad064e0619fd15e32c7"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// ============================================
// ROUTE PERMISSIONS
// ============================================
const PERMISSIONS = {
  moh:    ["index", "cholera", "report", "map"],
  lwssc:  ["index", "water",   "report", "map"],
  public: ["index", "report",  "login"]
};

// Get current page name from URL
function getCurrentPage() {
  const path = window.location.pathname;
  const file = path.split('/').pop().replace('.html', '');
  return file || "index";
}

// ============================================
// AUTH STATE LISTENER
// Runs on every page load
// ============================================
onAuthStateChanged(auth, async (user) => {
  const page = getCurrentPage();

  // If on login page
  if (page === "login") {
    if (user) {
      // Already logged in — redirect to home
      const role = await getUserRole(user.uid);
      redirectByRole(role);
    }
    // Otherwise stay on login page
    return;
  }

  // On any other page — check if logged in
  if (!user) {
    // Not logged in — redirect to login
    window.location.href = "login.html";
    return;
  }

  // Get user's role
  const role = await getUserRole(user.uid);

  // Check if this role can access this page
  const allowed = PERMISSIONS[role] || [];
  if (!allowed.includes(page)) {
    // No permission — redirect to home
    alert(`Access denied. Your role (${role}) cannot access this page.`);
    window.location.href = "index.html";
    return;
  }

  // Authorised — show the page and update navbar
  updateNavbarUser(user, role);
 
  document.body.style.visibility = 'visible';
});

// ============================================
// GET USER ROLE FROM FIRESTORE
// ============================================
async function getUserRole(uid) {
  try {
    const docRef = doc(db, "users", uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data().role || "public";
    }
  } catch (err) {
    console.error("Role fetch failed:", err);
  }
  return "public"; // default
}

// ============================================
// REDIRECT BASED ON ROLE
// ============================================
function redirectByRole(role) {
  if (role === "moh")   window.location.href = "cholera.html";
  else if (role === "lwssc") window.location.href = "water.html";
  else window.location.href = "index.html";
}

// ============================================
// UPDATES NAVBAR WITH USER INFO + LOGOUT
// ============================================
function updateNavbarUser(user, role) {
  const navbar = document.querySelector(".navbar");
  if (!navbar) return;

  // user info and logout button to navbar
  const userDiv = document.createElement("div");
  userDiv.style.cssText = 
    "display:flex; align-items:center; gap:0.75rem; font-size:0.8rem;";
  userDiv.innerHTML = `
    <span style="color:var(--color-text-muted);">
      ${role.toUpperCase()}
    </span>
    <button id="logout-btn" class="btn btn-primary" 
            style="padding:0.3rem 0.8rem; font-size:0.8rem;">
      Sign Out
    </button>
  `;
  navbar.appendChild(userDiv);

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "login.html";
  });
}

// ============================================
// LOGIN FORM (only runs on login.html)
// ============================================
const loginBtn = document.getElementById("login-btn");
if (loginBtn) {
  loginBtn.addEventListener("click", async () => {
    const email    = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const banner   = document.getElementById("login-banner");

    if (!email || !password) {
      banner.textContent = "Please enter email and password.";
      banner.className = "submit-banner error";
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = "Signing in...";

    try {
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will handle redirect
    } catch (error) {
      let msg = "Login failed. Check your credentials.";
      if (error.code === "auth/user-not-found") msg = "No account found.";
      if (error.code === "auth/wrong-password")  msg = "Incorrect password.";
      if (error.code === "auth/too-many-requests") 
        msg = "Too many attempts. Try later.";

      banner.textContent = msg;
      banner.className = "submit-banner error";
      loginBtn.disabled = false;
      loginBtn.textContent = "Sign In →";
    }
  });
}