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
  getDocs,
  writeBatch,
  query,
  orderBy,
  serverTimestamp,
  deleteField
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getMessaging,
  getToken,
  onMessage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js";

const firebaseConfig = {
  apiKey: "AIzaSyA5Mqqg5fScelwawh2Vvc9tyPY_jwNQ2JI",
  authDomain: "clases-de-musica-shalom-6fd45.firebaseapp.com",
  projectId: "clases-de-musica-shalom-6fd45",
  storageBucket: "clases-de-musica-shalom-6fd45.firebasestorage.app",
  messagingSenderId: "655552830081",
  appId: "1:655552830081:web:acad2a9117a746275d0b80"
};

const VAPID_KEY = "BIEVnGZIZYZHhwcuQAs1T7ncXlZ8YEZittWRQxViwuQLSv8WIj-4ssa9QUU86DEFBZ_H4EiyRpJB2L7aMqaIwwc";
const DEVICE_KEY = "shalom_device_id_v1";
const LAST_TEMA_KEY = "shalom_ultimo_tema_v1";
const KUDOS_KEY = "shalom_kudos_sent_v1";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const temarioCol = collection(db, "temario");
const progresoCol = collection(db, "progreso_alumnos");
const quizCol = collection(db, "quiz_preguntas");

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

// Progreso individual del alumno
const KEY_DONE = "shalom_temario_done_v1";
let TEMARIO_DATA = [];
let TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
let ALUMNOS_PROGRESO = [];
let QUIZ_DOCS = [];
let editTemaId = null;
let editQuizId = null;
let currentQuizEditorInst = "piano";
let currentUser = null;
let isProf = false;
let unsubTemario = null;
let unsubProgreso = null;
let unsubAlumnoDoc = null;
let unsubChat = null;
let unsubChatMeta = null;
let activeChatAlumnoUid = null;
let chatPanelOpen = false;
let presenceTimer = null;
let typingDebounceTimer = null;
let lastSentTypingState = false;
let lastChatMsgCount = 0;
let messagingInstance = null;
let foregroundMsgBound = false;

// Estado de "Retomar donde ibas" y salto por hash
let ultimoTema = readLastTemaLocal();
let pendingHashJumpDone = false;

// Interactividad de comunidad (0 lecturas/escrituras extra en Firestore)
let KUDOS_SENT = JSON.parse(localStorage.getItem(KUDOS_KEY) || "[]");
let comunidadFiltroInst = "todos";
let comunidadSoloOnline = false;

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
const temarioLockedMsg = document.getElementById("temarioLockedMsg");
const temarioUnlockedContent = document.getElementById("temarioUnlockedContent");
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
const temaImagen = document.getElementById("temaImagen");
const temaSubmit = document.getElementById("temaSubmit");
const temaCancel = document.getElementById("temaCancel");

// Referencias UI - Quiz editor del profesor
const quizProfEditor = document.getElementById("quizProfEditor");
const quizEditForm = document.getElementById("quizEditForm");
const quizSeedBtn = document.getElementById("quizSeedBtn");
const qeInst = document.getElementById("qeInst");
const qeAns = document.getElementById("qeAns");
const qeText = document.getElementById("qeText");
const qeOpt0 = document.getElementById("qeOpt0");
const qeOpt1 = document.getElementById("qeOpt1");
const qeOpt2 = document.getElementById("qeOpt2");
const qeSubmitBtn = document.getElementById("qeSubmitBtn");
const qeCancelBtn = document.getElementById("qeCancelBtn");
const qeStatus = document.getElementById("qeStatus");
const qeFilterLabel = document.getElementById("qeFilterLabel");
const qeCount = document.getElementById("qeCount");
const quizEditList = document.getElementById("quizEditList");

// Referencias UI - Perfil
const perfilGuestMsg = document.getElementById("perfilGuestMsg");
const perfilContent = document.getElementById("perfilContent");
const miPerfilHeroCard = document.getElementById("miPerfilHeroCard");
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

// Referencias UI - Chat flotante / sección dedicada 1 a 1 (Alumno <-> Profesor)
const chatFab = document.getElementById("chatFab");
const chatPanel = document.getElementById("chatPanel");
const chatClose = document.getElementById("chatClose");
const chatClearBtn = document.getElementById("chatClearBtn");
const chatPanelSub = document.getElementById("chatPanelSub");
const chatPresenceDot = document.getElementById("chatPresenceDot");
const chatPresenceText = document.getElementById("chatPresenceText");
const chatAlumnoSelect = document.getElementById("chatAlumnoSelect");
const chatMessagesList = document.getElementById("chatMessagesList");
const chatSendForm = document.getElementById("chatSendForm");
const chatMessageInput = document.getElementById("chatMessageInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const chatStatus = document.getElementById("chatStatus");

const chatOriginalParent = chatPanel?.parentElement || null;
const chatOriginalNextSibling = chatPanel?.nextSibling || null;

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

// --- Helpers de "Retomar donde ibas" y enlaces directos ---
function readLastTemaLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_TEMA_KEY) || "null");
    if (raw && raw.id) return { id: String(raw.id), titulo: String(raw.titulo || "") };
  } catch {}
  return null;
}

function syncResumeBanner() {
  const match = ultimoTema?.id ? TEMARIO_DATA.find(t => t.id === ultimoTema.id) : null;
  if (match) {
    window.shalomTemarioUI?.setResume?.({ id: match.id, titulo: match.titulo });
  } else {
    window.shalomTemarioUI?.clearResume?.();
  }
}

async function saveLastTema(tema, { updateHash = false } = {}) {
  if (!tema?.id) return;
  const payload = { id: String(tema.id), titulo: String(tema.titulo || "") };
  ultimoTema = payload;
  try {
    localStorage.setItem(LAST_TEMA_KEY, JSON.stringify({ ...payload, ts: Date.now() }));
  } catch {}
  if (updateHash) {
    try {
      history.replaceState(null, "", `#tema=${encodeURIComponent(payload.id)}`);
    } catch {}
  }
  syncResumeBanner();

  if (currentUser) {
    try {
      await setDoc(
        doc(db, "progreso_alumnos", currentUser.uid),
        {
          ultimoTema: {
            id: payload.id,
            titulo: payload.titulo,
            updatedAt: serverTimestamp()
          }
        },
        { merge: true }
      );
    } catch {}
  }
}

function openTemaById(temaId, { scroll = true } = {}) {
  if (!temaId || !list) return false;
  const card = Array.from(list.querySelectorAll(".tema-card")).find(
    el => el.dataset.temaId === String(temaId)
  );
  if (!card) return false;

  if (filterSel && filterSel.value !== "todos") {
    const item = TEMARIO_DATA.find(t => t.id === String(temaId));
    if (item && item.modulo !== filterSel.value) {
      filterSel.value = "todos";
      renderTemario();
      return openTemaById(temaId, { scroll });
    }
  }

  card.classList.add("open");
  if (scroll) {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const item = TEMARIO_DATA.find(t => t.id === String(temaId));
  if (item) saveLastTema(item);
  return true;
}

async function copyTemaLink(temaId) {
  const url = `${location.origin}${location.pathname}#tema=${encodeURIComponent(String(temaId))}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const tmp = document.createElement("textarea");
      tmp.value = url;
      tmp.setAttribute("readonly", "");
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }
    window.shalomTemarioUI?.showToast?.("Enlace del tema copiado.");
  } catch {
    window.shalomTemarioUI?.showToast?.(`Enlace listo: ${url}`);
  }
}

window.addEventListener("temario:jump", e => {
  const id = e?.detail?.id;
  if (id) openTemaById(id, { scroll: true });
});

window.addEventListener("hashchange", () => {
  const hashId = window.shalomTemarioUI?.getHashTemaId?.() || "";
  if (hashId && currentUser) {
    document.querySelector('#nav button[data-tab="temario"]')?.click();
    openTemaById(hashId, { scroll: true });
  }
});

// --- FCM / Notificaciones push en Firestore ---
function getDeviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = (crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function initMessagingForeground() {
  if (foregroundMsgBound || !("serviceWorker" in navigator)) return;
  try {
    messagingInstance = getMessaging(app);
    foregroundMsgBound = true;
    onMessage(messagingInstance, payload => {
      const n = payload?.notification || {};
      const title = n.title || "Clases de Musica Shalom";
      const body = n.body || "";
      const url = payload?.data?.url || "./";
      if (document.visibilityState !== "visible" && Notification.permission === "granted") {
        navigator.serviceWorker.ready.then(reg => {
          reg.showNotification(title, {
            body,
            icon: "./imagenes y recursos/logodeappweb.jpg",
            data: { url }
          }).catch(() => {});
        });
      }
    });
  } catch {}
}

window.shalomRegisterFcmToken = async function({ vapidKey, registration, prefs } = {}) {
  if (!currentUser) return "";
  initMessagingForeground();
  if (!messagingInstance) return "";
  const reg = registration || await navigator.serviceWorker.ready;
  const token = await getToken(messagingInstance, {
    vapidKey: vapidKey || window.SHALOM_FCM_VAPID_KEY || VAPID_KEY,
    serviceWorkerRegistration: reg
  });
  if (!token) return "";

  const deviceId = getDeviceId();
  await setDoc(
    doc(db, "progreso_alumnos", currentUser.uid),
    {
      [`fcmTokens.${deviceId}`]: {
        token,
        platform: navigator.userAgent.slice(0, 80),
        updatedAt: serverTimestamp()
      },
      notifPrefs: {
        chat: prefs?.chat !== false,
        temario: prefs?.temario !== false,
        updates: prefs?.updates !== false
      }
    },
    { merge: true }
  );
  return token;
};

window.shalomUnregisterFcmToken = async function() {
  if (!currentUser) return;
  const deviceId = getDeviceId();
  await setDoc(
    doc(db, "progreso_alumnos", currentUser.uid),
    { [`fcmTokens.${deviceId}`]: deleteField() },
    { merge: true }
  );
};

window.addEventListener("notifications:prefs-changed", async e => {
  if (!currentUser || !e?.detail) return;
  try {
    await setDoc(
      doc(db, "progreso_alumnos", currentUser.uid),
      { notifPrefs: e.detail },
      { merge: true }
    );
  } catch {}
});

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
  if (!trimmed) return "";
  if (trimmed.startsWith("data:image/")) {
    if (trimmed.length > 450000) return "";
    return trimmed;
  }
  return safeImageUrl(trimmed);
}

function getInitials(label = "") {
  const clean = String(label || "").trim();
  if (!clean) return "S";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

// --- Avatares estilo Instagram y nombre del usuario en cabecera ---
function syncBrandAndNavAvatars() {
  const myDoc = currentUser ? ALUMNOS_PROGRESO.find(a => a.id === currentUser.uid) : null;
  const photoUrl = currentUser
    ? (
        safePhotoData(currentProfile.photoData) ||
        safePhotoData(myDoc?.photoData || "") ||
        safeImageUrl(currentUser.photoURL || "")
      )
    : "";
  const savedName = (currentProfile.nombre || myDoc?.nombre || "").trim();
  const fallbackName = currentUser?.displayName?.trim()
    || (currentUser?.email ? currentUser.email.split("@")[0] : "");
  const displayName = currentUser ? (savedName || fallbackName) : "";
  const label = displayName || currentUser?.email || "Perfil";

  const brandTitle =
    document.querySelector(".brand-title") ||
    document.querySelector(".topbar h1") ||
    document.querySelector("header h1");

  let brandUserName = document.getElementById("brandUserName");
  if (!brandUserName && brandTitle?.parentElement) {
    brandUserName = document.createElement("span");
    brandUserName.id = "brandUserName";
    brandUserName.className = "brand-user-name";
    brandTitle.insertAdjacentElement("afterend", brandUserName);
  }
  if (brandUserName) {
    brandUserName.textContent = displayName;
    brandUserName.style.display = displayName ? "block" : "none";
  }

  const brandLogo =
    document.querySelector(".brand-badge") ||
    document.querySelector(".brand-logo") ||
    document.querySelector(".topbar .logo") ||
    document.querySelector("header .logo");

  if (brandLogo) {
    let img = brandLogo.querySelector(".brand-avatar-img");
    if (currentUser && photoUrl) {
      if (!img) {
        img = document.createElement("img");
        img.className = "brand-avatar-img";
        brandLogo.appendChild(img);
      }
      img.alt = label;
      const applyBrandLoaded = () => {
        brandLogo.classList.add("has-user-avatar");
        Array.from(brandLogo.childNodes).forEach(node => {
          if (node !== img && node.nodeType === Node.TEXT_NODE) node.textContent = "";
          if (node !== img && node.nodeType === Node.ELEMENT_NODE && !node.classList.contains("brand-avatar-img")) {
            node.style.display = "none";
          }
        });
      };
      const applyBrandFallback = () => {
        img?.remove();
        brandLogo.classList.remove("has-user-avatar");
        Array.from(brandLogo.childNodes).forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) node.style.display = "";
        });
        if (!brandLogo.textContent.trim()) brandLogo.textContent = "S";
      };
      img.onload = applyBrandLoaded;
      img.onerror = applyBrandFallback;
      if (img.src !== photoUrl) img.src = photoUrl;
      if (img.complete && img.naturalWidth > 0) applyBrandLoaded();
    } else {
      img?.remove();
      brandLogo.classList.remove("has-user-avatar");
      Array.from(brandLogo.childNodes).forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) node.style.display = "";
      });
      if (!brandLogo.textContent.trim()) brandLogo.textContent = "S";
    }
  }

  const profileButtons = document.querySelectorAll(
    '[data-mobile-tab="perfil"], #nav button[data-tab="perfil"]'
  );

  profileButtons.forEach(btn => {
    const isMobile = btn.matches('[data-mobile-tab="perfil"]');
    const ringClass = isMobile ? "mobile-avatar-ring" : "nav-avatar-ring";
    let ring = btn.querySelector(`.${ringClass}`);

    if (currentUser && photoUrl) {
      if (!ring) {
        ring = document.createElement("span");
        ring.className = ringClass;
        const img = document.createElement("img");
        img.alt = "Perfil";
        ring.appendChild(img);
        btn.prepend(ring);
      }
      const img = ring.querySelector("img");
      if (img) {
        const applyBtnLoaded = () => {
          btn.querySelectorAll("svg, .icon").forEach(icon => {
            icon.style.display = "none";
          });
        };
        const applyBtnFallback = () => {
          ring?.remove();
          btn.querySelectorAll("svg, .icon").forEach(icon => {
            icon.style.display = "";
          });
        };
        img.onload = applyBtnLoaded;
        img.onerror = applyBtnFallback;
        if (img.src !== photoUrl) img.src = photoUrl;
        if (img.complete && img.naturalWidth > 0) applyBtnLoaded();
      }
    } else {
      ring?.remove();
      btn.querySelectorAll("svg, .icon").forEach(icon => {
        icon.style.display = "";
      });
    }
  });
}

window.shalomSyncAvatars = syncBrandAndNavAvatars;

function syncChatAvatars() {
  if (!currentUser) {
    window.shalomChatUI?.setAvatars?.(null);
    window.dispatchEvent(new CustomEvent("chat:avatars", { detail: null }));
    return;
  }

  const myPhoto = safePhotoData(currentProfile.photoData) || safeImageUrl(currentUser.photoURL || "");
  const myName = currentProfile.nombre || currentUser.email || (isProf ? "Profesor" : "Alumno");

  const profDoc = ALUMNOS_PROGRESO.find(a => a.id === PROF_UID);
  const profPhoto = safePhotoData(profDoc?.photoData || "");
  const profName = profDoc?.nombre || profDoc?.email || "Profesor Shalom";

  const peerDoc = isProf && activeChatAlumnoUid
    ? ALUMNOS_PROGRESO.find(a => a.id === activeChatAlumnoUid)
    : profDoc;
  const peerPhoto = isProf
    ? safePhotoData(peerDoc?.photoData || "")
    : profPhoto;
  const peerName = isProf
    ? (peerDoc?.nombre || peerDoc?.email || "Alumno")
    : profName;

  const detail = {
    self: { uid: currentUser.uid, name: myName, photo: myPhoto, initials: getInitials(myName) },
    peer: { uid: peerDoc?.id || PROF_UID, name: peerName, photo: peerPhoto, initials: getInitials(peerName) },
    prof: { uid: PROF_UID, name: profName, photo: profPhoto, initials: getInitials(profName) }
  };

  window.shalomChatUI?.setAvatars?.(detail);
  window.dispatchEvent(new CustomEvent("chat:avatars", { detail }));
}

function emitChatTyping(typing, label = "Escribiendo...") {
  const active = Boolean(typing);
  const safeLabel =
    typeof label === "string" && label.trim() && !label.includes("undefined")
      ? label.trim()
      : "Escribiendo...";

  const banner =
    document.getElementById("chatTypingBanner") ||
    chatPanel?.querySelector(".chat-typing-banner") ||
    null;

  if (banner) {
    banner.classList.toggle("active", active);
    banner.setAttribute("aria-hidden", String(!active));
    const textEl = banner.querySelector("[data-typing-text], .typing-text, span:first-child") || banner;
    if (textEl && !textEl.classList?.contains("typing-dots")) {
      textEl.textContent = safeLabel;
    }
  }

  if (window.shalomChatUI?.setTyping) {
    window.shalomChatUI.setTyping(active, safeLabel);
  }
  window.dispatchEvent(new CustomEvent("chat:typing", { detail: { typing: active, label: safeLabel } }));
}

function emitChatUnread(detail) {
  if (typeof detail?.count === "number") {
    window.shalomChatUI?.setUnread?.(detail.count);
  } else if (detail?.increment) {
    window.shalomChatUI?.incrementUnread?.(detail.increment);
  } else if (detail?.clear) {
    window.shalomChatUI?.clearUnread?.();
  }
  window.dispatchEvent(new CustomEvent("chat:unread", { detail }));
}

function getSeenStorageKey(alumnoUid) {
  if (!currentUser || !alumnoUid) return null;
  return `shalom_chat_seen_${currentUser.uid}_${alumnoUid}`;
}

function markThreadAsSeen(count) {
  const key = getSeenStorageKey(activeChatAlumnoUid);
  if (key) {
    localStorage.setItem(key, String(Math.max(0, Number(count) || 0)));
  }
  emitChatUnread({ count: 0, clear: true });
}

async function setTypingFlagInCloud(isTyping) {
  if (!currentUser || !activeChatAlumnoUid) return;
  const flag = Boolean(isTyping);
  if (flag === lastSentTypingState) return;
  lastSentTypingState = flag;

  const field = isProf ? "typingProfesor" : "typingAlumno";
  const tsField = isProf ? "typingProfesorAt" : "typingAlumnoAt";
  try {
    await setDoc(
      doc(db, "chats_directos", activeChatAlumnoUid),
      {
        [field]: flag,
        [tsField]: serverTimestamp()
      },
      { merge: true }
    );
  } catch {}
}

function scheduleTypingStop() {
  if (typingDebounceTimer) clearTimeout(typingDebounceTimer);
  typingDebounceTimer = setTimeout(() => {
    setTypingFlagInCloud(false);
  }, 1400);
}

function getPresenceInfo(docData) {
  if (!docData) return { online: false, label: "Desconectado" };
  const isFlagOnline = Boolean(docData.isOnline);
  const ts = docData.lastSeenAt;
  const lastMs = ts && typeof ts.toMillis === "function"
    ? ts.toMillis()
    : (typeof ts === "number" ? ts : 0);

  const diffMs = Date.now() - lastMs;
  if (isFlagOnline && lastMs && diffMs < 120_000) {
    return { online: true, label: "En línea" };
  }
  if (!lastMs) return { online: false, label: "Desconectado" };
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return { online: false, label: `Visto hace ${mins} min` };
  const hours = Math.floor(mins / 60);
  if (hours < 24) return { online: false, label: `Visto hace ${hours} h` };
  return { online: false, label: "Desconectado" };
}

async function touchPresence(online = true) {
  if (!currentUser) return;
  try {
    await setDoc(
      doc(db, "progreso_alumnos", currentUser.uid),
      {
        isOnline: Boolean(online),
        lastSeenAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch {}
}

function startPresenceHeartbeat() {
  stopPresenceHeartbeat();
  touchPresence(true);
  presenceTimer = setInterval(() => {
    if (document.visibilityState === "visible" && currentUser) {
      touchPresence(true);
    }
  }, 45_000);
}

function stopPresenceHeartbeat() {
  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
}

document.addEventListener("visibilitychange", () => {
  if (!currentUser) return;
  touchPresence(document.visibilityState === "visible");
  if (document.visibilityState === "visible" && chatPanelOpen) {
    markThreadAsSeen(lastChatMsgCount);
  }
});

window.addEventListener("beforeunload", () => {
  if (currentUser) {
    setTypingFlagInCloud(false);
    touchPresence(false);
  }
});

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

function isTemarioTabActive() {
  const temarioSection = document.getElementById("temario");
  if (temarioSection?.classList.contains("active")) return true;
  const navBtn = document.querySelector('#nav button[data-tab="temario"]');
  return Boolean(navBtn?.classList.contains("active"));
}

function isChatSectionActive() {
  const chatSection = document.getElementById("chat");
  if (chatSection?.classList.contains("active")) return true;
  const navBtn = document.querySelector('#nav button[data-tab="chat"]');
  return Boolean(navBtn?.classList.contains("active"));
}

function getChatSectionMount() {
  const chatSection = document.getElementById("chat");
  if (!chatSection) return null;
  return (
    document.getElementById("chatSectionMount") ||
    chatSection.querySelector("[data-chat-mount], .chat-embed-slot, .chat-container") ||
    chatSection
  );
}

function ensureChatGuestNotice() {
  const mount = getChatSectionMount();
  if (!mount) return;
  let notice = document.getElementById("chatGuestNotice");
  if (currentUser) {
    notice?.remove();
    return;
  }
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "chatGuestNotice";
    notice.className = "hero-card";
    notice.style.marginTop = ".75rem";
    notice.innerHTML = `
      <p style="margin:0 0 .65rem;color:var(--muted)">Inicia sesión en <strong>Temario</strong> o <strong>Perfil</strong> para abrir tu chat privado.</p>
      <button class="btn btn-dark" type="button" data-jump="temario">Ir a iniciar sesión</button>
    `;
    mount.appendChild(notice);
  }
}

function mountChatPanelForCurrentTab() {
  if (!chatPanel) return;
  const inChat = isChatSectionActive();
  const mount = getChatSectionMount();

  if (inChat && mount) {
    if (chatPanel.parentElement !== mount) {
      mount.appendChild(chatPanel);
    }
    chatPanel.classList.add("embedded");
  } else {
    chatPanel.classList.remove("embedded");
    if (chatOriginalParent && chatPanel.parentElement !== chatOriginalParent) {
      if (chatOriginalNextSibling && chatOriginalNextSibling.parentNode === chatOriginalParent) {
        chatOriginalParent.insertBefore(chatPanel, chatOriginalNextSibling);
      } else {
        chatOriginalParent.appendChild(chatPanel);
      }
    }
  }
}

function resolveDefaultChatUid() {
  if (!currentUser) return null;
  if (!isProf) return currentUser.uid;
  const alumnos = ALUMNOS_PROGRESO.filter(a => a.id !== PROF_UID);
  if (activeChatAlumnoUid && alumnos.some(a => a.id === activeChatAlumnoUid)) {
    return activeChatAlumnoUid;
  }
  if (chatAlumnoSelect?.value) return chatAlumnoSelect.value;
  return alumnos[0]?.id || null;
}

function emitChatAvailability(available) {
  const ok = Boolean(available);
  if (typeof window.shalomSetChatAvailable === "function") {
    window.shalomSetChatAvailable(ok);
    return;
  }
  window.shalomChatAvailable = ok;
  window.dispatchEvent(
    new CustomEvent("chat:availability", { detail: { available: ok } })
  );
}

function clearChatListener() {
  if (unsubChat) {
    unsubChat();
    unsubChat = null;
  }
  if (unsubChatMeta) {
    unsubChatMeta();
    unsubChatMeta = null;
  }
  emitChatTyping(false);
}

function setChatStatus(msg, color = "var(--muted)") {
  if (!chatStatus) return;
  chatStatus.style.color = color;
  chatStatus.textContent = msg;
}

function updateChatPresenceUI() {
  if (!chatPresenceDot || !chatPresenceText) return;
  const targetUid = isProf ? activeChatAlumnoUid : PROF_UID;
  const targetDoc = ALUMNOS_PROGRESO.find(a => a.id === targetUid);
  const info = getPresenceInfo(targetDoc);
  chatPresenceDot.classList.toggle("online", info.online);
  chatPresenceText.textContent = info.label;
  syncChatAvatars();
}

function subscribeChatMeta(alumnoUid) {
  if (unsubChatMeta) {
    unsubChatMeta();
    unsubChatMeta = null;
  }
  if (!currentUser || !alumnoUid) {
    emitChatTyping(false);
    return;
  }

  const metaRef = doc(db, "chats_directos", alumnoUid);
  unsubChatMeta = onSnapshot(
    metaRef,
    snap => {
      if (!snap.exists()) {
        emitChatTyping(false);
        return;
      }
      const data = snap.data();
      const otherTyping = isProf ? Boolean(data.typingAlumno) : Boolean(data.typingProfesor);
      const ts = isProf ? data.typingAlumnoAt : data.typingProfesorAt;
      const tsMs = ts && typeof ts.toMillis === "function" ? ts.toMillis() : 0;
      const fresh = !tsMs || (Math.abs(Date.now() - tsMs) < 25_000);

      if (otherTyping && fresh) {
        const alumnoDoc = ALUMNOS_PROGRESO.find(a => a.id === alumnoUid);
        const otherName = isProf
          ? (alumnoDoc?.nombre || alumnoDoc?.email || "Alumno")
          : "Profesor";
        emitChatTyping(true, `${otherName} está escribiendo...`);
      } else {
        emitChatTyping(false);
      }
    },
    err => {
      console.warn("Error en typing listener:", err?.code || err);
      emitChatTyping(false);
    }
  );
}

function subscribeChatThread(alumnoUid) {
  clearChatListener();
  activeChatAlumnoUid = alumnoUid || null;
  lastSentTypingState = false;
  lastChatMsgCount = 0;
  setChatStatus("");
  updateChatPresenceUI();

  if (!currentUser || !activeChatAlumnoUid) {
    if (chatMessagesList) {
      chatMessagesList.innerHTML = "";
      window.shalomChatUI?.refreshEmpty?.();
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

  subscribeChatMeta(activeChatAlumnoUid);

  const msgsCol = collection(db, "chats_directos", activeChatAlumnoUid, "mensajes");
  const qMsgs = query(msgsCol, orderBy("createdAt", "asc"));

  unsubChat = onSnapshot(
    qMsgs,
    snap => {
      if (!chatMessagesList) return;
      const totalDocs = snap.size;
      lastChatMsgCount = totalDocs;

      if (snap.empty) {
        chatMessagesList.innerHTML = "";
        window.shalomChatUI?.refreshEmpty?.();
        emitChatUnread({ count: 0, clear: true });
        return;
      }

      const myPhoto = safePhotoData(currentProfile.photoData) || safeImageUrl(currentUser.photoURL || "");
      const myName = currentProfile.nombre || currentUser.email || (isProf ? "Profesor" : "Alumno");
      const profDoc = ALUMNOS_PROGRESO.find(a => a.id === PROF_UID);
      const profPhoto = safePhotoData(profDoc?.photoData || "");
      const alumnoDoc = ALUMNOS_PROGRESO.find(a => a.id === activeChatAlumnoUid);
      const alumnoPhoto = safePhotoData(alumnoDoc?.photoData || "");

      chatMessagesList.innerHTML = snap.docs
        .map(d => {
          const m = d.data();
          const esMio = m.senderUid === currentUser.uid;
          const autor = m.senderRole === "profesor" ? "Profesor" : "Alumno";
          const avatarPhoto = esMio
            ? myPhoto
            : (m.senderRole === "profesor" ? profPhoto : alumnoPhoto);
          const avatarLabel = esMio ? myName : autor;
          const avatarHtml = avatarPhoto
            ? `<img class="chat-msg-avatar" src="${escapeHtml(avatarPhoto)}" alt="${escapeHtml(avatarLabel)}" loading="lazy" />`
            : `<span class="chat-msg-avatar chat-msg-avatar-fallback">${escapeHtml(getInitials(avatarLabel))}</span>`;

          return `
            <div class="chat-msg ${esMio ? "mine" : ""}">
              ${avatarHtml}
              <div class="chat-msg-bubble">
                <div class="chat-msg-meta">${escapeHtml(autor)}</div>
                <div class="chat-msg-text">${escapeHtml(m.text || "")}</div>
              </div>
            </div>
          `;
        })
        .join("");

      window.shalomChatUI?.refreshEmpty?.();
      chatMessagesList.scrollTop = chatMessagesList.scrollHeight;

      const seenKey = getSeenStorageKey(activeChatAlumnoUid);
      const seenCount = seenKey ? Number(localStorage.getItem(seenKey) || 0) : 0;

      if (chatPanelOpen && document.visibilityState === "visible") {
        markThreadAsSeen(totalDocs);
      } else {
        const incomingFromOther = snap.docs.filter(d => d.data()?.senderUid !== currentUser.uid).length;
        const unread = Math.max(0, totalDocs - seenCount);
        if (unread > 0 && incomingFromOther > 0) {
          emitChatUnread({ count: unread });
        }
      }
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
    updateChatPresenceUI();
    return;
  }

  const alumnos = ALUMNOS_PROGRESO.filter(a => a.id !== PROF_UID);
  chatAlumnoSelect.style.display = "block";

  const prevValue = activeChatAlumnoUid;
  chatAlumnoSelect.innerHTML = alumnos.length
    ? alumnos
        .map(a => {
          const info = getPresenceInfo(a);
          const dot = info.online ? "●" : "○";
          const label = a.nombre || a.email || a.id;
          return `<option value="${escapeHtml(a.id)}">${dot} ${escapeHtml(label)}</option>`;
        })
        .join("")
    : `<option value="">Sin alumnos registrados</option>`;

  const nextUid = prevValue && alumnos.some(a => a.id === prevValue)
    ? prevValue
    : (alumnos[0]?.id || null);

  if (nextUid) chatAlumnoSelect.value = nextUid;
  updateChatPresenceUI();

  if (chatPanelOpen && (isTemarioTabActive() || isChatSectionActive()) && nextUid && (nextUid !== activeChatAlumnoUid || !unsubChat)) {
    subscribeChatThread(nextUid);
  }
}

function setChatPanelOpen(open) {
  const canOpen = Boolean(open && currentUser && (isTemarioTabActive() || isChatSectionActive()));
  chatPanelOpen = canOpen;

  mountChatPanelForCurrentTab();

  if (chatPanel) {
    chatPanel.classList.toggle("open", canOpen);
    chatPanel.setAttribute("aria-hidden", String(!canOpen));
  }
  if (chatFab) {
    chatFab.setAttribute("aria-expanded", String(canOpen));
  }

  if (canOpen) {
    markThreadAsSeen(lastChatMsgCount);
    const targetUid = resolveDefaultChatUid();
    if (isProf) {
      renderChatSelector();
      subscribeChatThread(targetUid);
    } else {
      subscribeChatThread(currentUser.uid);
    }
    setTimeout(() => chatMessageInput?.focus(), 60);
  } else {
    setTypingFlagInCloud(false);
    clearChatListener();
  }
}

function syncChatVisibility() {
  const available = Boolean(currentUser);
  emitChatAvailability(available);

  const inTemario = isTemarioTabActive();
  const inChatSection = isChatSectionActive();

  if (inChatSection) {
    ensureChatGuestNotice();
  } else {
    document.getElementById("chatGuestNotice")?.remove();
  }

  if (!available) {
    if (chatFab) chatFab.style.display = "none";
    setChatPanelOpen(false);
    activeChatAlumnoUid = null;
    emitChatUnread({ count: 0, clear: true });
    syncChatAvatars();
    return;
  }

  mountChatPanelForCurrentTab();

  if (chatFab) {
    chatFab.style.display = inTemario ? "inline-flex" : "none";
  }

  if (isProf) {
    renderChatSelector();
  } else if (chatAlumnoSelect) {
    chatAlumnoSelect.style.display = "none";
    updateChatPresenceUI();
  }

  syncChatAvatars();

  if (inChatSection) {
    chatPanelOpen = true;
    if (chatPanel) {
      chatPanel.classList.add("open", "embedded");
      chatPanel.setAttribute("aria-hidden", "false");
    }
    markThreadAsSeen(lastChatMsgCount);
    const targetUid = resolveDefaultChatUid();
    if (targetUid && (targetUid !== activeChatAlumnoUid || !unsubChat)) {
      subscribeChatThread(targetUid);
    } else if (!targetUid && chatMessagesList) {
      chatMessagesList.innerHTML = `<div class="chat-msg-text" style="color:var(--muted)">Esperando alumnos registrados...</div>`;
    }
    return;
  }

  if (!inTemario) {
    setChatPanelOpen(false);
  } else if (chatPanelOpen) {
    const targetUid = resolveDefaultChatUid();
    if (targetUid && (targetUid !== activeChatAlumnoUid || !unsubChat)) {
      subscribeChatThread(targetUid);
    }
  }
}

window.syncChatVisibility = syncChatVisibility;
window.openChatSection = function() {
  if (!currentUser) return;
  mountChatPanelForCurrentTab();
  setChatPanelOpen(true);
  const targetUid = resolveDefaultChatUid();
  if (targetUid) subscribeChatThread(targetUid);
};

window.shalomLiveChat = {
  onTabChange() {
    syncChatVisibility();
    syncBrandAndNavAvatars();
  },
  open() {
    window.openChatSection();
  }
};

chatClearBtn?.addEventListener("click", async () => {
  if (!currentUser || !activeChatAlumnoUid) return;
  if (!confirm("¿Vaciar todos los mensajes de este chat?")) return;

  chatClearBtn.disabled = true;
  setChatStatus("Vaciando mensajes...");

  try {
    const msgsCol = collection(db, "chats_directos", activeChatAlumnoUid, "mensajes");
    const snap = await getDocs(msgsCol);
    if (snap.empty) {
      setChatStatus("El chat ya está vacío.");
      return;
    }
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    markThreadAsSeen(0);
    setChatStatus("Chat vaciado.", "var(--emerald)");
  } catch (err) {
    setChatStatus(`No se pudo vaciar (${err?.code || "firestore"}).`, "#b91c1c");
  } finally {
    chatClearBtn.disabled = false;
  }
});

document.addEventListener("click", e => {
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (target.closest("#nav button[data-tab], [data-jump], #mobileBottomNav button[data-mobile-tab], #mobileMoreSheet button[data-mobile-tab]")) {
    requestAnimationFrame(() => {
      syncChatVisibility();
      syncBrandAndNavAvatars();
    });
    setTimeout(() => {
      syncChatVisibility();
      syncBrandAndNavAvatars();
    }, 80);
  }
});

function syncQuizBankToUI() {
  const grouped = { piano: [], guitarra: [], bajo: [] };
  QUIZ_DOCS.forEach(d => {
    const inst = d.instrumento;
    if (grouped[inst] && Array.isArray(d.opciones) && d.opciones.length === 3) {
      grouped[inst].push([d.pregunta, d.opciones, Number(d.correcta || 0)]);
    }
  });
  if (typeof window.SHALOM_SET_QUIZ_BANK === "function") {
    window.SHALOM_SET_QUIZ_BANK(grouped);
  }
  renderQuizEditorList();
}

function resetQuizEditorForm() {
  editQuizId = null;
  if (qeText) qeText.value = "";
  if (qeOpt0) qeOpt0.value = "";
  if (qeOpt1) qeOpt1.value = "";
  if (qeOpt2) qeOpt2.value = "";
  if (qeAns) qeAns.value = "0";
  if (qeSubmitBtn) qeSubmitBtn.textContent = "Añadir pregunta";
  if (qeCancelBtn) qeCancelBtn.style.display = "none";
}

function renderQuizEditorList() {
  if (!quizProfEditor) return;
  quizProfEditor.style.display = isProf ? "flex" : "none";
  if (!isProf || !quizEditList) return;

  const inst = qeInst?.value || currentQuizEditorInst || "piano";
  const labelMap = { piano: "Piano", guitarra: "Guitarra", bajo: "Bajo" };
  if (qeFilterLabel) qeFilterLabel.textContent = labelMap[inst] || inst;

  const items = QUIZ_DOCS.filter(d => d.instrumento === inst);
  if (qeCount) qeCount.textContent = `${items.length} ${items.length === 1 ? "pregunta" : "preguntas"}`;

  if (!items.length) {
    quizEditList.innerHTML = `<div style="color:var(--muted);font-size:.88rem;padding:.4rem 0">Aún no hay preguntas personalizadas en Firestore para ${escapeHtml(labelMap[inst])}. Se usa el banco base.</div>`;
    return;
  }

  quizEditList.innerHTML = items.map(item => {
    const opts = Array.isArray(item.opciones) ? item.opciones : [];
    const ansIdx = Number(item.correcta || 0);
    const ansLabel = ["A", "B", "C"][ansIdx] || "A";
    return `
      <div class="quiz-edit-item">
        <div class="quiz-edit-item-body">
          <strong>${escapeHtml(item.pregunta)}</strong>
          <div class="quiz-edit-item-meta">
            ${opts.map((o, i) => `<span class="${i === ansIdx ? "ok" : ""}">${["A", "B", "C"][i]}: ${escapeHtml(o)}</span>`).join("")}
            <span class="badge-ans">Correcta: ${ansLabel}</span>
          </div>
        </div>
        <div class="quiz-edit-item-actions">
          <button class="btn btn-ghost" type="button" data-qe-edit="${escapeHtml(item.id)}">Editar</button>
          <button class="btn btn-ghost" type="button" data-qe-del="${escapeHtml(item.id)}">Borrar</button>
        </div>
      </div>
    `;
  }).join("");

  quizEditList.querySelectorAll("[data-qe-edit]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-qe-edit");
      const item = QUIZ_DOCS.find(x => x.id === id);
      if (!item) return;
      editQuizId = item.id;
      if (qeInst) qeInst.value = item.instrumento;
      if (qeText) qeText.value = item.pregunta || "";
      if (qeOpt0) qeOpt0.value = item.opciones?.[0] || "";
      if (qeOpt1) qeOpt1.value = item.opciones?.[1] || "";
      if (qeOpt2) qeOpt2.value = item.opciones?.[2] || "";
      if (qeAns) qeAns.value = String(item.correcta ?? 0);
      if (qeSubmitBtn) qeSubmitBtn.textContent = "Guardar cambios";
      if (qeCancelBtn) qeCancelBtn.style.display = "inline-block";
      quizEditForm?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  quizEditList.querySelectorAll("[data-qe-del]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-qe-del");
      if (!id || !confirm("¿Eliminar esta pregunta del quiz?")) return;
      try {
        await deleteDoc(doc(db, "quiz_preguntas", id));
        if (editQuizId === id) resetQuizEditorForm();
        if (qeStatus) {
          qeStatus.style.color = "var(--emerald)";
          qeStatus.textContent = "Pregunta eliminada.";
        }
      } catch (err) {
        if (qeStatus) {
          qeStatus.style.color = "#b91c1c";
          qeStatus.textContent = `Error al borrar (${err?.code || "firestore"}).`;
        }
      }
    });
  });
}

window.onQuizInstrumentChange = function(inst) {
  currentQuizEditorInst = inst;
  if (qeInst && !editQuizId) qeInst.value = inst;
  renderQuizEditorList();
};

qeInst?.addEventListener("change", () => {
  currentQuizEditorInst = qeInst.value;
  renderQuizEditorList();
});

qeCancelBtn?.addEventListener("click", resetQuizEditorForm);

quizEditForm?.addEventListener("keydown", e => e.stopPropagation());
quizEditForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!isProf) return;

  const payload = {
    instrumento: qeInst?.value || "piano",
    pregunta: (qeText?.value || "").trim(),
    opciones: [
      (qeOpt0?.value || "").trim(),
      (qeOpt1?.value || "").trim(),
      (qeOpt2?.value || "").trim()
    ],
    correcta: Number(qeAns?.value || 0),
    updatedAt: serverTimestamp()
  };

  if (!payload.pregunta || payload.opciones.some(o => !o)) return;

  if (qeSubmitBtn) qeSubmitBtn.disabled = true;
  if (qeStatus) qeStatus.textContent = "Guardando...";

  try {
    if (editQuizId) {
      await updateDoc(doc(db, "quiz_preguntas", editQuizId), payload);
      if (qeStatus) {
        qeStatus.style.color = "var(--emerald)";
        qeStatus.textContent = "Pregunta actualizada en tiempo real.";
      }
    } else {
      await addDoc(quizCol, { ...payload, createdAt: Date.now() });
      if (qeStatus) {
        qeStatus.style.color = "var(--emerald)";
        qeStatus.textContent = "Pregunta añadida al quiz.";
      }
    }
    resetQuizEditorForm();
  } catch (err) {
    if (qeStatus) {
      qeStatus.style.color = "#b91c1c";
      qeStatus.textContent = `No se pudo guardar (${err?.code || "firestore"}).`;
    }
  } finally {
    if (qeSubmitBtn) qeSubmitBtn.disabled = false;
  }
});

quizSeedBtn?.addEventListener("click", async () => {
  if (!isProf) return;
  if (QUIZ_DOCS.length > 0 && !confirm("Ya hay preguntas guardadas en Firestore. ¿Agregar de todos modos el banco base?")) return;
  const base = window.SHALOM_DEFAULT_QB;
  if (!base) return;

  quizSeedBtn.disabled = true;
  if (qeStatus) qeStatus.textContent = "Importando banco base...";
  try {
    const batch = writeBatch(db);
    let idx = 0;
    ["piano", "guitarra", "bajo"].forEach(inst => {
      (base[inst] || []).forEach(([pregunta, opciones, correcta]) => {
        const ref = doc(quizCol);
        batch.set(ref, {
          instrumento: inst,
          pregunta,
          opciones,
          correcta,
          createdAt: Date.now() + idx++
        });
      });
    });
    await batch.commit();
    if (qeStatus) {
      qeStatus.style.color = "var(--emerald)";
      qeStatus.textContent = "Banco base cargado en Firestore.";
    }
  } catch (err) {
    if (qeStatus) {
      qeStatus.style.color = "#b91c1c";
      qeStatus.textContent = `Error al importar (${err?.code || "firestore"}).`;
    }
  } finally {
    quizSeedBtn.disabled = false;
  }
});

const qQuizAll = query(quizCol, orderBy("createdAt", "asc"));
onSnapshot(
  qQuizAll,
  snap => {
    QUIZ_DOCS = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    syncQuizBankToUI();
  },
  err => {
    console.warn("No se pudo leer quiz_preguntas (se usa el banco local):", err?.code || err);
  }
);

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

function renderCroppedAvatarDataUrl(img, { x = 50, y = 25, zoom = 100 }, size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tu navegador no soporta canvas.");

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

temaForm?.addEventListener("keydown", e => e.stopPropagation());
profLoginForm?.addEventListener("keydown", e => e.stopPropagation());
alumnoLoginForm?.addEventListener("keydown", e => e.stopPropagation());
perfilForm?.addEventListener("keydown", e => e.stopPropagation());
profAlumnoForm?.addEventListener("keydown", e => e.stopPropagation());
deleteAccountForm?.addEventListener("keydown", e => e.stopPropagation());
chatSendForm?.addEventListener("keydown", e => e.stopPropagation());

perfilGearBtn?.addEventListener("click", () => {
  if (!currentUser) return;
  setPerfilConfigOpen(!configPanelOpen);
  if (configPanelOpen) {
    perfilConfigPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

perfilConfigCloseBtn?.addEventListener("click", () => setPerfilConfigOpen(false));
configLogoutBtn?.addEventListener("click", () => {
  setTypingFlagInCloud(false);
  signOut(auth);
});

chatFab?.addEventListener("click", () => {
  if (!currentUser) return;
  setChatPanelOpen(!chatPanelOpen);
});

chatClose?.addEventListener("click", () => setChatPanelOpen(false));

chatAlumnoSelect?.addEventListener("change", () => {
  if (chatPanelOpen || isChatSectionActive()) {
    subscribeChatThread(chatAlumnoSelect.value || null);
  } else {
    activeChatAlumnoUid = chatAlumnoSelect.value || null;
    updateChatPresenceUI();
  }
});

chatMessageInput?.addEventListener("input", () => {
  if (!currentUser || !activeChatAlumnoUid) return;
  const hasText = Boolean((chatMessageInput.value || "").trim());
  if (hasText) {
    setTypingFlagInCloud(true);
    scheduleTypingStop();
  } else {
    if (typingDebounceTimer) clearTimeout(typingDebounceTimer);
    setTypingFlagInCloud(false);
  }
});

chatSendForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser || !activeChatAlumnoUid) return;

  const text = (chatMessageInput?.value || "").trim();
  if (!text) return;

  if (chatSendBtn) chatSendBtn.disabled = true;
  setChatStatus("");
  if (typingDebounceTimer) clearTimeout(typingDebounceTimer);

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
    await setTypingFlagInCloud(false);
  } catch (err) {
    setChatStatus(`No se pudo enviar (${err?.code || "firestore"}).`, "#b91c1c");
  } finally {
    if (chatSendBtn) chatSendBtn.disabled = false;
  }
});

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
  syncBrandAndNavAvatars();
  syncChatAvatars();
}

function getMusicalRank(pct = 0, esProfe = false) {
  if (esProfe) return "GUÍA";
  if (pct >= 90) return "MAESTRO";
  if (pct >= 60) return "SOLISTA";
  if (pct >= 25) return "ACORDE";
  return "SEMILLA";
}

function toggleKudoCompanero(uid, nombre) {
  if (!uid) return;
  if (KUDOS_SENT.includes(uid)) {
    KUDOS_SENT = KUDOS_SENT.filter(id => id !== uid);
    window.shalomTemarioUI?.showToast?.(`Reacción retirada de ${nombre}`);
  } else {
    KUDOS_SENT.push(uid);
    window.shalomTemarioUI?.showToast?.(`Pulse enviado a ${nombre}`);
  }
  localStorage.setItem(KUDOS_KEY, JSON.stringify(KUDOS_SENT));
  renderComunidadPerfiles();
  renderPerfilUI();
}

function abrirChatConMiembro(uid) {
  if (!currentUser || !uid) return;
  // Regla estricta: solo chat 1 a 1 Alumno <-> Profesor
  if (!isProf && uid !== PROF_UID) return;
  if (isProf && uid !== PROF_UID && chatAlumnoSelect) {
    activeChatAlumnoUid = uid;
    chatAlumnoSelect.value = uid;
  }
  document.querySelector('#nav button[data-tab="chat"]')?.click();
  setTimeout(() => window.openChatSection?.(), 70);
}

function renderPerfilUI() {
  if (!perfilGuestMsg || !perfilContent) return;

  syncPerfilConfigVisibility();
  syncBrandAndNavAvatars();
  syncChatAvatars();

  if (!currentUser) {
    perfilGuestMsg.style.display = "grid";
    perfilContent.style.display = "none";
    if (miPerfilHeroCard) miPerfilHeroCard.innerHTML = "";
    return;
  }

  perfilGuestMsg.style.display = "none";
  perfilContent.style.display = "block";

  if (perfilEmail) perfilEmail.value = currentUser.email || "";
  if (perfilNombre) perfilNombre.value = currentProfile.nombre || "";
  if (perfilInstrumento) perfilInstrumento.value = currentProfile.instrumentoPrincipal || "Piano";
  if (perfilNivel) perfilNivel.value = currentProfile.nivel || "Principiante";
  if (perfilMeta) perfilMeta.value = currentProfile.metaSemanal || "";

  syncCropSlidersUI();
  renderAvatarPreview();

  const { done, total, pct } = getProgressStats();
  const rank = getMusicalRank(pct, isProf);
  const nombre = currentProfile.nombre || (isProf ? "Profesor Shalom" : (currentUser.email ? currentUser.email.split("@")[0] : "Alumno"));
  const photo = safePhotoData(currentProfile.photoData);
  const avatarHtml = photo
    ? `<img class="perfil-card-avatar" src="${escapeHtml(photo)}" alt="${escapeHtml(nombre)}" />`
    : `<div class="perfil-card-avatar-fallback">${escapeHtml(getInitials(nombre))}</div>`;

  const rolTexto = isProf
    ? "Profesor · Estudio Shalom"
    : `${currentProfile.instrumentoPrincipal || "Piano"} · ${currentProfile.nivel || "Principiante"}`;
  const bioTexto = currentProfile.metaSemanal
    ? `Meta: ${currentProfile.metaSemanal}`
    : (isProf ? "Guía de teoría, armonía y práctica instrumental." : "En camino a dominar su instrumento.");

  const skills = Array.isArray(currentProfile.habilidadesProfe) ? currentProfile.habilidadesProfe : [];
  const baseTags = isProf
    ? ["Piano", "Guitarra", "Bajo"]
    : [currentProfile.instrumentoPrincipal || "Piano", currentProfile.nivel || "Principiante"];

  const tagsHtml = [
    ...baseTags.map(t => `<span class="perfil-tag">${escapeHtml(t)}</span>`),
    ...skills.map(s => `<span class="perfil-tag skill-profe">★ ${escapeHtml(s)}</span>`)
  ].join("");

  const notaHtml = currentProfile.notaProfesor
    ? `<div class="perfil-card-nota-profe"><strong>Nota del profesor:</strong> ${escapeHtml(currentProfile.notaProfesor)}</div>`
    : "";

  const resumeTema = ultimoTema?.id ? TEMARIO_DATA.find(t => t.id === ultimoTema.id) : null;
  const resumeBtnHtml = resumeTema
    ? `<button class="tech-btn tech-btn-ghost" type="button" id="resumeTemaFromPerfilBtn">Retomar · ${escapeHtml(resumeTema.titulo)}</button>`
    : "";

  const chatBtnHtml = !isProf
    ? `<button class="tech-btn tech-btn-cyan" type="button" id="chatProfeFromPerfilBtn">Chat con profesor</button>`
    : "";

  if (miPerfilHeroCard) {
    miPerfilHeroCard.innerHTML = `
      <article class="perfil-card-pro es-yo mi-perfil-hero tech-hud">
        <div class="perfil-card-banner ${isProf ? "es-profe" : ""}">
          <span class="perfil-card-pill">ID · ${isProf ? "DOCENTE" : "ALUMNO"}</span>
          <span class="perfil-card-pill">${escapeHtml(rank)} · ${isProf ? "LIVE" : `${pct}%`}</span>
        </div>
        <div class="perfil-card-avatar-wrap">${avatarHtml}</div>
        <div class="perfil-card-body">
          <h3 class="perfil-card-nombre">${escapeHtml(nombre)}</h3>
          <span class="perfil-presence online">
            <span class="presence-dot online"></span>
            En línea
          </span>
          <div class="perfil-card-rol">${escapeHtml(rolTexto)}</div>
          <div class="perfil-card-correo">${escapeHtml(currentUser.email || "")}</div>
          <p class="perfil-card-bio">${escapeHtml(bioTexto)}</p>
          <div class="perfil-kpis">
            <div class="perfil-kpi"><strong>${done}/${total}</strong><span>Temas</span></div>
            <div class="perfil-kpi"><strong>${skills.length}</strong><span>Skills</span></div>
            <div class="perfil-kpi"><strong>${KUDOS_SENT.length}</strong><span>Pulses</span></div>
          </div>
          <div class="perfil-card-tags">${tagsHtml}</div>
          ${notaHtml}
          <div class="mi-perfil-progress">
            <div class="mi-perfil-progress-top">
              <span>Telemetría del temario</span>
              <strong>${done} / ${total} (${pct}%)</strong>
            </div>
            <div class="tp-track" style="background:#e2e8f0">
              <div class="tp-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="perfil-card-actions">
            <button class="tech-btn tech-btn-dark" type="button" id="openConfigFromCardBtn">Configurar perfil</button>
            ${chatBtnHtml}
            ${resumeBtnHtml}
          </div>
        </div>
      </article>
    `;

    document.getElementById("openConfigFromCardBtn")?.addEventListener("click", () => {
      setPerfilConfigOpen(true);
      perfilConfigPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    document.getElementById("chatProfeFromPerfilBtn")?.addEventListener("click", () => {
      abrirChatConMiembro(PROF_UID);
    });

    document.getElementById("resumeTemaFromPerfilBtn")?.addEventListener("click", () => {
      if (!resumeTema) return;
      document.querySelector('#nav button[data-tab="temario"]')?.click();
      setTimeout(() => openTemaById(resumeTema.id, { scroll: true }), 70);
    });
  }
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
        isOnline: true,
        lastSeenAt: serverTimestamp(),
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
  if (chatPanelOpen && !isChatSectionActive()) {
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

function renderComunidadPerfiles() {
  if (!comunidadPerfilBox || !comunidadList || !comunidadCount) return;

  if (!currentUser) {
    comunidadPerfilBox.style.display = "none";
    return;
  }

  comunidadPerfilBox.style.display = "flex";
  const totalActual = TEMARIO_DATA.length;

  let toolbar = document.getElementById("comunidadFilterBar");
  if (!toolbar) {
    toolbar = document.createElement("div");
    toolbar.id = "comunidadFilterBar";
    toolbar.className = "comunidad-toolbar";
    comunidadList.parentElement?.insertBefore(toolbar, comunidadList);
  }

  const instOptions = ["todos", "Piano", "Guitarra", "Bajo"];
  toolbar.innerHTML = `
    <div class="comunidad-pills">
      ${instOptions.map(inst => `
        <button type="button" class="comunidad-pill-btn ${comunidadFiltroInst === inst ? "active" : ""}" data-inst-filter="${inst}">
          ${inst === "todos" ? "TODOS" : inst.toUpperCase()}
        </button>
      `).join("")}
    </div>
    <button type="button" class="comunidad-pill-btn online-toggle ${comunidadSoloOnline ? "active" : ""}" id="comunidadOnlineToggle">
      <span class="presence-dot online"></span>
      ONLINE
    </button>
  `;

  toolbar.querySelectorAll("[data-inst-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      comunidadFiltroInst = btn.getAttribute("data-inst-filter") || "todos";
      renderComunidadPerfiles();
    });
  });

  toolbar.querySelector("#comunidadOnlineToggle")?.addEventListener("click", () => {
    comunidadSoloOnline = !comunidadSoloOnline;
    renderComunidadPerfiles();
  });

  const miembros = [...ALUMNOS_PROGRESO]
    .filter(m => {
      const esProfe = m.id === PROF_UID;
      const presence = getPresenceInfo(m);
      if (comunidadSoloOnline && !presence.online) return false;
      if (comunidadFiltroInst !== "todos" && !esProfe) {
        const inst = (m.instrumentoPrincipal || "").toLowerCase();
        if (inst !== comunidadFiltroInst.toLowerCase()) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.id === PROF_UID) return -1;
      if (b.id === PROF_UID) return 1;
      const aOnline = getPresenceInfo(a).online ? 1 : 0;
      const bOnline = getPresenceInfo(b).online ? 1 : 0;
      if (bOnline !== aOnline) return bOnline - aOnline;
      return (b.pct || 0) - (a.pct || 0);
    });

  const onlineTotal = ALUMNOS_PROGRESO.filter(m => getPresenceInfo(m).online).length;
  comunidadCount.textContent = `${miembros.length} nodos · ${onlineTotal} online`;

  if (!miembros.length) {
    comunidadList.innerHTML = `<div style="color:var(--muted);font-size:.9rem;">Sin perfiles en este filtro.</div>`;
    return;
  }

  comunidadList.innerHTML = miembros
    .map(m => {
      const esProfe = m.id === PROF_UID;
      const esYo = currentUser && m.id === currentUser.uid;
      const presence = getPresenceInfo(m);
      const doneIds = Array.isArray(m.doneIds) ? m.doneIds : [];
      const doneActual = totalActual
        ? TEMARIO_DATA.filter(t => doneIds.includes(t.id)).length
        : (m.doneCount || 0);
      const pctActual = totalActual ? Math.round((doneActual / totalActual) * 100) : (m.pct || 0);
      const rank = getMusicalRank(pctActual, esProfe);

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

      const kudoActive = KUDOS_SENT.includes(m.id);
      const kudoBtn = !esYo
        ? `<button class="tech-btn tech-btn-pulse ${kudoActive ? "active" : ""}" type="button" data-kudo-id="${escapeHtml(m.id)}" data-kudo-name="${escapeHtml(nombre)}">${kudoActive ? "★ Pulse enviado" : "⚡ Enviar pulse"}</button>`
        : "";

      // Regla estricta: Alumno solo chatea con Profesor; Profesor puede chatear con cualquier Alumno.
      const puedeChatear = !esYo && (isProf || esProfe);
      const chatBtn = puedeChatear
        ? `<button class="tech-btn tech-btn-cyan" type="button" data-chat-id="${escapeHtml(m.id)}">Abrir chat 1:1</button>`
        : "";

      const editarBtn = esYo
        ? `<button class="tech-btn tech-btn-dark" type="button" data-editar-yo>Editar perfil</button>`
        : "";

      const profeBtn = isProf && !esProfe
        ? `<button class="tech-btn tech-btn-ghost" type="button" data-habilidades-id="${escapeHtml(m.id)}">Skills</button>`
        : "";

      const meterHtml = !esProfe
        ? `<div class="card-telemetry">
             <div class="card-telemetry-row"><span>SYNC</span><strong>${pctActual}%</strong></div>
             <div class="card-telemetry-track"><div class="card-telemetry-fill" style="width:${pctActual}%"></div></div>
           </div>`
        : "";

      return `
        <article class="perfil-card-pro tech-hud ${esYo ? "es-yo" : ""} ${esProfe ? "es-profe-card" : ""} ${presence.online ? "is-online" : ""}">
          <div class="perfil-card-banner ${esProfe ? "es-profe" : ""}">
            <span class="perfil-card-pill">${esYo ? "YOU" : (esProfe ? "DOCENTE" : rank)}</span>
            <span class="perfil-card-pill">${esProfe ? "CORE" : `${pctActual}%`}</span>
          </div>
          <div class="perfil-card-avatar-wrap">${avatarHtml}</div>
          <div class="perfil-card-body">
            <h3 class="perfil-card-nombre">${escapeHtml(nombre)}</h3>
            <span class="perfil-presence ${presence.online ? "online" : ""}">
              <span class="presence-dot ${presence.online ? "online" : ""}"></span>
              ${escapeHtml(presence.label)}
            </span>
            <div class="perfil-card-rol">${escapeHtml(rolTexto)}</div>
            ${m.email ? `<div class="perfil-card-correo">${escapeHtml(m.email)}</div>` : ""}
            <p class="perfil-card-bio">${escapeHtml(bioTexto)}</p>
            ${meterHtml}
            <div class="perfil-card-tags">${tagsHtml}</div>
            ${notaHtml}
            <div class="perfil-card-actions">${editarBtn}${chatBtn}${kudoBtn}${profeBtn}</div>
          </div>
        </article>
      `;
    })
    .join("");

  comunidadList.querySelector("[data-editar-yo]")?.addEventListener("click", () => {
    setPerfilConfigOpen(true);
    perfilConfigPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  comunidadList.querySelectorAll("[data-chat-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-chat-id");
      if (id) abrirChatConMiembro(id);
    });
  });

  comunidadList.querySelectorAll("[data-kudo-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-kudo-id");
      const nombre = btn.getAttribute("data-kudo-name") || "compañero";
      toggleKudoCompanero(id, nombre);
    });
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
      const presence = getPresenceInfo(al);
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
              <strong style="font-size:.92rem;display:flex;align-items:center;gap:.35rem;">
                <span class="presence-dot ${presence.online ? "online" : ""}"></span>
                ${escapeHtml(displayName)}
              </strong>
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
  if (!currentUser) {
    list.innerHTML = "";
    window.shalomTemarioUI?.clearResume?.();
    return;
  }
  const filter = filterSel?.value || "todos";
  const items = TEMARIO_DATA.filter(t => filter === "todos" || t.modulo === filter);
  list.innerHTML = "";
  syncResumeBanner();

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
    card.dataset.temaId = String(t.id);

    const actionsHtml = isProf
      ? `<div class="tema-actions">
           <button class="btn btn-ghost" type="button" data-link>Enlace</button>
           <button class="btn btn-ghost" type="button" data-edit>Editar</button>
           <button class="btn btn-ghost" type="button" data-del>Borrar</button>
         </div>`
      : `<div class="tema-actions">
           <button class="btn btn-ghost" type="button" data-link>Enlace</button>
         </div>`;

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
      await saveLastTema(t);

      if (currentUser && !isProf) {
        await syncProgressToCloud();
      } else {
        saveDoneLocal();
      }
    });

    card.querySelector(".tema-trigger").addEventListener("click", () => {
      const opening = !card.classList.toggle("open");
      if (opening) saveLastTema(t, { updateHash: true });
    });

    card.querySelector("[data-link]")?.addEventListener("click", () => {
      copyTemaLink(t.id);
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

  if (!pendingHashJumpDone) {
    const hashId = window.shalomTemarioUI?.getHashTemaId?.() || "";
    if (hashId && TEMARIO_DATA.some(t => t.id === hashId)) {
      pendingHashJumpDone = true;
      document.querySelector('#nav button[data-tab="temario"]')?.click();
      setTimeout(() => openTemaById(hashId, { scroll: true }), 80);
    }
  }

  updateProgress();
  renderProfProgress();
  renderComunidadPerfiles();
}

function clearListeners() {
  if (unsubTemario) { unsubTemario(); unsubTemario = null; }
  if (unsubProgreso) { unsubProgreso(); unsubProgreso = null; }
  if (unsubAlumnoDoc) { unsubAlumnoDoc(); unsubAlumnoDoc = null; }
  clearChatListener();
  stopPresenceHeartbeat();
}

onAuthStateChanged(auth, async user => {
  clearListeners();
  activeChatAlumnoUid = null;
  cerrarModalProfesor();
  currentUser = user;
  isProf = Boolean(user && user.uid === PROF_UID);
  const isAlumno = Boolean(user && !isProf);

  if (temarioLockedMsg) temarioLockedMsg.style.display = currentUser ? "none" : "flex";
  if (temarioUnlockedContent) temarioUnlockedContent.style.display = currentUser ? "block" : "none";

  syncPerfilConfigVisibility();
  renderQuizEditorList();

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

  syncBrandAndNavAvatars();
  syncChatAvatars();

  if (temaForm) temaForm.style.display = isProf ? "flex" : "none";
  if (profLoginForm) profLoginForm.style.display = isProf ? "none" : "flex";
  if (profLogout) profLogout.style.display = isProf ? "inline-block" : "none";
  if (profStatus) {
    profStatus.textContent = isProf
      ? `Profesor: ${user.email}`
      : user
        ? "Modo alumno (sesión activa)"
        : "Modo administrador del curso";
  }

  if (alumnoLoginForm) alumnoLoginForm.style.display = isAlumno ? "none" : "flex";
  if (alumnoLogout) alumnoLogout.style.display = isAlumno ? "inline-block" : "none";
  if (alumnoStatus) {
    alumnoStatus.textContent = isAlumno
      ? `Alumno: ${user.email} (progreso en la nube)`
      : isProf
        ? "Vista de seguimiento activa"
        : "Inicia sesión o crea tu cuenta para desbloquear el Temario";
  }

  if (currentUser) {
    startPresenceHeartbeat();
    initMessagingForeground();
    window.shalomNotifications?.refreshUI?.();

    const qTem = query(temarioCol, orderBy("createdAt", "asc"));
    unsubTemario = onSnapshot(
      qTem,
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

    const myRef = doc(db, "progreso_alumnos", user.uid);
    const mySnap = await getDoc(myRef);
    if (mySnap.exists()) {
      const d = mySnap.data();
      if (!isProf) TEMARIO_DONE = Array.isArray(d.doneIds) ? d.doneIds : [];
      if (d.ultimoTema?.id) ultimoTema = { id: String(d.ultimoTema.id), titulo: String(d.ultimoTema.titulo || "") };
      currentProfile = {
        nombre: d.nombre || "",
        instrumentoPrincipal: d.instrumentoPrincipal || "Piano",
        nivel: d.nivel || "Principiante",
        metaSemanal: d.metaSemanal || "",
        photoData: safePhotoData(d.photoData || ""),
        habilidadesProfe: Array.isArray(d.habilidadesProfe) ? d.habilidadesProfe : [],
        notaProfesor: d.notaProfesor || ""
      };
      syncResumeBanner();
      syncBrandAndNavAvatars();
      syncChatAvatars();
    } else if (!isProf) {
      await syncProgressToCloud();
    }

    if (!isProf) {
      unsubAlumnoDoc = onSnapshot(myRef, d => {
        if (d.exists()) {
          const data = d.data();
          TEMARIO_DONE = Array.isArray(data.doneIds) ? data.doneIds : [];
          if (data.ultimoTema?.id) ultimoTema = { id: String(data.ultimoTema.id), titulo: String(data.ultimoTema.titulo || "") };
          currentProfile = {
            nombre: data.nombre || "",
            instrumentoPrincipal: data.instrumentoPrincipal || "Piano",
            nivel: data.nivel || "Principiante",
            metaSemanal: data.metaSemanal || "",
            photoData: safePhotoData(data.photoData || ""),
            habilidadesProfe: Array.isArray(data.habilidadesProfe) ? data.habilidadesProfe : [],
            notaProfesor: data.notaProfesor || ""
          };
          syncResumeBanner();
          syncBrandAndNavAvatars();
          syncChatAvatars();
          renderTemario();
        }
      });
    }

    unsubProgreso = onSnapshot(progresoCol, snap => {
      ALUMNOS_PROGRESO = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderProfProgress();
      renderComunidadPerfiles();
      syncBrandAndNavAvatars();
      syncChatAvatars();
      if (isProf) {
        renderChatSelector();
        if (isChatSectionActive() && !unsubChat) {
          const targetUid = resolveDefaultChatUid();
          if (targetUid) subscribeChatThread(targetUid);
        }
      } else {
        updateChatPresenceUI();
      }
    });
  } else {
    TEMARIO_DATA = [];
    ALUMNOS_PROGRESO = [];
    TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
    renderComunidadPerfiles();
  }

  renderTemario();
  renderPerfilUI();
  renderComunidadPerfiles();
  syncBrandAndNavAvatars();
  syncChatVisibility();
});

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

perfilForm?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) return;

  currentProfile.nombre = (perfilNombre?.value || "").trim();
  currentProfile.instrumentoPrincipal = perfilInstrumento?.value || "Piano";
  currentProfile.nivel = perfilNivel?.value || "Principiante";
  currentProfile.metaSemanal = (perfilMeta?.value || "").trim();

  if (perfilSaveBtn) { perfilSaveBtn.disabled = true; perfilSaveBtn.textContent = "Guardando..."; }
  if (perfilStatus) { perfilStatus.style.color = "var(--muted)"; perfilStatus.textContent = "Guardando perfil..."; }

  try {
    await syncProgressToCloud();
    cropSourceImg = null;
    syncCropSlidersUI();
    syncBrandAndNavAvatars();
    syncChatAvatars();
    if (perfilStatus) { perfilStatus.style.color = "var(--emerald)"; perfilStatus.textContent = "Perfil guardado correctamente."; }
  } catch (err) {
    if (perfilStatus) { perfilStatus.style.color = "#dc2626"; perfilStatus.textContent = `No se pudo guardar (${err?.code || "firestore"}).`; }
  } finally {
    if (perfilSaveBtn) { perfilSaveBtn.disabled = false; perfilSaveBtn.textContent = "Guardar perfil"; }
  }
});

perfilLogoutBtn?.addEventListener("click", () => { setTypingFlagInCloud(false); touchPresence(false); signOut(auth); });

async function enviarResetPassword(inputEl) {
  const email = inputEl?.value.trim() || "";
  if (!email) { alert("Escribe primero el correo en el campo correspondiente."); inputEl?.focus(); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    alert(`Te enviamos un enlace para restablecer la contraseña a ${email}. Revisa también spam.`);
  } catch (err) {
    alert(`No se pudo enviar el correo (${err.code || "auth"}): ${err.message}`);
  }
}

profLoginForm?.addEventListener("submit", async e => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, profEmail.value.trim(), profPass.value); profLoginForm.reset(); }
  catch (err) { alert(`Error al entrar (${err.code || "auth"}): ${err.message}`); }
});

profResetBtn?.addEventListener("click", () => enviarResetPassword(profEmail));
profLogout?.addEventListener("click", () => { setTypingFlagInCloud(false); touchPresence(false); signOut(auth); });

alumnoLoginForm?.addEventListener("submit", async e => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, alumnoEmail.value.trim(), alumnoPass.value); alumnoLoginForm.reset(); }
  catch (err) { alert(`Error al entrar (${err.code || "auth"}): ${err.message}`); }
});

alumnoRegisterBtn?.addEventListener("click", async () => {
  const email = alumnoEmail?.value.trim() || "";
  const pass = alumnoPass?.value || "";
  if (!email || pass.length < 6) { alert("Escribe un correo y una contraseña de al menos 6 caracteres."); return; }
  try { await createUserWithEmailAndPassword(auth, email, pass); alumnoLoginForm?.reset(); }
  catch (err) { alert(`No se pudo crear la cuenta (${err.code || "auth"}): ${err.message}`); }
});

alumnoResetBtn?.addEventListener("click", () => enviarResetPassword(alumnoEmail));
alumnoLogout?.addEventListener("click", () => { setTypingFlagInCloud(false); touchPresence(false); signOut(auth); });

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
    if (editTemaId) await updateDoc(doc(db, "temario", editTemaId), payload);
    else await addDoc(temarioCol, { ...payload, createdAt: Date.now() });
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
  if (currentUser && !isProf) await syncProgressToCloud();
  else saveDoneLocal();
  renderTemario();
});