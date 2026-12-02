// Firebase başlatma — tüm sayfalar buradan import eder.
// Firebase Console > Project settings > Your apps > Web app > Config değerlerini buraya yapıştır.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBE_YWDbeTqUVtiJhZacTP5zIXoAcEjXeE",
  authDomain: "memory-wall-25c08.firebaseapp.com",
  projectId: "memory-wall-25c08",
  storageBucket: "memory-wall-25c08.firebasestorage.app",
  messagingSenderId: "91575502128",
  appId: "1:91575502128:web:5200786039b454c5cdf4f5"
};

export const configReady = !firebaseConfig.apiKey.startsWith("YOUR_");

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
