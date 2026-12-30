// AUDIO
let ctx;
const audio = () => (ctx = ctx || new (window.AudioContext || window.webkitAudioContext)());
function tone(freq, dur = 0.9, type = 'triangle', vol = 0.16, delay = 0) {
  const c = audio(), t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}

const FREQ = {
  C3:130.81,'C#3':138.59,D3:146.83,'D#3':155.56,E3:164.81,F3:174.61,'F#3':185,G3:196,'G#3':207.65,A3:220,'A#3':233.08,B3:246.94,
  C4:261.63,'C#4':277.18,D4:293.66,'D#4':311.13,E4:329.63,F4:349.23,'F#4':369.99,G4:392,'G#4':415.3,A4:440,'A#4':466.16,B4:493.88,
  C5:523.25,'D5':587.33,'E5':659.25,'G5':783.99
};

const STORE = {
  learned: JSON.parse(localStorage.getItem('shalom_l2') || '[]'),
  quiz: Number(localStorage.getItem('shalom_q2') || 0),
  ear: Number(localStorage.getItem('shalom_e2') || 0)
};

function syncKPIs() {
  localStorage.setItem('shalom_l2', JSON.stringify(STORE.learned));
  localStorage.setItem('shalom_q2', STORE.quiz);
  localStorage.setItem('shalom_e2', STORE.ear);
  kLearned.textContent = STORE.learned.length;
  kQuiz.textContent = STORE.quiz + ' pts';
  kEar.textContent = STORE.ear;
  const pct = Math.min(100, Math.round((STORE.learned.length / 48) * 100));
  progFill.style.width = pct + '%';
  progPct.textContent = pct + '%';
}
syncKPIs();

// Fuente única de disponibilidad del chat para nav, sección y barra móvil
window.shalomSetChatAvailable = function (available) {
  const ok = Boolean(available);
  window.shalomChatAvailable = ok;
  const navBtn = nav?.querySelector('button[data-tab="chat"]');
  if (navBtn) {
    navBtn.disabled = !ok;
    navBtn.classList.toggle('disabled', !ok);
    navBtn.setAttribute('aria-disabled', String(!ok));
  }
  window.dispatchEvent(new CustomEvent('chat:availability', { detail: { available: ok } }));
};

// NAV + SALTOS RÁPIDOS (incluye 'chat' y 'perfil' + sincroniza navegación móvil)
function goTab(tab) {
  const b = nav.querySelector(`button[data-tab="${tab}"]`);
  const sec = document.getElementById(tab);
  if (!b || !sec) return;
  if (tab === 'chat' && !window.shalomChatAvailable) {
    tab = 'perfil';
    const perfilBtn = nav.querySelector('button[data-tab="perfil"]');
    const perfilSec = document.getElementById('perfil');
    if (!perfilBtn || !perfilSec) return;
    nav.querySelectorAll('button').forEach(x => x.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    perfilBtn.classList.add('active');
    perfilSec.classList.add('active');
    tab = 'perfil';
  } else {
    nav.querySelectorAll('button').forEach(x => x.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    b.classList.add('active');
    sec.classList.add('active');
  }

  const bottomNav = document.getElementById('mobileBottomNav');
  if (bottomNav) {
    bottomNav.querySelectorAll('button[data-mobile-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mobileTab === tab);
    });
  }

  if (typeof window.shalomLiveChat?.onTabChange === 'function') {
    window.shalomLiveChat.onTabChange(tab);
  }
  if (typeof window.syncChatVisibility === 'function') {
    window.syncChatVisibility();
  }
}
nav.addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (b) goTab(b.dataset.tab);
});
document.querySelectorAll('[data-jump]').forEach(el => {
  el.addEventListener('click', () => goTab(el.dataset.jump));
});

// METRONOME
let mTimer = null, mBeat = 0;
const dotEls = [...dots.children];
bpmRange.oninput = () => { bpmVal.textContent = bpmRange.value; if (mTimer) { stopM(); startM(); } };
function startM() {
  mBeat = 0;
  mTimer = setInterval(() => {
    dotEls.forEach(d => d.classList.remove('on'));
    dotEls[mBeat % 4].classList.add('on');
    tone(mBeat % 4 === 0 ? 920 : 620, 0.06, 'sine', 0.14);
    mBeat++;
  }, 60000 / Number(bpmRange.value));
  metroBtn.textContent = 'Detener';
}
function stopM() { clearInterval(mTimer); mTimer = null; dotEls.forEach(d => d.classList.remove('on')); metroBtn.textContent = 'Iniciar pulso'; }
metroBtn.onclick = () => mTimer ? stopM() : startM();

loadChallengeBpm.onclick = () => {
  bpmRange.value = 85;
  bpmVal.textContent = 85;
  if (mTimer) stopM();
  startM();
};

// PIANO
const W = ['C3','D3','E3','F3','G3','A3','B3','C4','D4','E4','F4','G4','A4','B4','C5'];
const B = [['C#3',4.4],['D#3',11.1],['F#3',24.4],['G#3',31.1],['A#3',37.8],['C#4',51.1],['D#4',57.8],['F#4',71.1],['G#4',77.8],['A#4',84.4]];
W.forEach(n => { const d = document.createElement('div'); d.className='wkey'; d.dataset.n=n; d.textContent=n; d.onmousedown=()=>hitKey(n); keys.append(d); });
B.forEach(([n,l]) => { const d = document.createElement('div'); d.className='bkey'; d.dataset.n=n; d.style.left=l+'%'; d.onmousedown=()=>hitKey(n); keys.append(d); });
function hitKey(n) {
  tone(FREQ[n], 0.9, timbre.value, 0.16);
  const el = keys.querySelector(`[data-n="${n}"]`);
  if (el) { el.classList.add('active'); setTimeout(() => el.classList.remove('active'), 360); }
}
const KMAP = {a:'C4',s:'D4',d:'E4',f:'F4',g:'G4',h:'A4',j:'B4',k:'C5'};
window.onkeydown = e => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (piano.classList.contains('active') && KMAP[e.key.toLowerCase()]) hitKey(KMAP[e.key.toLowerCase()]);
};

const PIANO_24 = [
  ['C','basico',['C4','E4','G4']], ['Dm','basico',['D4','F4','A4']], ['Em','basico',['E4','G4','B4']],
  ['F','basico',['F4','A4','C5']], ['G','basico',['G3','B3','D4']], ['Am','basico',['A3','C4','E4']],
  ['D','basico',['D4','F#4','A4']], ['E','basico',['E4','G#4','B4']], ['A','basico',['A3','C#4','E4']],
  ['Bdim','basico',['B3','D4','F4']], ['Caug','basico',['C4','E4','G#4']], ['Gm','basico',['G3','A#3','D4']],
  ['Cmaj7','avanzado',['C4','E4','G4','B4']], ['Dm7','avanzado',['D4','F4','A4','C5']], ['Em7','avanzado',['E4','G4','B4','D5']],
  ['Fmaj7','avanzado',['F3','A3','C4','E4']], ['G7','avanzado',['G3','B3','D4','F4']], ['Am7','avanzado',['A3','C4','E4','G4']],
  ['Cadd9','avanzado',['C4','E4','G4','D5']], ['Gsus4','avanzado',['G3','C4','D4']], ['Dm9','avanzado',['D4','F4','A4','C5','E5']],
  ['Fmaj9','avanzado',['F3','A3','C4','E4','G4']], ['E7#9','avanzado',['E3','G#3','D4','G4']], ['Bm7b5','avanzado',['B3','D4','F4','A4']]
];

function renderPiano() {
  const f = pFilter.value, q = pSearch.value.toLowerCase();
  pGrid.innerHTML = '';
  PIANO_24.filter(([name,lvl]) => (f==='todos'||lvl===f) && name.toLowerCase().includes(q)).forEach(([name,lvl,notes]) => {
    const id = 'p_'+name, done = STORE.learned.includes(id);
    const c = document.createElement('div');
    c.className = 'card'+(done?' learned':'');
    c.innerHTML = `<div class="card-head"><h4>${name}</h4><span class="tag ${lvl}">${lvl}</span></div><div class="notes">${notes.join(' · ')}</div><div class="actions"><button class="btn btn-dark">Escuchar</button><button class="btn btn-ghost">${done?'Listo ✓':'Marcar'}</button></div>`;
    c.children[2].children[0].onclick = () => {
      pStatus.textContent = `${name}: ${notes.join(', ')}`;
      notes.forEach((n,i) => { tone(FREQ[n], 1.1, timbre.value, 0.14, i*0.04); const k = keys.querySelector(`[data-n="${n}"]`); if(k){k.classList.add('active'); setTimeout(()=>k.classList.remove('active'),750);} });
    };
    c.children[2].children[1].onclick = () => toggle(id, renderPiano);
    pGrid.append(c);
  });
}
pFilter.onchange = pSearch.oninput = renderPiano; renderPiano();

// GUITARRA (24)
const GUITAR_24 = [
  ['C','basico',[-1,3,2,0,1,0]], ['G','basico',[3,2,0,0,0,3]], ['D','basico',[-1,-1,0,2,3,2]],
  ['E','basico',[0,2,2,1,0,0]], ['A','basico',[-1,0,2,2,2,0]], ['Am','basico',[-1,0,2,2,1,0]],
  ['Em','basico',[0,2,2,0,0,0]], ['Dm','basico',[-1,-1,0,2,3,1]], ['E7','basico',[0,2,0,1,0,0]],
  ['A7','basico',[-1,0,2,0,2,0]], ['D7','basico',[-1,-1,0,2,1,2]], ['Cadd9','basico',[-1,3,2,0,3,0]],
  ['F','avanzado',[1,3,3,2,1,1]], ['Bm','avanzado',[-1,2,4,4,3,2]], ['Cmaj7','avanzado',[-1,3,2,0,0,0]],
  ['Fmaj7','avanzado',[-1,-1,3,2,1,0]], ['G7','avanzado',[3,2,0,0,0,1]], ['Am7','avanzado',[-1,0,2,0,1,0]],
  ['Dm7','avanzado',[-1,-1,0,2,1,1]], ['B7','avanzado',[-1,2,1,2,0,2]], ['Asus2','avanzado',[-1,0,2,2,0,0]],
  ['Dmaj7','avanzado',[-1,-1,0,2,2,2]], ['F#m','avanzado',[2,4,4,2,2,2]], ['Gm7','avanzado',[3,5,3,3,3,3]]
];
const OPEN_F = [82.41,110,146.83,196,246.94,329.63];
function svgG(frets) {
  let s = '<svg viewBox="0 0 120 118" style="width:100%;max-width:150px;margin:0 auto;display:block">';
  for(let i=0;i<6;i++) s+=`<line x1="${15+i*18}" y1="20" x2="${15+i*18}" y2="106" stroke="#64748b" stroke-width="1.4"/>`;
  for(let j=0;j<5;j++) s+=`<line x1="15" y1="${20+j*21.5}" x2="105" y2="${20+j*21.5}" stroke="#0f172a" stroke-width="${j===0?3:1.2}"/>`;
  frets.forEach((f,i)=>{ const x=15+i*18;
    if(f===-1) s+=`<text x="${x}" y="14" font-size="11" text-anchor="middle" fill="#dc2626">×</text>`;
    else if(f===0) s+=`<circle cx="${x}" cy="10" r="4" fill="none" stroke="#0d9488" stroke-width="1.6"/>`;
    else s+=`<circle cx="${x}" cy="${20+f*21.5-10.5}" r="6" fill="#0d9488"/>`;
  });
  return s+'</svg>';
}
function renderGuitar() {
  const f = gFilter.value, q = gSearch.value.toLowerCase();
  gGrid.innerHTML = '';
  GUITAR_24.filter(([name,lvl]) => (f==='todos'||lvl===f) && name.toLowerCase().includes(q)).forEach(([name,lvl,frets]) => {
    const id='g_'+name, done=STORE.learned.includes(id);
    const c = document.createElement('div');
    c.className = 'card'+(done?' learned':'');
    c.innerHTML = `<div class="card-head"><h4>${name}</h4><span class="tag ${lvl}">${lvl}</span></div>${svgG(frets)}<div class="actions"><button class="btn btn-dark">Rasguear</button><button class="btn btn-ghost">${done?'Listo ✓':'Marcar'}</button></div>`;
    c.children[2].children[0].onclick = () => frets.forEach((fr,i)=>{ if(fr>=0) tone(OPEN_F[i]*Math.pow(2,fr/12),1,'triangle',0.13,i*0.045); });
    c.children[2].children[1].onclick = () => toggle(id, renderGuitar);
    gGrid.append(c);
  });
}
gFilter.onchange = gSearch.oninput = renderGuitar; renderGuitar();

function toggle(id, fn) {
  STORE.learned = STORE.learned.includes(id) ? STORE.learned.filter(x=>x!==id) : [...STORE.learned,id];
  syncKPIs(); fn();
}

// BAJO
const BSTR = [['G',98],['D',73.42],['A',55],['E',41.2]];
const BSC = { mayor:[[0,2,4,5,7],[0,2,4,5],[0,2,3,5,7],[0,3,5]], menor:[[0,2,4,5,7],[0,2,3,5,7],[0,2,3,5,7],[0,3,5]], pentatonica:[[0,2,5,7],[0,2,5,7],[0,2,5,7],[0,3,5,7]] };
function renderBass() {
  const sc = BSC[bScale.value]; fretboard.innerHTML = '';
  BSTR.forEach(([n,f],si)=>forFret(n,f,si,sc));
}
function forFret(n,f,si,sc){
  for(let fr=0;fr<=7;fr++){
    const d=document.createElement('div'); d.className='cell';
    const on=sc[si].includes(fr);
    d.innerHTML=`<span class="dot ${on?'on':''}">${n}${fr}</span>`;
    d.firstChild.onclick=()=>tone(f*Math.pow(2,fr/12),0.75,'triangle',0.28);
    fretboard.append(d);
  }
}
bScale.onchange = renderBass; renderBass();

[['Groove Pop',[65.4,65.4,49,49,55,55,43.7,43.7]],['Blues Walking',[55,69.3,82.4,92.5,98,92.5,82.4,69.3]],['Octavas Funk',[41.2,82.4,41.2,82.4,49,98,49,98]]].forEach(([name,fs])=>{
  const c=document.createElement('div'); c.className='card';
  c.innerHTML=`<h4>${name}</h4><button class="btn btn-dark">Reproducir</button>`;
  c.lastChild.onclick=()=>fs.forEach((f,i)=>tone(f,0.34,'sawtooth',0.14,i*0.3));
  grooves.append(c);
});

// PROGRESIONES
const PROGS = [
  ['Pop I–V–vi–IV',['C','G','Am','F'],[130.8,98,110,87.3]],
  ['Blues 12 compases',['A7','D7','A7','E7'],[110,146.8,110,82.4]],
  ['Jazz ii–V–I',['Dm7','G7','Cmaj7','Cmaj7'],[146.8,98,130.8,130.8]]
];
let pTimer=null;
PROGS.forEach(([name,ch,roots])=>{
  const c=document.createElement('div'); c.className='card';
  c.innerHTML=`<h4>${name}</h4><div class="notes">${ch.join(' · ')}</div><button class="btn btn-teal">Tocar</button>`;
  c.lastChild.onclick=()=>{
    clearInterval(pTimer); progStop.disabled=false; progTitle.textContent=name; let s=0;
    const step=()=>{ const i=s%ch.length; progPills.innerHTML=ch.map((x,idx)=>`<span class="pill-chord ${idx===i?'active':''}">${x}</span>`).join(''); tone(roots[i],0.95,'triangle',0.2); s++; };
    step(); pTimer=setInterval(step,1100);
  };
  progGrid.append(c);
});
progStop.onclick=()=>{ clearInterval(pTimer); progStop.disabled=true; };

// TUNER & REFS
[['E2',82.41],['A2',110],['D3',146.83],['G3',196],['B3',246.94],['E4',329.63]].forEach(([n,f])=>{ const b=document.createElement('button'); b.className='btn btn-ghost'; b.textContent=n; b.onclick=()=>tone(f,1.3,'triangle',0.24); refG.append(b); });
[['E1',41.2],['A1',55],['D2',73.42],['G2',98]].forEach(([n,f])=>{ const b=document.createElement('button'); b.className='btn btn-ghost'; b.textContent=n; b.onclick=()=>tone(f,1.3,'triangle',0.26); refB.append(b); });

let stream=null, raf=null;
const NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
tBtn.onclick = async () => {
  if (stream) { stream.getTracks().forEach(t=>t.stop()); stream=null; cancelAnimationFrame(raf); tBtn.textContent='Activar micrófono'; tFreq.textContent='Micrófono apagado'; return; }
  try {
    const c=audio(); stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const src=c.createMediaStreamSource(stream), an=c.createAnalyser(); an.fftSize=2048; src.connect(an);
    const buf=new Float32Array(an.fftSize); tBtn.textContent='Detener';
    const loop=()=>{
      an.getFloatTimeDomainData(buf);
      let rms=0; for(let i=0;i<buf.length;i++) rms+=buf[i]*buf[i];
      if(Math.sqrt(rms/buf.length)>0.012){
        let best=-1,bc=0;
        for(let o=20;o<buf.length/2;o++){ let cr=0; for(let i=0;i<buf.length/2;i++) cr+=buf[i]*buf[i+o]; if(cr>bc){bc=cr;best=o;} }
        if(best>0){ const f=c.sampleRate/best; const m=69+12*Math.log2(f/440), r=Math.round(m), cents=Math.round((m-r)*100);
          tNote.textContent=NAMES[((r%12)+12)%12]; tFreq.textContent=f.toFixed(1)+' Hz'; tCents.textContent=(cents>=0?'+':'')+cents+' cents';
          needle.style.left=Math.max(5,Math.min(95,50+cents*0.9))+'%';
        }
      }
      raf=requestAnimationFrame(loop);
    }; loop();
  } catch { tFreq.textContent='Permiso de micrófono denegado.'; }
};

// QUIZ & EAR (BANCO AMPLIADO + CONEXION CON FIRESTORE EN VIVO)
const DEFAULT_QB = {
  piano: [
    ['¿Notas de Do Mayor (C)?', ['C - E - G', 'C - Eb - G', 'C - F - A'], 0],
    ['¿Qué añade un acorde maj7?', ['7ª mayor', '7ª menor', '9ª'], 0],
    ['¿Semitonos en una 3ª menor?', ['2', '3', '4'], 1],
    ['¿Cuántas teclas negras hay por octava?', ['4', '5', '6'], 1],
    ['¿Notas de La menor (Am)?', ['A - C - E', 'A - C# - E', 'A - D - E'], 0],
    ['¿Qué grado es Sol (G) en la escala de Do?', ['IV', 'V', 'vi'], 1],
    ['¿Cuántos semitonos tiene una 5ª justa?', ['6', '7', '8'], 1],
    ['¿Qué altera un sostenido (#)?', ['Sube medio tono', 'Baja medio tono', 'Sube un tono'], 0]
  ],
  guitarra: [
    ['Afinación estándar de 6 cuerdas', ['EADGBE', 'DADGBE', 'EADGCF'], 0],
    ['¿Cuántas cuerdas tiene una guitarra estándar?', ['4', '5', '6'], 2],
    ['Acorde con cejilla más común al inicio', ['F', 'Em', 'E7'], 0],
    ['¿Qué nota da la 6ª cuerda al aire?', ['E', 'A', 'D'], 0],
    ['¿En qué traste está la octava de la cuerda al aire?', ['Traste 7', 'Traste 10', 'Traste 12'], 2],
    ['¿Qué cuerda es la más aguda?', ['1ª cuerda', '4ª cuerda', '6ª cuerda'], 0],
    ['¿Qué notas forman el acorde de Em al aire?', ['E - G - B', 'E - G# - B', 'E - A - B'], 0],
    ['¿Cuántos semitonos equivale avanzar un traste?', ['1 semitono', '2 semitonos', '3 semitonos'], 0]
  ],
  bajo: [
    ['Afinación estándar de 4 cuerdas', ['EADG', 'DGCF', 'BEAD'], 0],
    ['Rol principal del bajo en una banda', ['Armonía y ritmo', 'Solo solos', 'Afinar'], 0],
    ['Octava de E1 (41.2 Hz)', ['82.4 Hz', '123.6 Hz', '60 Hz'], 0],
    ['¿Cuál es la cuerda más grave del bajo de 4 cuerdas?', ['G', 'D', 'E'], 2],
    ['¿Qué patrón rítmico es típico del blues en el bajo?', ['Walking bass', 'Tapping agudo', 'Rasgueo abierto'], 0],
    ['¿Cuál es la 5ª justa de la nota La (A)?', ['Do (C)', 'Mi (E)', 'Sol (G)'], 1],
    ['¿Qué dedo se usa normalmente para digitar junto con índice y medio?', ['Solo pulgar', 'Anular y meñique', 'Ninguno'], 1],
    ['En el mástil, ¿dónde está la octava de un traste X?', ['1 cuerda abajo y 2 trastes adelante', '2 cuerdas abajo y 2 trastes adelante', 'Misma cuerda y 5 trastes adelante'], 1]
  ]
};

window.SHALOM_DEFAULT_QB = DEFAULT_QB;

let QB = {
  piano: [...DEFAULT_QB.piano],
  guitarra: [...DEFAULT_QB.guitarra],
  bajo: [...DEFAULT_QB.bajo]
};

let qInst = 'piano', qI = 0, qS = 0;

window.SHALOM_SET_QUIZ_BANK = function(newBank) {
  if (!newBank || typeof newBank !== 'object') return;
  ['piano', 'guitarra', 'bajo'].forEach(inst => {
    const arr = Array.isArray(newBank[inst]) && newBank[inst].length > 0
      ? newBank[inst]
      : DEFAULT_QB[inst];
    QB[inst] = arr;
  });
  if (qI >= QB[qInst].length) qI = 0;
  drawQ();
};

document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-q]').forEach(x => x.className = 'btn btn-ghost');
  b.className = 'btn btn-dark';
  qInst = b.dataset.q;
  qI = 0;
  qS = 0;
  drawQ();
  if (typeof window.onQuizInstrumentChange === 'function') {
    window.onQuizInstrumentChange(qInst);
  }
});

function drawQ() {
  const list = QB[qInst] || DEFAULT_QB[qInst] || [];
  if (!list.length) {
    qProg.textContent = '0/0';
    qText.textContent = 'Sin preguntas todavía.';
    qOpts.innerHTML = '';
    qMsg.textContent = '';
    qNext.style.display = 'none';
    return;
  }
  if (qI >= list.length) qI = 0;
  const [txt, opts, ans] = list[qI];
  qProg.textContent = `${qI + 1}/${list.length}`;
  qScore.textContent = qS + ' pts';
  qText.textContent = txt;
  qMsg.textContent = '';
  qNext.style.display = 'none';
  qOpts.innerHTML = '';
  opts.forEach((o, i) => {
    const b = document.createElement('button');
    b.textContent = o;
    b.onclick = () => {
      [...qOpts.children].forEach(x => x.disabled = true);
      if (i === Number(ans)) {
        b.classList.add('ok');
        qS += 10;
        qMsg.textContent = '¡Correcto!';
        if (qS > STORE.quiz) { STORE.quiz = qS; syncKPIs(); }
      } else {
        b.classList.add('no');
        if (qOpts.children[Number(ans)]) qOpts.children[Number(ans)].classList.add('ok');
        qMsg.textContent = 'Revisa la correcta.';
      }
      qScore.textContent = qS + ' pts';
      qNext.style.display = 'inline-block';
    };
    qOpts.append(b);
  });
}
qNext.onclick = () => { qI = (qI + 1) % QB[qInst].length; drawQ(); };
drawQ();

let earType='mayor', earNow=0;
earPlay.onclick=()=>{ earType=Math.random()>0.5?'mayor':'menor'; [261.63,earType==='mayor'?329.63:311.13,392].forEach((f,i)=>tone(f,1,'triangle',0.16,i*0.05)); earMsg.textContent='Escuchando...'; };
document.querySelectorAll('[data-ear]').forEach(b=>b.onclick=()=>{
  if(b.dataset.ear===earType){ earNow++; earMsg.textContent='¡Bien! Era '+earType; if(earNow>STORE.ear){STORE.ear=earNow;syncKPIs();} }
  else{ earNow=0; earMsg.textContent='Era '+earType; }
  earStreak.textContent=earNow;
});

// FOOTER: estado del motor de audio + volver arriba + atajos
document.getElementById('backToTop')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.querySelectorAll('.footer-tags [data-jump]').forEach(chip => {
  chip.addEventListener('click', () => {
    if (typeof goTab === 'function') goTab(chip.dataset.jump);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

function refreshFooterAudioStatus() {
  const led = document.getElementById('footerAudioLed');
  const txt = document.getElementById('footerAudioText');
  if (!led || !txt) return;
  if (typeof ctx !== 'undefined' && ctx && ctx.state === 'running') {
    led.classList.add('active');
    txt.textContent = 'Web Audio activo · 440Hz';
  }
}

window.addEventListener('pointerdown', () => {
  setTimeout(refreshFooterAudioStatus, 120);
});

// BUZÓN DE DUDAS (FORMSPREE)
const FORMSPREE_ENDPOINT = "https://formspree.io/f/xdezyyej";

const dudasFab = document.getElementById('dudasFab');
const dudasPanel = document.getElementById('dudasPanel');
const dudasClose = document.getElementById('dudasClose');
const dudasForm = document.getElementById('dudasForm');
const dudasSend = document.getElementById('dudasSend');
const dudasStatus = document.getElementById('dudasStatus');

function setDudasOpen(open) {
  if (!dudasPanel || !dudasFab) return;
  dudasPanel.classList.toggle('open', open);
  dudasFab.setAttribute('aria-expanded', String(open));
  dudasPanel.setAttribute('aria-hidden', String(!open));
}

dudasFab?.addEventListener('click', () => setDudasOpen(!dudasPanel?.classList.contains('open')));
dudasClose?.addEventListener('click', () => setDudasOpen(false));

// Evita que el piano dispare notas al escribir en el buzón
dudasPanel?.addEventListener('keydown', e => e.stopPropagation());

dudasForm?.addEventListener('submit', async e => {
  e.preventDefault();
  if (FORMSPREE_ENDPOINT.includes('TU_CODIGO_FORMSPREE')) {
    if (dudasStatus) {
      dudasStatus.style.color = '#b45309';
      dudasStatus.textContent = 'Configura tu ID de Formspree en codigo.js primero.';
    }
    return;
  }

  if (dudasSend) {
    dudasSend.disabled = true;
    dudasSend.textContent = 'Enviando...';
  }
  if (dudasStatus) {
    dudasStatus.style.color = '#475569';
    dudasStatus.textContent = '';
  }

  try {
    const data = new FormData(dudasForm);
    data.append('_subject', `Duda Shalom (${data.get('instrumento')}) - ${data.get('alumno')}`);

    const res = await fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      body: data,
      headers: { Accept: 'application/json' }
    });

    if (!res.ok) throw new Error('Error de envío');

    dudasForm.reset();
    if (dudasStatus) {
      dudasStatus.style.color = '#0d9488';
      dudasStatus.textContent = '¡Duda enviada! Le llegará al correo a tu profesor.';
    }
  } catch {
    if (dudasStatus) {
      dudasStatus.style.color = '#dc2626';
      dudasStatus.textContent = 'No se pudo enviar. Revisa tu enlace de Formspree.';
    }
  } finally {
    if (dudasSend) {
      dudasSend.disabled = false;
      dudasSend.textContent = 'Enviar duda';
    }
  }
});