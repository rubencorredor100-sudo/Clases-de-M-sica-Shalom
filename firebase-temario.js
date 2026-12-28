import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy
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

// Progreso individual del alumno (se guarda en su navegador)
const KEY_DONE = "shalom_temario_done_v1";
let TEMARIO_DATA = [];
let TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
let editTemaId = null;
let isProf = false;

// Referencias UI
const list = document.getElementById("temarioList");
const filterSel = document.getElementById("tFilter");
const tpFill = document.getElementById("tpFill");
const tpText = document.getElementById("tpText");
const tReset = document.getElementById("tReset");

const profStatus = document.getElementById("profStatus");
const profLoginForm = document.getElementById("profLoginForm");
const profEmail = document.getElementById("profEmail");
const profPass = document.getElementById("profPass");
const profLogout = document.getElementById("profLogout");

const temaForm = document.getElementById("temaForm");
const temaModulo = document.getElementById("temaModulo");
const temaTitulo = document.getElementById("temaTitulo");
const temaDesc = document.getElementById("temaDesc");
const temaContenido = document.getElementById("temaContenido");
const temaImagen = document.getElementById("temaImagen"); // opcional
const temaSubmit = document.getElementById("temaSubmit");
const temaCancel = document.getElementById("temaCancel");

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

// Evitar que el piano suene al escribir
temaForm?.addEventListener("keydown", e => e.stopPropagation());
profLoginForm?.addEventListener("keydown", e => e.stopPropagation());

function saveDone() {
  localStorage.setItem(KEY_DONE, JSON.stringify(TEMARIO_DONE));
}

function updateProgress() {
  const total = TEMARIO_DATA.length;
  const done = TEMARIO_DATA.filter(t => TEMARIO_DONE.includes(t.id)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  if (tpFill) tpFill.style.width = pct + "%";
  if (tpText) tpText.textContent = `${done} / ${total} temas (${pct}%)`;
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

    card.querySelector("input").addEventListener("change", e => {
      if (e.target.checked) {
        if (!TEMARIO_DONE.includes(t.id)) TEMARIO_DONE.push(t.id);
      } else {
        TEMARIO_DONE = TEMARIO_DONE.filter(id => id !== t.id);
      }
      saveDone();
      card.classList.toggle("done", e.target.checked);
      updateProgress();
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

// ESTADO DE LOGIN DEL PROFESOR
onAuthStateChanged(auth, user => {
  isProf = Boolean(user);
  if (temaForm) temaForm.style.display = isProf ? "flex" : "none";
  if (profLoginForm) profLoginForm.style.display = isProf ? "none" : "flex";
  if (profLogout) profLogout.style.display = isProf ? "inline-block" : "none";
  if (profStatus) profStatus.textContent = isProf ? `Profesor: ${user.email}` : "Modo alumno (solo lectura)";
  renderTemario();
});

profLoginForm?.addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, profEmail.value.trim(), profPass.value);
    profLoginForm.reset();
  } catch (err) {
    alert(`Error al entrar (${err.code || "auth"}): ${err.message}`);
  }
});

profLogout?.addEventListener("click", () => signOut(auth));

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

tReset?.addEventListener("click", () => {
  if (!confirm("¿Reiniciar tus casillas de progreso?")) return;
  TEMARIO_DONE = [];
  saveDone();
  renderTemario();
});