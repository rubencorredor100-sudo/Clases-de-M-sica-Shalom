import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA5Mqqg5fScelwawh2Vvc9tyPY_jwNQ2JI",
  authDomain: "clases-de-musica-shalom-6fd45.firebaseapp.com",
  projectId: "clases-de-musica-shalom-6fd45",
  storageBucket: "clases-de-musica-shalom-6fd45.firebasestorage.app",
  messagingSenderId: "655552830081",
  appId: "1:655552830081:web:acad2a9117a746275d0b80"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const temarioCol = collection(db, "temario");
const progresoCol = collection(db, "progreso_alumnos");

// UID del profesor (coincide con las reglas de Firestore)
const PROF_UID = "AhWGRsGwg0ZaQNqhSJJwVQQ3DAf2";

// Catálogo de habilidades que el profesor puede asignar
const HABILIDADES_CATALOGO = [
  "Ritmo firme",
  "Buen oído",
  "Cejillas limpias",
  "Lectura",
  "Groove",
  "Ensamble"
];

// Progreso individual del alumno (se guarda en su navegador si es invitado)
const KEY_DONE = "shalom_temario_done_v1";
let TEMARIO_DATA = [];
let TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
let ALUMNOS_PROGRESO = [];
let editTemaId = null;
let currentUser = null;
let isProf = false;
let unsubProgreso = null;
let unsubAlumnoDoc = null;
let unsubChat = null;
let activeChatAlumnoUid = null;
let chatPanelOpen = false;

// Estado del perfil del usuario actual
let currentProfile = {
  nombre: "",
  instrumentoPrincipal: "Piano",
  nivel: "Principiante",
  metaSemanal: "",
  photoData: "",
  habilidadesProfe: [],
  notaProfesor: ""
};

// Estado de recorte / encuadre de foto en vivo
let cropSourceImg = null;
let cropSettings = { x: 50, y: 25, zoom: 100 };

// Estado del modal de habilidades del profesor
let alumnoEditandoModal = null;
let habilidadesSeleccionadas = [];

// Estado del panel de configuración dentro de Perfil + borrado seguro
let configPanelOpen = false;
let failedDeleteAttempts = 0;
let deleteLockUntil = 0;

// Referencias UI - Temario
const list = document.getElementById("temarioList");
const filterSel = document.getElementById("tFilter");
const tpFill = document.getElementById("tpFill");
const tpText = document.getElementById("tpText");
const tReset = document.getElementById("tReset");

const profStatus = document.getElementById("profStatus");
const profLoginForm = document.getElementById("profLoginForm");
const profEmail = document.getElementById("profEmail");
const profPass = document.getElementById("profPass");
const profResetBtn = document.getElementById("profResetBtn");
const profLogout = document.getElementById("profLogout");

const alumnoStatus = document.getElementById("alumnoStatus");
const alumnoLoginForm = document.getElementById("alumnoLoginForm");
const alumnoEmail = document.getElementById("alumnoEmail");
const alumnoPass = document.getElementById("alumnoPass");
const alumnoRegisterBtn = document.getElementById("alumnoRegisterBtn");
const alumnoResetBtn = document.getElementById("alumnoResetBtn");
const alumnoLogout = document.getElementById("alumnoLogout");

const profProgressPanel = document.getElementById("profProgressPanel");
const profProgressCount = document.getElementById("profProgressCount");
const profProgressList = document.getElementById("profProgressList");

const temaForm = document.getElementById("temaForm");
const temaModulo = document.getElementById("temaModulo");
const temaTitulo = document.getElementById("temaTitulo");
const temaDesc = document.getElementById("temaDesc");
const temaContenido = document.getElementById("temaContenido");
const temaImagen = document.getElementById("temaImagen"); // opcional
const temaSubmit = document.getElementById("temaSubmit");
const temaCancel = document.getElementById("temaCancel");

// Referencias UI - Perfil
const perfilGuestMsg = document.getElementById("perfilGuestMsg");
const perfilContent = document.getElementById("perfilContent");
const perfilForm = document.getElementById("perfilForm");
const perfilAvatarPreview = document.getElementById("perfilAvatarPreview");
const perfilAvatarFallback = document.getElementById("perfilAvatarFallback");
const perfilFotoFile = document.getElementById("perfilFotoFile");
const perfilFotoRemove = document.getElementById("perfilFotoRemove");
const perfilCropControls = document.getElementById("perfilCropControls");
const perfilCropX = document.getElementById("perfilCropX");
const perfilCropY = document.getElementById("perfilCropY");
const perfilCropZoom = document.getElementById("perfilCropZoom");
const perfilCropReset = document.getElementById("perfilCropReset");
const perfilEmail = document.getElementById("perfilEmail");
const perfilNombre = document.getElementById("perfilNombre");
const perfilInstrumento = document.getElementById("perfilInstrumento");
const perfilNivel = document.getElementById("perfilNivel");
const perfilMeta = document.getElementById("perfilMeta");
const perfilSaveBtn = document.getElementById("perfilSaveBtn");
const perfilLogoutBtn = document.getElementById("perfilLogoutBtn");
const perfilStatus = document.getElementById("perfilStatus");
const perfilRolBadge = document.getElementById("perfilRolBadge");
const perfilPct = document.getElementById("perfilPct");
const perfilTemasResumen = document.getElementById("perfilTemasResumen");
const perfilBarFill = document.getElementById("perfilBarFill");

// Referencias UI - Configuración dentro de Perfil + Eliminación segura
const perfilGearBtn = document.getElementById("perfilGearBtn");
const perfilConfigPanel = document.getElementById("perfilConfigPanel");
const perfilConfigCloseBtn = document.getElementById("perfilConfigCloseBtn");
const configCuentaEmail = document.getElementById("configCuentaEmail");
const configLogoutBtn = document.getElementById("configLogoutBtn");
const deleteAccountForm = document.getElementById("deleteAccountForm");
const deleteAccountPass = document.getElementById("deleteAccountPass");
const deleteAccountConfirm = document.getElementById("deleteAccountConfirm");
const deleteAccountBtn = document.getElementById("deleteAccountBtn");
const deleteAccountStatus = document.getElementById("deleteAccountStatus");

// Referencias UI - Chat flotante en vivo 1 a 1 (Alumno <-> Profesor)
const chatFab = document.getElementById("chatFab");
const chatPanel = document.getElementById("chatPanel");
const chatClose = document.getElementById("chatClose");
const chatPanelSub = document.getElementById("chatPanelSub");
const chatAlumnoSelect = document.getElementById("chatAlumnoSelect");
const chatMessagesList = document.getElementById("chatMessagesList");
const chatSendForm = document.getElementById("chatSendForm");
const chatMessageInput = document.getElementById("chatMessageInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const chatStatus = document.getElementById("chatStatus");

// Referencias UI - Comunidad (compañeros y profesor)
const comunidadPerfilBox = document.getElementById("comunidadPerfilBox");
const comunidadCount = document.getElementById("comunidadCount");
const comunidadList = document.getElementById("comunidadList");

// Referencias UI - Modal del profesor
const profAlumnoModal = document.getElementById("profAlumnoModal");
const profModalTitle = document.getElementById("profModalTitle");
const profModalSub = document.getElementById("profModalSub");
const profModalStats = document.getElementById("profModalStats");
const profModalNivel = document.getElementById("profModalNivel");
const profModalSkills = document.getElementById("profModalSkills");
const profModalNota = document.getElementById("profModalNota");
const profAlumnoForm = document.getElementById("profAlumnoForm");
const profModalClose = document.getElementById("profModalClose");
const profModalCancel = document.getElementById("profModalCancel");
const profModalResetDone = document.getElementById("profModalResetDone");

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeImageUrl(url = "") {
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function safePhotoData(data = "") {
  if (typeof data !== "string") return "";
  const trimmed = data.trim();
  if (!trimmed.startsWith("data:image/")) return "";
  if (trimmed.length > 450000) return "";
  return trimmed;
}

function getInitials(label = "") {
  const clean = String(label || "").trim();
  if (!clean) return "S";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function setDeleteAccountStatus(msg, color = "var(--muted)") {
  if (!deleteAccountStatus) return;
  deleteAccountStatus.style.color = color;
  deleteAccountStatus.textContent = msg;
}

function setPerfilConfigOpen(open) {
  const canOpen = Boolean(open && currentUser);
  configPanelOpen = canOpen;

  if (perfilConfigPanel) {
    perfilConfigPanel.style.display = canOpen ? "flex" : "none";
  }
  if (perfilGearBtn) {
    perfilGearBtn.classList.toggle("active", canOpen);
    perfilGearBtn.setAttribute("aria-expanded", String(canOpen));
  }
  if (configCuentaEmail) {
    configCuentaEmail.textContent = currentUser?.email || "";
  }
}

function syncPerfilConfigVisibility() {
  const loggedIn = Boolean(currentUser);
  if (perfilGearBtn) {
    perfilGearBtn.style.display = loggedIn ? "inline-flex" : "none";
  }
  if (!loggedIn) {
    setPerfilConfigOpen(false);
    setDeleteAccountStatus("");
  } else if (configCuentaEmail) {
    configCuentaEmail.textContent = currentUser.email || "";
  }
}

// --- Chat flotante en vivo 1 a 1 (Alumno <-> Profesor) ---
function isTemarioTabActive() {
  const temarioSection = document.getElementById("temario");
  if (temarioSection?.classList.contains("active")) return true;
  const navBtn = document.querySelector('#nav button[data-tab="temario"]');
  return Boolean(navBtn?.classList.contains("active"));
}

function clearChatListener() {
  if (unsubChat) {
    unsubChat();
    unsubChat = null;
  }
}

function setChatStatus(msg, color = "var(--muted)") {
  if (!chatStatus) return;
  chatStatus.style.color = color;
  chatStatus.textContent = msg;
}

function subscribeChatThread(alumnoUid) {
  clearChatListener();
  activeChatAlumnoUid = alumnoUid || null;
  setChatStatus("");

  if (!currentUser || !activeChatAlumnoUid) {
    if (chatMessagesList) {
      chatMessagesList.innerHTML = `<div class="chat-msg-text" style="color:var(--muted)">Selecciona un alumno para ver el chat.</div>`;
    }
    return;
  }

  if (chatPanelSub) {
    const alumnoDoc = ALUMNOS_PROGRESO.find(a => a.id === activeChatAlumnoUid);
    const nombreAlumno = alumnoDoc?.nombre || alumnoDoc?.email || "Alumno";
    chatPanelSub.textContent = isProf
      ? `Conversación privada con ${nombreAlumno}.`
      : "Conversación privada con el profesor.";
  }

  const msgsCol = collection(db, "chats_directos", activeChatAlumnoUid, "mensajes");
  const qMsgs = query(msgsCol, orderBy("createdAt", "asc"));

  unsubChat = onSnapshot(
    qMsgs,
    snap => {
      if (!chatMessagesList) return;
      if (snap.empty) {
        chatMessagesList.innerHTML = `<div class="chat-msg-text" style="color:var(--muted)">Aún no hay mensajes. Escribe el primero.</div>`;
        return;
      }

      chatMessagesList.innerHTML = snap.docs
        .map(d => {
          const m = d.data();
          const esMio = m.senderUid === currentUser.uid;
          const autor = m.senderRole === "profesor" ? "Profesor" : "Alumno";
          return `
            <div class="chat-msg ${esMio ? "mine" : ""}">
              <div class="chat-msg-meta">${escapeHtml(autor)}</div>
              <div class="chat-msg-text">${escapeHtml(m.text || "")}</div>
            </div>
          `;
        })
        .join("");

      chatMessagesList.scrollTop = chatMessagesList.scrollHeight;
    },
    err => {
      console.error("Error leyendo chat:", err);
      setChatStatus(`No se pudo cargar el chat (${err.code || "firestore"}).`, "#b91c1c");
    }
  );
}

function renderChatSelector() {
  if (!chatAlumnoSelect) return;
  if (!isProf) {
    chatAlumnoSelect.style.display = "none";
    return;
  }

  const alumnos = ALUMNOS_PROGRESO.filter(a => a.id !== PROF_UID);
  chatAlumnoSelect.style.display = "block";

  const prevValue = activeChatAlumnoUid;
  chatAlumnoSelect.innerHTML = alumnos.length
    ? alumnos
        .map(a => {
          const label = a.nombre || a.email || a.id;
          return `<option value="${escapeHtml(a.id)}">${escapeHtml(label)}</option>`;
        })
        .join("")
    : `<option value="">Sin alumnos registrados</option>`;

  const nextUid = prevValue && alumnos.some(a => a.id === prevValue)
    ? prevValue
    : (alumnos[0]?.id || null);

  if (nextUid) chatAlumnoSelect.value = nextUid;
  if (chatPanelOpen && isTemarioTabActive() && (nextUid !== activeChatAlumnoUid || !unsubChat)) {
    subscribeChatThread(nextUid);
  }
}

function setChatPanelOpen(open) {
  const canOpen = Boolean(open && currentUser && isTemarioTabActive());
  chatPanelOpen = canOpen;

  if (chatPanel) {
    chatPanel.classList.toggle("open", canOpen);
    chatPanel.setAttribute("aria-hidden", String(!canOpen));
  }
  if (chatFab) {
    chatFab.setAttribute("aria-expanded", String(canOpen));
  }

  if (canOpen) {
    if (isProf) {
      renderChatSelector();
      subscribeChatThread(chatAlumnoSelect?.value || activeChatAlumnoUid || null);
    } else {
      subscribeChatThread(currentUser.uid);
    }
    setTimeout(() => chatMessageInput?.focus(), 60);
  } else {
    clearChatListener();
  }
}

function syncChatVisibility() {
  if (!chatFab) return;
  const inTemario = isTemarioTabActive();

  if (!currentUser || !inTemario) {
    chatFab.style.display = "none";
    setChatPanelOpen(false);
    if (!currentUser) activeChatAlumnoUid = null;
    return;
  }

  chatFab.style.display = "inline-flex";
  if (isProf) {
    renderChatSelector();
  } else if (chatAlumnoSelect) {
    chatAlumnoSelect.style.display = "none";
  }

  if (chatPanelOpen) {
    if (isProf) {
      renderChatSelector();
    } else if (activeChatAlumnoUid !== currentUser.uid || !unsubChat) {
      subscribeChatThread(currentUser.uid);
    }
  }
}

// Re-evaluar visibilidad del chat flotante al cambiar de pestaña
document.addEventListener("click", e => {
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (target.closest("#nav button[data-tab], [data-jump]")) {
    requestAnimationFrame(syncChatVisibility);
  }
});

// Carga imagen desde archivo para recortar en el navegador
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Selecciona un archivo de imagen válido."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("No se pudo cargar la imagen."));
      img.onload = () => resolve(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

// Recorte con encuadre (X, Y, zoom) + compresión gratuita en <canvas> (256x256 JPEG)
function renderCroppedAvatarDataUrl(img, { x = 50, y = 25, zoom = 100 }, size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tu navegador no soporta canvas.");
  }

  const scale = Math.max(1, Number(zoom) / 100);
  const baseSide = Math.min(img.width, img.height);
  const cropSide = baseSide / scale;

  const maxX = Math.max(0, img.width - cropSide);
  const maxY = Math.max(0, img.height - cropSide);

  const clampedX = Math.min(100, Math.max(0, Number(x)));
  const clampedY = Math.min(100, Math.max(0, Number(y)));

  const sx = (maxX * clampedX) / 100;
  const sy = (maxY * clampedY) / 100;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);

  let dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  if (dataUrl.length > 350000) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.58);
  }
  return dataUrl;
}

function syncCropSlidersUI() {
  if (perfilCropControls) {
    perfilCropControls.style.display = cropSourceImg ? "grid" : "none";
  }
  if (perfilCropX) perfilCropX.value = String(cropSettings.x);
  if (perfilCropY) perfilCropY.value = String(cropSettings.y);
  if (perfilCropZoom) perfilCropZoom.value = String(cropSettings.zoom);
}

function applyCropPreview() {
  if (!cropSourceImg) return;
  currentProfile.photoData = renderCroppedAvatarDataUrl(cropSourceImg, cropSettings, 256);
  renderAvatarPreview();
}

// Evitar que el piano suene al escribir
temaForm?.addEventListener("keydown", e => e.stopPropagation());
profLoginForm?.addEventListener("keydown", e => e.stopPropagation());
alumnoLoginForm?.addEventListener("keydown", e => e.stopPropagation());
perfilForm?.addEventListener("keydown", e => e.stopPropagation());
profAlumnoForm?.addEventListener("keydown", e => e.stopPropagation());
deleteAccountForm?.addEventListener("keydown", e => e.stopPropagation());
chatSendForm?.addEventListener("keydown", e => e.stopPropagation());

// Toggle del panel de configuración dentro de Perfil
perfilGearBtn?.addEventListener("click", () => {
  if (!currentUser) return;
  setPerfilConfigOpen(!configPanelOpen);
  if (configPanelOpen) {
    perfilConfigPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

perfilConfigCloseBtn?.addEventListener("click", () => setPerfilConfigOpen(false));
configLogoutBtn?.addEventListener("click", () => signOut(auth));

// Eventos del chat flotante 1 a 1
chatFab?.addEventListener("click", () => {
  if (!currentUser || !isTemarioTabActive()) return;
  setChatPanelOpen(!chatPanelOpen);
});

chatClose?.addEventListener("click", () => setChatPanelOpen(false));

chatAlumnoSelect?.addEventListener("change", () => {
  if (chatPanelOpen && isTemarioTabActive()) {
    subscribeChatThread(chatAlumnoSelect.value || null);
  } else {
    activeChatAlumnoUid = chatAlumnoSelect.value || null;
  }
});

chatSendForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser || !activeChatAlumnoUid || !isTemarioTabActive()) return;

  const text = (chatMessageInput?.value || "").trim();
  if (!text) return;

  if (chatSendBtn) chatSendBtn.disabled = true;
  setChatStatus("");

  try {
    const msgsCol = collection(db, "chats_directos", activeChatAlumnoUid, "mensajes");
    await addDoc(msgsCol, {
      alumnoUid: activeChatAlumnoUid,
      senderUid: currentUser.uid,
      senderRole: isProf ? "profesor" : "alumno",
      text,
      createdAt: serverTimestamp()
    });
    if (chatMessageInput) chatMessageInput.value = "";
  } catch (err) {
    setChatStatus(`No se pudo enviar (${err?.code || "firestore"}).`, "#b91c1c");
  } finally {
    if (chatSendBtn) chatSendBtn.disabled = false;
  }
});

// Eliminación segura de cuenta (reautenticación + confirmación ELIMINAR + limpieza)
deleteAccountForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser || !currentUser.email) return;

  const now = Date.now();
  if (now < deleteLockUntil) {
    const secs = Math.ceil((deleteLockUntil - now) / 1000);
    setDeleteAccountStatus(`Demasiados intentos. Espera ${secs}s para reintentar.`, "#b91c1c");
    return;
  }

  if (isProf) {
    setDeleteAccountStatus("La cuenta del profesor no se puede eliminar desde aquí.", "#b91c1c");
    return;
  }

  const pass = deleteAccountPass?.value || "";
  const confirmText = (deleteAccountConfirm?.value || "").trim();

  if (confirmText !== "ELIMINAR") {
    setDeleteAccountStatus("Escribe ELIMINAR exactamente para confirmar.", "#b91c1c");
    return;
  }

  if (deleteAccountBtn) {
    deleteAccountBtn.disabled = true;
    deleteAccountBtn.textContent = "Verificando...";
  }
  setDeleteAccountStatus("Reautenticando tu sesión...");

  try {
    const userToDelete = currentUser;
    const credential = EmailAuthProvider.credential(userToDelete.email, pass);
    await reauthenticateWithCredential(userToDelete, credential);
    failedDeleteAttempts = 0;

    setDeleteAccountStatus("Eliminando progreso y cuenta...");
    clearListeners();

    let firestoreDocDeleted = true;
    try {
      await deleteDoc(doc(db, "progreso_alumnos", userToDelete.uid));
    } catch (docErr) {
      if (docErr?.code === "permission-denied") {
        firestoreDocDeleted = false;
        console.warn("No se pudo borrar progreso_alumnos/{uid} por reglas de Firestore; se continuará con deleteUser.");
      } else {
        throw docErr;
      }
    }

    await deleteUser(userToDelete);

    TEMARIO_DONE = [];
    localStorage.removeItem(KEY_DONE);
    deleteAccountForm.reset();
    setPerfilConfigOpen(false);

    if (!firestoreDocDeleted) {
      alert("Tu cuenta de acceso se eliminó, pero el documento en progreso_alumnos quedó pendiente por permisos de Firestore.");
    }
  } catch (err) {
    failedDeleteAttempts += 1;
    if (failedDeleteAttempts >= 3) {
      deleteLockUntil = Date.now() + 60_000;
      failedDeleteAttempts = 0;
    }

    const code = err?.code || "auth/error";
    const msg =
      code === "auth/wrong-password" || code === "auth/invalid-credential"
        ? "Contraseña incorrecta. No se eliminó la cuenta."
        : code === "auth/too-many-requests"
          ? "Demasiadas solicitudes en Firebase. Intenta más tarde."
          : `No se pudo eliminar la cuenta (${code}).`;
    setDeleteAccountStatus(msg, "#b91c1c");
  } finally {
    if (deleteAccountBtn) {
      deleteAccountBtn.disabled = false;
      deleteAccountBtn.textContent = "Eliminar cuenta definitivamente";
    }
  }
});

function saveDoneLocal() {
  localStorage.setItem(KEY_DONE, JSON.stringify(TEMARIO_DONE));
}

function getProgressStats() {
  const total = TEMARIO_DATA.length;
  const done = TEMARIO_DATA.filter(t => TEMARIO_DONE.includes(t.id)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

function renderAvatarPreview() {
  if (!perfilAvatarPreview || !perfilAvatarFallback) return;
  const photo = safePhotoData(currentProfile.photoData);
  const label = currentProfile.nombre || currentUser?.email || "S";
  perfilAvatarFallback.textContent = getInitials(label);

  if (photo) {
    perfilAvatarPreview.src = photo;
    perfilAvatarPreview.style.display = "block";
    perfilAvatarFallback.style.display = "none";
    if (perfilFotoRemove) perfilFotoRemove.style.display = "inline-block";
  } else {
    perfilAvatarPreview.removeAttribute("src");
    perfilAvatarPreview.style.display = "none";
    perfilAvatarFallback.style.display = "grid";
    if (perfilFotoRemove) perfilFotoRemove.style.display = "none";
  }
}

function renderPerfilUI() {
  if (!perfilGuestMsg || !perfilContent) return;

  syncPerfilConfigVisibility();

  if (!currentUser) {
    perfilGuestMsg.style.display = "flex";
    perfilContent.style.display = "none";
    return;
  }

  perfilGuestMsg.style.display = "none";
  perfilContent.style.display = "grid";

  if (perfilEmail) perfilEmail.value = currentUser.email || "";
  if (perfilNombre) perfilNombre.value = currentProfile.nombre || "";
  if (perfilInstrumento) perfilInstrumento.value = currentProfile.instrumentoPrincipal || "Piano";
  if (perfilNivel) perfilNivel.value = currentProfile.nivel || "Principiante";
  if (perfilMeta) perfilMeta.value = currentProfile.metaSemanal || "";

  if (perfilRolBadge) {
    perfilRolBadge.textContent = isProf ? "Profesor" : "Alumno";
  }

  syncCropSlidersUI();
  renderAvatarPreview();

  const { done, total, pct } = getProgressStats();
  if (perfilPct) perfilPct.textContent = `${pct}%`;
  if (perfilTemasResumen) perfilTemasResumen.textContent = `${done} / ${total} temas completados`;
  if (perfilBarFill) perfilBarFill.style.width = `${pct}%`;
}

async function syncProgressToCloud() {
  if (!currentUser) return;
  const { done, total, pct } = getProgressStats();
  const validDoneIds = TEMARIO_DATA.map(t => t.id).filter(id => TEMARIO_DONE.includes(id));

  try {
    await setDoc(
      doc(db, "progreso_alumnos", currentUser.uid),
      {
        email: currentUser.email || "",
        role: isProf ? "profesor" : "alumno",
        nombre: currentProfile.nombre || "",
        instrumentoPrincipal: currentProfile.instrumentoPrincipal || "Piano",
        nivel: currentProfile.nivel || "Principiante",
        metaSemanal: currentProfile.metaSemanal || "",
        photoData: safePhotoData(currentProfile.photoData),
        doneIds: validDoneIds,
        doneCount: done,
        totalTemas: total,
        pct,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Error guardando progreso/perfil:", err);
  }
}

function updateProgress() {
  const { done, total, pct } = getProgressStats();
  if (tpFill) tpFill.style.width = pct + "%";
  if (tpText) tpText.textContent = `${done} / ${total} temas (${pct}%)`;
  renderPerfilUI();
}

// Modal de habilidades y gestión del profesor
function cerrarModalProfesor() {
  alumnoEditandoModal = null;
  habilidadesSeleccionadas = [];
  profAlumnoModal?.classList.remove("open");
  profAlumnoModal?.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function renderChipsHabilidadesModal() {
  if (!profModalSkills) return;
  profModalSkills.innerHTML = HABILIDADES_CATALOGO.map(skill => {
    const active = habilidadesSeleccionadas.includes(skill);
    return `<button type="button" class="skill-chip-btn ${active ? "active" : ""}" data-skill="${escapeHtml(skill)}">${escapeHtml(skill)}</button>`;
  }).join("");

  profModalSkills.querySelectorAll("[data-skill]").forEach(btn => {
    btn.addEventListener("click", () => {
      const sk = btn.getAttribute("data-skill");
      if (!sk) return;
      if (habilidadesSeleccionadas.includes(sk)) {
        habilidadesSeleccionadas = habilidadesSeleccionadas.filter(x => x !== sk);
      } else {
        habilidadesSeleccionadas.push(sk);
      }
      renderChipsHabilidadesModal();
    });
  });
}

function abrirModalProfesor(miembro) {
  if (!isProf || !miembro) return;
  alumnoEditandoModal = miembro;

  const totalActual = TEMARIO_DATA.length;
  const doneIds = Array.isArray(miembro.doneIds) ? miembro.doneIds : [];
  const doneActual = totalActual
    ? TEMARIO_DATA.filter(t => doneIds.includes(t.id)).length
    : (miembro.doneCount || 0);
  const pctActual = totalActual ? Math.round((doneActual / totalActual) * 100) : (miembro.pct || 0);

  if (profModalTitle) profModalTitle.textContent = miembro.nombre || miembro.email || "Alumno";
  if (profModalSub) profModalSub.textContent = `${miembro.instrumentoPrincipal || "Música"} · ${miembro.email || ""}`;
  if (profModalStats) profModalStats.textContent = `Avance: ${doneActual} / ${totalActual} temas (${pctActual}%)`;
  if (profModalNivel) profModalNivel.value = miembro.nivel || "Principiante";
  if (profModalNota) profModalNota.value = miembro.notaProfesor || "";

  habilidadesSeleccionadas = Array.isArray(miembro.habilidadesProfe) ? [...miembro.habilidadesProfe] : [];
  renderChipsHabilidadesModal();

  profAlumnoModal?.classList.add("open");
  profAlumnoModal?.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

profModalClose?.addEventListener("click", cerrarModalProfesor);
profModalCancel?.addEventListener("click", cerrarModalProfesor);
profAlumnoModal?.addEventListener("click", e => {
  if (e.target === profAlumnoModal) cerrarModalProfesor();
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (profAlumnoModal?.classList.contains("open")) {
    cerrarModalProfesor();
    return;
  }
  if (chatPanelOpen) {
    setChatPanelOpen(false);
  }
});

profModalResetDone?.addEventListener("click", async () => {
  if (!isProf || !alumnoEditandoModal) return;
  if (!confirm(`¿Reiniciar el avance de temas de ${alumnoEditandoModal.nombre || alumnoEditandoModal.email || "este alumno"}?`)) return;
  await setDoc(
    doc(db, "progreso_alumnos", alumnoEditandoModal.id),
    { doneIds: [], doneCount: 0, pct: 0, updatedAt: serverTimestamp() },
    { merge: true }
  );
  cerrarModalProfesor();
});

profAlumnoForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!isProf || !alumnoEditandoModal) return;

  await setDoc(
    doc(db, "progreso_alumnos", alumnoEditandoModal.id),
    {
      nivel: profModalNivel?.value || "Principiante",
      habilidadesProfe: habilidadesSeleccionadas,
      notaProfesor: (profModalNota?.value || "").trim(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  cerrarModalProfesor();
});

// Tarjetas verticales de comunidad (compañeros + profesor + habilidades del profesor)
function renderComunidadPerfiles() {
  if (!comunidadPerfilBox || !comunidadList || !comunidadCount) return;

  if (!currentUser) {
    comunidadPerfilBox.style.display = "none";
    return;
  }

  comunidadPerfilBox.style.display = "flex";
  const totalActual = TEMARIO_DATA.length;

  const miembros = [...ALUMNOS_PROGRESO].sort((a, b) => {
    if (a.id === PROF_UID) return -1;
    if (b.id === PROF_UID) return 1;
    return (b.pct || 0) - (a.pct || 0);
  });

  comunidadCount.textContent = `${miembros.length} ${miembros.length === 1 ? "miembro" : "miembros"}`;

  if (!miembros.length) {
    comunidadList.innerHTML = `<div style="color:var(--muted);font-size:.9rem;">Aún no hay perfiles publicados.</div>`;
    return;
  }

  comunidadList.innerHTML = miembros
    .map(m => {
      const esProfe = m.id === PROF_UID;
      const esYo = currentUser && m.id === currentUser.uid;
      const doneIds = Array.isArray(m.doneIds) ? m.doneIds : [];
      const doneActual = totalActual
        ? TEMARIO_DATA.filter(t => doneIds.includes(t.id)).length
        : (m.doneCount || 0);
      const pctActual = totalActual ? Math.round((doneActual / totalActual) * 100) : (m.pct || 0);

      const nombre = m.nombre || (esProfe ? "Profesor Shalom" : (m.email ? m.email.split("@")[0] : "Alumno"));
      const photo = safePhotoData(m.photoData);
      const avatarHtml = photo
        ? `<img class="perfil-card-avatar" src="${escapeHtml(photo)}" alt="${escapeHtml(nombre)}" loading="lazy" />`
        : `<div class="perfil-card-avatar-fallback">${escapeHtml(getInitials(nombre))}</div>`;

      const rolTexto = esProfe
        ? "Profesor · Estudio Shalom"
        : `${m.instrumentoPrincipal || "Música"} · ${m.nivel || "Principiante"}`;
      const bioTexto = m.metaSemanal
        ? `Meta: ${m.metaSemanal}`
        : (esProfe ? "Guía de teoría, armonía y práctica instrumental." : "En camino a dominar su instrumento.");

      const skills = Array.isArray(m.habilidadesProfe) ? m.habilidadesProfe : [];
      const baseTags = esProfe
        ? ["Piano", "Guitarra", "Bajo"]
        : [m.instrumentoPrincipal || "Piano", m.nivel || "Principiante"];

      const tagsHtml = [
        ...baseTags.map(t => `<span class="perfil-tag">${escapeHtml(t)}</span>`),
        ...skills.map(s => `<span class="perfil-tag skill-profe">★ ${escapeHtml(s)}</span>`)
      ].join("");

      const notaHtml = m.notaProfesor
        ? `<div class="perfil-card-nota-profe"><strong>Nota del profesor:</strong> ${escapeHtml(m.notaProfesor)}</div>`
        : "";

      const editarBtn = esYo
        ? `<button class="btn btn-dark" type="button" data-editar-yo>Editar perfil</button>`
        : "";
      const profeBtn = isProf && !esProfe
        ? `<button class="btn btn-teal" type="button" data-habilidades-id="${escapeHtml(m.id)}">Habilidades</button>`
        : "";

      return `
        <article class="perfil-card-pro ${esYo ? "es-yo" : ""}">
          <div class="perfil-card-banner ${esProfe ? "es-profe" : ""}">
            <span class="perfil-card-pill">${esYo ? "Tú" : (esProfe ? "Profesor" : "Compañero")}</span>
            <span class="perfil-card-pill">${esProfe ? "Guía" : `${pctActual}%`}</span>
          </div>
          <div class="perfil-card-avatar-wrap">${avatarHtml}</div>
          <div class="perfil-card-body">
            <h3 class="perfil-card-nombre">${escapeHtml(nombre)}</h3>
            <div class="perfil-card-rol">${escapeHtml(rolTexto)}</div>
            ${m.email ? `<div class="perfil-card-correo">${escapeHtml(m.email)}</div>` : ""}
            <p class="perfil-card-bio">${escapeHtml(bioTexto)}</p>
            <div class="perfil-card-tags">${tagsHtml}</div>
            ${notaHtml}
            <div class="perfil-card-actions">${editarBtn}${profeBtn}</div>
          </div>
        </article>
      `;
    })
    .join("");

  comunidadList.querySelector("[data-editar-yo]")?.addEventListener("click", () => {
    perfilForm?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  comunidadList.querySelectorAll("[data-habilidades-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-habilidades-id");
      const miembro = ALUMNOS_PROGRESO.find(x => x.id === id);
      if (miembro) abrirModalProfesor(miembro);
    });
  });
}

function renderProfProgress() {
  if (!profProgressPanel || !profProgressList || !profProgressCount) return;
  profProgressPanel.style.display = isProf ? "flex" : "none";
  if (!isProf) return;

  const totalActual = TEMARIO_DATA.length;
  const ordenados = [...ALUMNOS_PROGRESO]
    .filter(al => al.id !== PROF_UID)
    .sort((a, b) => (b.pct || 0) - (a.pct || 0));

  profProgressCount.textContent = `${ordenados.length} ${ordenados.length === 1 ? "alumno" : "alumnos"}`;

  if (!ordenados.length) {
    profProgressList.innerHTML = `<div style="color:var(--muted);font-size:.9rem;">Aún no hay alumnos con progreso registrado.</div>`;
    return;
  }

  profProgressList.innerHTML = ordenados
    .map(al => {
      const doneIds = Array.isArray(al.doneIds) ? al.doneIds : [];
      const doneActual = totalActual
        ? TEMARIO_DATA.filter(t => doneIds.includes(t.id)).length
        : (al.doneCount || 0);
      const pctActual = totalActual ? Math.round((doneActual / totalActual) * 100) : (al.pct || 0);

      const displayName = al.nombre || al.email || al.id;
      const photo = safePhotoData(al.photoData);
      const avatarHtml = photo
        ? `<img class="mini-avatar" src="${escapeHtml(photo)}" alt="${escapeHtml(displayName)}" loading="lazy" />`
        : `<div class="mini-avatar mini-avatar-fallback">${escapeHtml(getInitials(displayName))}</div>`;

      const metaBits = [
        al.instrumentoPrincipal || "",
        al.nivel || "",
        al.email && al.nombre ? al.email : ""
      ].filter(Boolean);

      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.75rem;padding:.55rem .75rem;border:1px solid var(--border);border-radius:10px;background:#f8fafc;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:.65rem;min-width:0;">
            ${avatarHtml}
            <div style="min-width:0;">
              <strong style="font-size:.92rem;display:block;">${escapeHtml(displayName)}</strong>
              ${metaBits.length ? `<span style="font-size:.78rem;color:var(--muted);">${escapeHtml(metaBits.join(" · "))}</span>` : ""}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:.65rem;">
            <span style="font-size:.85rem;color:var(--muted);">${doneActual} / ${totalActual} temas</span>
            <span class="tema-badge" style="background:#ccfbf1;color:#0f766e;">${pctActual}%</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function resetEditor() {
  editTemaId = null;
  temaForm?.reset();
  if (temaSubmit) temaSubmit.textContent = "Añadir tema";
  if (temaCancel) temaCancel.style.display = "none";
}

function renderTemario() {
  if (!list) return;
  const filter = filterSel?.value || "todos";
  const items = TEMARIO_DATA.filter(t => filter === "todos" || t.modulo === filter);
  list.innerHTML = "";

  if (!items.length) {
    list.innerHTML = '<div class="hero-card" style="color:var(--muted)">Aún no hay temas publicados en este módulo.</div>';
    updateProgress();
    renderProfProgress();
    renderComunidadPerfiles();
    return;
  }

  items.forEach(t => {
    const checked = TEMARIO_DONE.includes(t.id);
    const card = document.createElement("div");
    card.className = "tema-card" + (checked ? " done" : "");

    const actionsHtml = isProf
      ? `<div class="tema-actions">
           <button class="btn btn-ghost" type="button" data-edit>Editar</button>
           <button class="btn btn-ghost" type="button" data-del>Borrar</button>
         </div>`
      : "";

    const imgUrl = safeImageUrl(t.imagen);
    const imgHtml = imgUrl
      ? `<img class="tema-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(t.titulo)}" loading="lazy" />`
      : "";

    card.innerHTML = `
      <div class="tema-head">
        <input type="checkbox" ${checked ? "checked" : ""} aria-label="Marcar ${escapeHtml(t.titulo)}" />
        <button class="tema-trigger" type="button">
          <strong>${escapeHtml(t.titulo)}</strong>
          <span>${escapeHtml(t.desc || "Sin resumen")}</span>
        </button>
        <span class="tema-badge">${escapeHtml(t.modulo)}</span>
        ${actionsHtml}
        <span class="tema-chevron">▼</span>
      </div>
      <div class="tema-body">${escapeHtml(t.contenido || "Sin apuntes todavía.")}${imgHtml}</div>
    `;

    card.querySelector("input").addEventListener("change", async e => {
      if (e.target.checked) {
        if (!TEMARIO_DONE.includes(t.id)) TEMARIO_DONE.push(t.id);
      } else {
        TEMARIO_DONE = TEMARIO_DONE.filter(id => id !== t.id);
      }
      card.classList.toggle("done", e.target.checked);
      updateProgress();

      if (currentUser && !isProf) {
        await syncProgressToCloud();
      } else {
        saveDoneLocal();
      }
    });

    card.querySelector(".tema-trigger").addEventListener("click", () => {
      card.classList.toggle("open");
    });

    if (isProf) {
      card.querySelector("[data-edit]")?.addEventListener("click", () => {
        editTemaId = t.id;
        temaModulo.value = t.modulo;
        temaTitulo.value = t.titulo;
        temaDesc.value = t.desc || "";
        temaContenido.value = t.contenido || "";
        if (temaImagen) temaImagen.value = t.imagen || "";
        temaSubmit.textContent = "Guardar cambios";
        temaCancel.style.display = "inline-block";
        temaForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      card.querySelector("[data-del]")?.addEventListener("click", async () => {
        if (!confirm(`¿Eliminar "${t.titulo}" para todos los alumnos?`)) return;
        await deleteDoc(doc(db, "temario", t.id));
        if (editTemaId === t.id) resetEditor();
      });
    }

    list.append(card);
  });

  updateProgress();
  renderProfProgress();
  renderComunidadPerfiles();
}

// ESCUCHA EN TIEMPO REAL DE FIRESTORE (todos los dispositivos)
const q = query(temarioCol, orderBy("createdAt", "asc"));
onSnapshot(
  q,
  snapshot => {
    TEMARIO_DATA = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    renderTemario();
  },
  err => {
    console.error("Error leyendo temario:", err);
    if (list) {
      list.innerHTML = `<div class="hero-card" style="color:var(--muted)">No se pudo cargar el temario (${escapeHtml(err.code || "firestore")}).</div>`;
    }
  }
);

function clearListeners() {
  if (unsubProgreso) {
    unsubProgreso();
    unsubProgreso = null;
  }
  if (unsubAlumnoDoc) {
    unsubAlumnoDoc();
    unsubAlumnoDoc = null;
  }
  clearChatListener();
}

// ESTADO DE LOGIN (PROFESOR O ALUMNO)
onAuthStateChanged(auth, async user => {
  clearListeners();
  activeChatAlumnoUid = null;
  cerrarModalProfesor();
  currentUser = user;
  isProf = Boolean(user && user.uid === PROF_UID);
  const isAlumno = Boolean(user && !isProf);

  syncPerfilConfigVisibility();

  cropSourceImg = null;
  cropSettings = { x: 50, y: 25, zoom: 100 };
  syncCropSlidersUI();

  currentProfile = {
    nombre: "",
    instrumentoPrincipal: "Piano",
    nivel: "Principiante",
    metaSemanal: "",
    photoData: "",
    habilidadesProfe: [],
    notaProfesor: ""
  };
  if (perfilStatus) perfilStatus.textContent = "";

  if (temaForm) temaForm.style.display = isProf ? "flex" : "none";
  if (profLoginForm) profLoginForm.style.display = isProf ? "none" : "flex";
  if (profLogout) profLogout.style.display = isProf ? "inline-block" : "none";
  if (profStatus) {
    profStatus.textContent = isProf
      ? `Profesor: ${user.email}`
      : user
        ? "Modo alumno (sesión activa)"
        : "Modo alumno (solo lectura)";
  }

  if (alumnoLoginForm) alumnoLoginForm.style.display = isAlumno ? "none" : "flex";
  if (alumnoLogout) alumnoLogout.style.display = isAlumno ? "inline-block" : "none";
  if (alumnoStatus) {
    alumnoStatus.textContent = isAlumno
      ? `Alumno: ${user.email} (progreso en la nube)`
      : isProf
        ? "Vista de seguimiento activa"
        : "Alumno: invitado (progreso local)";
  }

  if (currentUser) {
    const myRef = doc(db, "progreso_alumnos", user.uid);
    const mySnap = await getDoc(myRef);
    if (mySnap.exists()) {
      const d = mySnap.data();
      if (!isProf) {
        TEMARIO_DONE = Array.isArray(d.doneIds) ? d.doneIds : [];
      }
      currentProfile = {
        nombre: d.nombre || "",
        instrumentoPrincipal: d.instrumentoPrincipal || "Piano",
        nivel: d.nivel || "Principiante",
        metaSemanal: d.metaSemanal || "",
        photoData: safePhotoData(d.photoData || ""),
        habilidadesProfe: Array.isArray(d.habilidadesProfe) ? d.habilidadesProfe : [],
        notaProfesor: d.notaProfesor || ""
      };
    } else if (!isProf) {
      await syncProgressToCloud();
    }

    if (!isProf) {
      unsubAlumnoDoc = onSnapshot(myRef, d => {
        if (d.exists()) {
          const data = d.data();
          TEMARIO_DONE = Array.isArray(data.doneIds) ? data.doneIds : [];
          currentProfile = {
            nombre: data.nombre || "",
            instrumentoPrincipal: data.instrumentoPrincipal || "Piano",
            nivel: data.nivel || "Principiante",
            metaSemanal: data.metaSemanal || "",
            photoData: safePhotoData(data.photoData || ""),
            habilidadesProfe: Array.isArray(data.habilidadesProfe) ? data.habilidadesProfe : [],
            notaProfesor: data.notaProfesor || ""
          };
          renderTemario();
        }
      });
    }

    unsubProgreso = onSnapshot(progresoCol, snap => {
      ALUMNOS_PROGRESO = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderProfProgress();
      renderComunidadPerfiles();
      if (isProf) renderChatSelector();
    });
  } else {
    TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
    renderComunidadPerfiles();
  }

  renderTemario();
  renderPerfilUI();
  renderComunidadPerfiles();
  syncChatVisibility();
});

// Eventos de foto de perfil (recorte en vivo + compresión en <canvas>)
perfilFotoFile?.addEventListener("change", async e => {
  const file = e.target.files?.[0];
  if (!file || !currentUser) return;

  if (perfilStatus) {
    perfilStatus.style.color = "var(--muted)";
    perfilStatus.textContent = "Cargando foto de perfil...";
  }

  try {
    cropSourceImg = await loadImageFromFile(file);
    cropSettings = { x: 50, y: 25, zoom: 100 };
    syncCropSlidersUI();
    applyCropPreview();
    if (perfilStatus) {
      perfilStatus.style.color = "var(--emerald)";
      perfilStatus.textContent = "Ajusta el encuadre y pulsa «Guardar perfil».";
    }
  } catch (err) {
    if (perfilStatus) {
      perfilStatus.style.color = "#dc2626";
      perfilStatus.textContent = err?.message || "No se pudo procesar la imagen.";
    }
  } finally {
    perfilFotoFile.value = "";
  }
});

[perfilCropX, perfilCropY, perfilCropZoom].forEach(slider => {
  slider?.addEventListener("input", () => {
    cropSettings = {
      x: Number(perfilCropX?.value ?? 50),
      y: Number(perfilCropY?.value ?? 25),
      zoom: Number(perfilCropZoom?.value ?? 100)
    };
    applyCropPreview();
  });
});

perfilCropReset?.addEventListener("click", () => {
  cropSettings = { x: 50, y: 25, zoom: 100 };
  syncCropSlidersUI();
  applyCropPreview();
});

perfilFotoRemove?.addEventListener("click", () => {
  cropSourceImg = null;
  cropSettings = { x: 50, y: 25, zoom: 100 };
  syncCropSlidersUI();
  currentProfile.photoData = "";
  renderAvatarPreview();
  if (perfilStatus) {
    perfilStatus.style.color = "var(--muted)";
    perfilStatus.textContent = "Foto quitada. Pulsa «Guardar perfil» para confirmar.";
  }
});

// Guardar datos + foto de perfil en Firestore
perfilForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) return;

  currentProfile.nombre = (perfilNombre?.value || "").trim();
  currentProfile.instrumentoPrincipal = perfilInstrumento?.value || "Piano";
  currentProfile.nivel = perfilNivel?.value || "Principiante";
  currentProfile.metaSemanal = (perfilMeta?.value || "").trim();

  if (perfilSaveBtn) {
    perfilSaveBtn.disabled = true;
    perfilSaveBtn.textContent = "Guardando...";
  }
  if (perfilStatus) {
    perfilStatus.style.color = "var(--muted)";
    perfilStatus.textContent = "Guardando perfil...";
  }

  try {
    await syncProgressToCloud();
    cropSourceImg = null;
    syncCropSlidersUI();
    if (perfilStatus) {
      perfilStatus.style.color = "var(--emerald)";
      perfilStatus.textContent = "Perfil guardado correctamente.";
    }
  } catch (err) {
    if (perfilStatus) {
      perfilStatus.style.color = "#dc2626";
      perfilStatus.textContent = `No se pudo guardar (${err?.code || "firestore"}).`;
    }
  } finally {
    if (perfilSaveBtn) {
      perfilSaveBtn.disabled = false;
      perfilSaveBtn.textContent = "Guardar perfil";
    }
  }
});

perfilLogoutBtn?.addEventListener("click", () => signOut(auth));

// Restablecer contraseña (profesor y alumno)
async function enviarResetPassword(inputEl) {
  const email = inputEl?.value.trim() || "";
  if (!email) {
    alert("Escribe primero el correo en el campo correspondiente.");
    inputEl?.focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    alert(`Te enviamos un enlace para restablecer la contraseña a ${email}. Revisa también spam.`);
  } catch (err) {
    alert(`No se pudo enviar el correo (${err.code || "auth"}): ${err.message}`);
  }
}

// Login / reset / logout profesor
profLoginForm?.addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, profEmail.value.trim(), profPass.value);
    profLoginForm.reset();
  } catch (err) {
    alert(`Error al entrar (${err.code || "auth"}): ${err.message}`);
  }
});

profResetBtn?.addEventListener("click", () => enviarResetPassword(profEmail));
profLogout?.addEventListener("click", () => signOut(auth));

// Login / registro / reset / logout alumno
alumnoLoginForm?.addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, alumnoEmail.value.trim(), alumnoPass.value);
    alumnoLoginForm.reset();
  } catch (err) {
    alert(`Error al entrar (${err.code || "auth"}): ${err.message}`);
  }
});

alumnoRegisterBtn?.addEventListener("click", async () => {
  const email = alumnoEmail?.value.trim() || "";
  const pass = alumnoPass?.value || "";
  if (!email || pass.length < 6) {
    alert("Escribe un correo y una contraseña de al menos 6 caracteres.");
    return;
  }
  try {
    await createUserWithEmailAndPassword(auth, email, pass);
    alumnoLoginForm?.reset();
  } catch (err) {
    alert(`No se pudo crear la cuenta (${err.code || "auth"}): ${err.message}`);
  }
});

alumnoResetBtn?.addEventListener("click", () => enviarResetPassword(alumnoEmail));
alumnoLogout?.addEventListener("click", () => signOut(auth));

// CREAR O EDITAR TEMA EN LA NUBE
temaForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!isProf) return;
  const titulo = temaTitulo.value.trim();
  if (!titulo) return;

  const payload = {
    modulo: temaModulo.value,
    titulo,
    desc: temaDesc.value.trim(),
    contenido: temaContenido.value.trim(),
    imagen: safeImageUrl(temaImagen?.value || "")
  };

  try {
    if (editTemaId) {
      await updateDoc(doc(db, "temario", editTemaId), payload);
    } else {
      await addDoc(temarioCol, { ...payload, createdAt: Date.now() });
    }
    resetEditor();
  } catch {
    alert("No tienes permiso para guardar. Revisa las Reglas de Firestore.");
  }
});

temaCancel?.addEventListener("click", resetEditor);
filterSel?.addEventListener("change", renderTemario);

tReset?.addEventListener("click", async () => {
  if (!confirm("¿Reiniciar tus casillas de progreso?")) return;
  TEMARIO_DONE = [];
  if (currentUser && !isProf) {
    await syncProgressToCloud();
  } else {
    saveDoneLocal();
  }
  renderTemario();
});