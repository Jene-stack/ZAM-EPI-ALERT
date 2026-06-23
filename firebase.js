// ============================================
// firebase.js — Database Connection
// ============================================

// Import Firebase from CDN (no npm needed for this approach)
import { initializeApp } from 
  "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, addDoc, 
         getDocs, query, orderBy, serverTimestamp, limit, where} from 
  "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

//Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCOf_w_OIyxMXH04BWwXcwh6kordCXIgDE",
  authDomain: "zam-epi-alert.firebaseapp.com",
  projectId: "zam-epi-alert",
  storageBucket: "zam-epi-alert.firebasestorage.app",
  messagingSenderId: "344946344390",
  appId: "1:344946344390:web:402ad064e0619fd15e32c7"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore database
const db = getFirestore(app);

// Export db and the functions we need
// Other JS files will import from this file
export { db, collection, addDoc, getDocs, query, orderBy, serverTimestamp, limit, where};