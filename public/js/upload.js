import { auth, db, storage, configReady } from "./firebase.js";
import { signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { ref, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const MAX_SIDE = 1600;     // yüklenen fotoğrafın en uzun kenarı (px)
const JPEG_QUALITY = 0.85;

const $ = (id) => document.getElementById(id);
const SCREENS = ["intro", "camera", "nocam", "preview", "sending", "thanks", "error"];
const video = $("video");
const canvas = $("captureCanvas");

let stream = null;
let facing = "environment";
let photo = null; // { blob, width, height }

const authReady = configReady
  ? signInAnonymously(auth).then((c) => c.user)
  : Promise.reject(new Error("Firebase config eksik (js/firebase.js)."));
authReady.catch(() => {}); // hata gönderim anında gösterilir

function show(name) {
  for (const s of SCREENS) $(s).hidden = s !== name;
  if (name !== "camera") stopCamera();
}

// ---------- Kamera ----------
async function openCamera() {
  stopCamera();
  if (!navigator.mediaDevices?.getUserMedia) return show("nocam");
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false,
    });
    video.srcObject = stream;
    video.classList.toggle("mirror", facing === "user");
    show("camera");
  } catch (err) {
    console.warn("Kamera açılamadı:", err);
    show("nocam");
  }
}

function stopCamera() {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
}

function flash() {
  const el = document.createElement("div");
  el.className = "flash";
  document.body.append(el);
  el.addEventListener("animationend", () => el.remove());
}

async function capture() {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return;
  flash();
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  ctx.save();
  if (facing === "user") { // önizlemede ne görüldüyse o kaydedilsin
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  await setPhotoFromCanvas();
}

// ---------- Dosyadan ----------
async function fromFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  let source;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width, h = source.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close?.();
  await setPhotoFromCanvas();
}

async function setPhotoFromCanvas() {
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", JPEG_QUALITY));
  photo = { blob, width: canvas.width, height: canvas.height };
  const img = $("previewImg");
  if (img.src) URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(blob);
  show("preview");
}

// ---------- Gönderim ----------
async function send() {
  if (!photo) return;
  show("sending");
  const bar = $("progressBar");
  bar.style.width = "0%";
  try {
    const user = await authReady;
    const path = `memories/${user.uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const fileRef = ref(storage, path);
    const task = uploadBytesResumable(fileRef, photo.blob, { contentType: "image/jpeg" });
    task.on("state_changed", (s) => {
      bar.style.width = `${Math.round((s.bytesTransferred / s.totalBytes) * 90)}%`;
    });
    await task;
    const url = await getDownloadURL(fileRef);
    await addDoc(collection(db, "memories"), {
      uid: user.uid,
      path,
      url,
      width: photo.width,
      height: photo.height,
      hidden: false,
      createdAt: serverTimestamp(),
    });
    bar.style.width = "100%";
    photo = null;
    show("thanks");
  } catch (err) {
    console.error(err);
    $("errorMsg").textContent = navigator.onLine
      ? "Anın gönderilemedi. Bir kez daha dener misin?"
      : "İnternet bağlantın kopmuş gibi görünüyor. Bağlanınca tekrar dene.";
    show("error");
  }
}

// ---------- Olaylar ----------
$("startBtn").addEventListener("click", openCamera);
$("againBtn").addEventListener("click", openCamera);
$("retakeBtn").addEventListener("click", openCamera);
$("shutterBtn").addEventListener("click", capture);
$("sendBtn").addEventListener("click", send);
$("retrySendBtn").addEventListener("click", send);
$("flipBtn").addEventListener("click", () => {
  facing = facing === "environment" ? "user" : "environment";
  openCamera();
});
document.querySelectorAll("[data-retry-camera]").forEach((b) => b.addEventListener("click", openCamera));
document.querySelectorAll("[data-restart]").forEach((b) => b.addEventListener("click", () => { photo = null; show("intro"); }));
for (const id of ["galleryInput", "galleryInput2", "fallbackInput"]) {
  $(id).addEventListener("change", (e) => {
    fromFile(e.target.files[0]);
    e.target.value = "";
  });
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
  else if (!$("camera").hidden) openCamera();
});
