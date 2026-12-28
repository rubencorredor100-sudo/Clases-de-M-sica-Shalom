import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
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
alumnoLoginForm?.addEventListener("keydown", e => e.stopPropagation());

function saveDoneLocal() {
  localStorage.setItem(KEY_DONE, JSON.stringify(TEMARIO_DONE));
}

function getProgressStats() {
  const total = TEMARIO_DATA.length;
  const done = TEMARIO_DATA.filter(t => TEMARIO_DONE.includes(t.id)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

async function syncProgressToCloud() {
  if (!currentUser || isProf) return;
  const { done, total, pct } = getProgressStats();
  const validDoneIds = TEMARIO_DATA.map(t => t.id).filter(id => TEMARIO_DONE.includes(id));

  try {
    await setDoc(
      doc(db, "progreso_alumnos", currentUser.uid),
      {
        email: currentUser.email || "",
        doneIds: validDoneIds,
        doneCount: done,
        totalTemas: total,
        pct,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Error guardando progreso del alumno:", err);
  }
}

function updateProgress() {
  const { done, total, pct } = getProgressStats();
  if (tpFill) tpFill.style.width = pct + "%";
  if (tpText) tpText.textContent = `${done} / ${total} temas (${pct}%)`;
}

function renderProfProgress() {
  if (!profProgressPanel || !profProgressList || !profProgressCount) return;
  profProgressPanel.style.display = isProf ? "flex" : "none";
  if (!isProf) return;

  const totalActual = TEMARIO_DATA.length;
  const ordenados = [...ALUMNOS_PROGRESO].sort((a, b) => (b.pct || 0) - (a.pct || 0));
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

      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.75rem;padding:.55rem .75rem;border:1px solid var(--border);border-radius:10px;background:#f8fafc;flex-wrap:wrap;">
          <div>
            <strong style="font-size:.92rem;">${escapeHtml(al.email || al.id)}</strong>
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
}

// ESTADO DE LOGIN (PROFESOR O ALUMNO)
onAuthStateChanged(auth, async user => {
  clearListeners();
  currentUser = user;
  isProf = Boolean(user && user.uid === PROF_UID);
  const isAlumno = Boolean(user && !isProf);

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

  if (isProf) {
    unsubProgreso = onSnapshot(progresoCol, snap => {
      ALUMNOS_PROGRESO = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderProfProgress();
    });
  } else if (isAlumno) {
    const ref = doc(db, "progreso_alumnos", user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      TEMARIO_DONE = Array.isArray(snap.data().doneIds) ? snap.data().doneIds : [];
    } else {
      await syncProgressToCloud();
    }
    unsubAlumnoDoc = onSnapshot(ref, d => {
      if (d.exists()) {
        TEMARIO_DONE = Array.isArray(d.data().doneIds) ? d.data().doneIds : [];
        renderTemario();
      }
    });
  } else {
    TEMARIO_DONE = JSON.parse(localStorage.getItem(KEY_DONE) || "[]");
  }

  renderTemario();
});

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