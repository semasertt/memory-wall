import { db, storage } from "./firebase.js";
import { requireAdmin, logout } from "./admin-auth.js";
import {
  collection, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { deleteObject, ref } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const $ = (id) => document.getElementById(id);
const grid = $("grid");
const cards = new Map(); // id -> element
let filter = "all";
const MAX_FEATURED = 6;  // duvarda öne çıkan kare sayısı (wall.js: ROUNDS × HEROES)
let featuredCount = 0;

const timeFmt = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

requireAdmin($("gate"), () => {
  $("panel").hidden = false;
  const q = query(collection(db, "memories"), orderBy("createdAt", "desc"));
  onSnapshot(q, render, (err) => {
    console.error(err);
    alert("Anılar okunamadı: " + err.code);
  });
});

function render(snap) {
  const seen = new Set();
  let visible = 0;
  const order = snap.docs.filter((d) => d.data().featured && !d.data().hidden)
    .sort((a, b) => a.data().featured - b.data().featured).map((d) => d.id);
  featuredCount = order.length;
  for (const d of snap.docs) {
    const data = d.data();
    seen.add(d.id);
    if (!data.hidden) visible++;
    let card = cards.get(d.id);
    if (!card) {
      card = createCard(d.id, data);
      cards.set(d.id, card);
    }
    updateCard(card, data, order.indexOf(d.id) + 1);
    grid.append(card); // snapshot sırasına göre yeniden dizer, img yeniden yüklenmez
  }
  for (const [id, card] of cards) {
    if (!seen.has(id)) { card.remove(); cards.delete(id); }
  }
  $("countAll").textContent = snap.size;
  $("countVisible").textContent = visible;
  $("countHidden").textContent = snap.size - visible;
  $("countFeatured").textContent = featuredCount;
  applyFilter();
}

function createCard(id, data) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <div class="thumb">
      <img loading="lazy" alt="">
      <span class="badge"></span>
    </div>
    <div class="actions">
      <button class="btn pick" data-pick></button>
      <button class="btn" data-toggle></button>
      <button class="btn danger" data-delete>Sil</button>
    </div>`;
  card.querySelector("img").src = data.url;
  card.querySelector(".thumb").addEventListener("click", () => {
    $("lightboxImg").src = data.url;
    $("lightbox").showModal();
  });
  const toggle = card.querySelector("[data-toggle]");
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    try {
      await updateDoc(doc(db, "memories", id), card.dataset.hidden ? { hidden: false } : { hidden: true, featured: 0 });
    } catch (err) {
      alert("Güncellenemedi: " + err.code);
    } finally {
      toggle.disabled = false;
    }
  });
  const pick = card.querySelector("[data-pick]");
  pick.addEventListener("click", async () => {
    const on = !card.dataset.featured;
    if (on && featuredCount >= MAX_FEATURED) return alert(`En fazla ${MAX_FEATURED} fotoğraf seçilebilir. Önce birini kaldır.`);
    pick.disabled = true;
    try {
      await updateDoc(doc(db, "memories", id), { featured: on ? Date.now() : 0 });
    } catch (err) {
      alert("Güncellenemedi: " + err.code);
    } finally {
      pick.disabled = !!card.dataset.hidden;
    }
  });
  card.querySelector("[data-delete]").addEventListener("click", () => remove(id, data.path));
  return card;
}

function updateCard(card, data, place) {
  const hidden = !!data.hidden;
  card.dataset.hidden = hidden ? "1" : "";
  card.classList.toggle("is-hidden", hidden);
  card.dataset.featured = place || "";
  card.classList.toggle("is-featured", place > 0);
  const pick = card.querySelector("[data-pick]");
  pick.textContent = place ? `★ ${place}. sırada · Kaldır` : "☆ Duvarda öne çıkar";
  pick.disabled = hidden;
  const badge = card.querySelector(".badge");
  const time = data.createdAt ? timeFmt.format(data.createdAt.toDate()) : "şimdi";
  badge.textContent = hidden ? `Gizli · ${time}` : time;
  badge.classList.toggle("off", hidden);
  card.querySelector("[data-toggle]").textContent = hidden ? "Göster" : "Gizle";
}

async function remove(id, path) {
  if (!confirm("Bu anı kalıcı olarak silinsin mi? Bu işlem geri alınamaz.")) return;
  try {
    await deleteObject(ref(storage, path)).catch((err) => {
      if (err.code !== "storage/object-not-found") throw err;
    });
    await deleteDoc(doc(db, "memories", id));
  } catch (err) {
    console.error(err);
    alert("Silinemedi: " + err.code);
  }
}

function applyFilter() {
  let shown = 0;
  for (const card of cards.values()) {
    const hidden = !!card.dataset.hidden;
    const ok = filter === "all" || (filter === "featured" ? !!card.dataset.featured : (filter === "hidden") === hidden);
    card.hidden = !ok;
    if (ok) shown++;
  }
  $("empty").textContent = cards.size ? "Bu bölümde fotoğraf yok." : "Henüz anı yok. QR ekranını açıp paylaşmaya başlayın.";
  $("empty").hidden = shown > 0;
}

document.querySelectorAll("[data-filter]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach((c) => c.classList.toggle("active", c === chip));
    filter = chip.dataset.filter;
    applyFilter();
  });
});

$("logoutBtn").addEventListener("click", async () => {
  await logout();
  location.reload();
});
