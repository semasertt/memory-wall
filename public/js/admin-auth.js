// Admin ve gösterim sayfaları için ortak Google girişi + yetki kontrolü.
// Yetki: Firestore'da admins/{email} dokümanı olan hesaplar admindir.
import { auth, db, configReady } from "./firebase.js";
import {
  GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

/**
 * Giriş kapısı. `gate` elemanında giriş butonu/hata gösterir,
 * yetkili admin girince onReady(user) çağrılır.
 */
export function requireAdmin(gate, onReady) {
  const msg = gate.querySelector("[data-gate-msg]");
  const btn = gate.querySelector("[data-gate-login]");

  if (!configReady) {
    msg.textContent = "Firebase ayarları eksik: public/js/firebase.js dosyasını doldur.";
    btn.hidden = true;
    return;
  }

  btn.addEventListener("click", async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      msg.textContent = "Giriş yapılamadı: " + err.code;
    }
  });

  let started = false;
  onAuthStateChanged(auth, async (user) => {
    if (!user || user.isAnonymous) {
      gate.hidden = false;
      btn.hidden = false;
      msg.textContent = "Devam etmek için organizatör hesabınla giriş yap.";
      return;
    }
    msg.textContent = "Yetki kontrol ediliyor…";
    btn.hidden = true;
    let ok = false;
    try {
      ok = (await getDoc(doc(db, "admins", user.email))).exists();
    } catch (err) {
      console.error(err);
    }
    if (!ok) {
      msg.textContent = `${user.email} bu panele erişim yetkisine sahip değil.`;
      btn.hidden = false;
      btn.textContent = "Başka hesapla giriş yap";
      await signOut(auth);
      return;
    }
    gate.hidden = true;
    if (!started) {
      started = true;
      onReady(user);
    }
  });
}

export const logout = () => signOut(auth);
