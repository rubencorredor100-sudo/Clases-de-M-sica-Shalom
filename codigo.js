// === AUDIO CONTEXT ===
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq, duration = 0.8, type = 'triangle', gainLevel = 0.18, delay = 0) {
  const ctx = getAudioCtx();
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

const NOTE_FREQ = {
  C3: 130.81, 'C#3': 138.59, D3: 146.83, 'D#3': 155.56, E3: 164.81, F3: 174.61,
  'F#3': 185.00, G3: 196.00, 'G#3': 207.65, A3: 220.00, 'A#3': 233.08, B3: 246.94,
  C4: 261.63, 'C#4': 277.18, D4: 293.66, 'D#4': 311.13, E4: 329.63, F4: 349.23,
  'F#4': 369.99, G4: 392.00, 'G#4': 415.30, A4: 440.00, 'A#4': 466.16, B4: 493.88,
  C5: 523.25
};

// === ESTADO EN LOCALSTORAGE ===
const state = {
  learned: JSON.parse(localStorage.getItem('shalom_learned') || '[]'),
  quizBest: Number(localStorage.getItem('shalom_quiz_best') || 0),
  earBest: Number(localStorage.getItem('shalom_ear_best') || 0)
};

function saveStats() {
  localStorage.setItem('shalom_learned', JSON.stringify(state.learned));
  localStorage.setItem('shalom_quiz_best', String(state.quizBest));
  localStorage.setItem('shalom_ear_best', String(state.earBest));
  document.getElementById('statLearned').textContent = state.learned.length;
  document.getElementById('statQuizBest').textContent = `${state.quizBest} pts`;
  document.getElementById('statEarBest').textContent = state.earBest;
}
saveStats();

// === NAVEGACIÓN ===
document.querySelectorAll('#mainNav button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#mainNav button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.section).classList.add('active');
  });
});

// === METRÓNOMO ===
let metroTimer = null, metroBeat = 0;
const bpmSlider = document.getElementById('bpmSlider');
const bpmValue = document.getElementById('bpmValue');
const metroToggle = document.getElementById('metroToggle');
const metroDots = document.querySelectorAll('#metroDots span');

bpmSlider.addEventListener('input', () => {
  bpmValue.textContent = bpmSlider.value;
  if (metroTimer) { stopMetro(); startMetro(); }
});

function startMetro() {
  const interval = 60000 / Number(bpmSlider.value);
  metroBeat = 0;
  metroTimer = setInterval(() => {
    metroDots.forEach(d => d.classList.remove('beat'));
    metroDots[metroBeat % 4].classList.add('beat');
    playTone(metroBeat % 4 === 0 ? 880 : 660, 0.06, 'sine', 0.12);
    metroBeat++;
  }, interval);
  metroToggle.textContent = 'Detener';
}
function stopMetro() {
  clearInterval(metroTimer);
  metroTimer = null;
  metroDots.forEach(d => d.classList.remove('beat'));
  metroToggle.textContent = 'Iniciar';
}
metroToggle.addEventListener('click', () => metroTimer ? stopMetro() : startMetro());

// === PIANO INTERACTIVO Y ACORDES ===
const WHITE_KEYS = ['C3','D3','E3','F3','G3','A3','B3','C4','D4','E4','F4','G4','A4','B4','C5'];
const BLACK_MAP = [
  { note: 'C#3', left: 4.5 }, { note: 'D#3', left: 11.2 }, { note: 'F#3', left: 24.5 },
  { note: 'G#3', left: 31.2 }, { note: 'A#3', left: 37.8 }, { note: 'C#4', left: 51.2 },
  { note: 'D#4', left: 57.8 }, { note: 'F#4', left: 71.2 }, { note: 'G#4', left: 77.8 },
  { note: 'A#4', left: 84.5 }
];

const pianoKeysEl = document.getElementById('pianoKeys');
function buildPiano() {
  pianoKeysEl.innerHTML = '';
  WHITE_KEYS.forEach(n => {
    const el = document.createElement('div');
    el.className = 'white-key';
    el.dataset.note = n;
    el.textContent = n;
    el.addEventListener('mousedown', () => triggerPianoNote(n));
    pianoKeysEl.appendChild(el);
  });
  BLACK_MAP.forEach(b => {
    const el = document.createElement('div');
    el.className = 'black-key';
    el.dataset.note = b.note;
    el.style.left = b.left + '%';
    el.addEventListener('mousedown', () => triggerPianoNote(b.note));
    pianoKeysEl.appendChild(el);
  });
}
buildPiano();

function triggerPianoNote(note) {
  const timbre = document.getElementById('pianoTimbre').value;
  playTone(NOTE_FREQ[note], 0.9, timbre, 0.16);
  const el = pianoKeysEl.querySelector(`[data-note="${note}"]`);
  if (el) {
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 350);
  }
}

const KEYBOARD_MAP = { a:'C4', s:'D4', d:'E4', f:'F4', g:'G4', h:'A4', j:'B4', k:'C5' };
window.addEventListener('keydown', e => {
  if (document.getElementById('piano').classList.contains('active') && KEYBOARD_MAP[e.key.toLowerCase()]) {
    triggerPianoNote(KEYBOARD_MAP[e.key.toLowerCase()]);
  }
});

const PIANO_CHORDS = [
  { id: 'p-C', name: 'C (Do Mayor)', level: 'basico', notes: ['C4','E4','G4'] },
  { id: 'p-Dm', name: 'Dm (Re menor)', level: 'basico', notes: ['D4','F4','A4'] },
  { id: 'p-Em', name: 'Em (Mi menor)', level: 'basico', notes: ['E4','G4','B4'] },
  { id: 'p-F', name: 'F (Fa Mayor)', level: 'basico', notes: ['F4','A4','C5'] },
  { id: 'p-G', name: 'G (Sol Mayor)', level: 'basico', notes: ['G3','B3','D4'] },
  { id: 'p-Am', name: 'Am (La menor)', level: 'basico', notes: ['A3','C4','E4'] },
  { id: 'p-Cmaj7', name: 'Cmaj7', level: 'avanzado', notes: ['C4','E4','G4','B4'] },
  { id: 'p-Dm7', name: 'Dm7', level: 'avanzado', notes: ['D4','F4','A4','C5'] },
  { id: 'p-G7', name: 'G7', level: 'avanzado', notes: ['G3','B3','D4','F4'] },
  { id: 'p-Fmaj7', name: 'Fmaj7', level: 'avanzado', notes: ['F3','A3','C4','E4'] }
];

function renderPianoChords() {
  const filter = document.getElementById('pianoFilter').value;
  const search = document.getElementById('pianoSearch').value.toLowerCase();
  const grid = document.getElementById('pianoChordsGrid');
  grid.innerHTML = '';
  PIANO_CHORDS.filter(c =>
    (filter === 'todos' || c.level === filter) && c.name.toLowerCase().includes(search)
  ).forEach(chord => {
    const learned = state.learned.includes(chord.id);
    const card = document.createElement('div');
    card.className = `chord-card ${learned ? 'learned' : ''}`;
    card.innerHTML = `
      <div class="chord-top"><h4>${chord.name}</h4><span class="badge ${chord.level}">${chord.level}</span></div>
      <div class="chord-notes">Notas: ${chord.notes.join(' · ')}</div>
      <div class="card-actions">
        <button class="btn-dark" data-play>Escuchar</button>
        <button class="btn-tab" data-learn>${learned ? 'Aprendido ✓' : 'Marcar'}</button>
      </div>`;
    card.querySelector('[data-play]').addEventListener('click', () => {
      document.getElementById('pianoStatus').textContent = `Acorde: ${chord.name} (${chord.notes.join(', ')})`;
      chord.notes.forEach((n, i) => {
        const timbre = document.getElementById('pianoTimbre').value;
        playTone(NOTE_FREQ[n], 1.1, timbre, 0.14, i * 0.04);
        const key = pianoKeysEl.querySelector(`[data-note="${n}"]`);
        if (key) { key.classList.add('active'); setTimeout(() => key.classList.remove('active'), 800); }
      });
    });
    card.querySelector('[data-learn]').addEventListener('click', () => toggleLearned(chord.id, renderPianoChords));
    grid.appendChild(card);
  });
}
function toggleLearned(id, cb) {
  state.learned = state.learned.includes(id) ? state.learned.filter(x => x !== id) : [...state.learned, id];
  saveStats();
  cb();
}
document.getElementById('pianoFilter').addEventListener('change', renderPianoChords);
document.getElementById('pianoSearch').addEventListener('input', renderPianoChords);
renderPianoChords();

// === GUITARRA ===
const GUITAR_CHORDS = [
  { id: 'g-C', name: 'C (Do Mayor)', level: 'basico', frets: [-1,3,2,0,1,0], freqs: [130.8,164.8,196,261.6,329.6] },
  { id: 'g-G', name: 'G (Sol Mayor)', level: 'basico', frets: [3,2,0,0,0,3], freqs: [98,123.5,146.8,196,246.9,392] },
  { id: 'g-D', name: 'D (Re Mayor)', level: 'basico', frets: [-1,-1,0,2,3,2], freqs: [146.8,220,293.7,370] },
  { id: 'g-Em', name: 'Em (Mi menor)', level: 'basico', frets: [0,2,2,0,0,0], freqs: [82.4,123.5,164.8,196,246.9,329.6] },
  { id: 'g-Am', name: 'Am (La menor)', level: 'basico', frets: [-1,0,2,2,1,0], freqs: [110,164.8,220,261.6,329.6] },
  { id: 'g-F', name: 'F (Fa con cejilla)', level: 'avanzado', frets: [1,3,3,2,1,1], freqs: [87.3,130.8,174.6,220,261.6,349.2] },
  { id: 'g-Cmaj7', name: 'Cmaj7', level: 'avanzado', frets: [-1,3,2,0,0,0], freqs: [130.8,164.8,196,246.9,329.6] },
  { id: 'g-Bm', name: 'Bm (Si menor)', level: 'avanzado', frets: [-1,2,4,4,3,2], freqs: [123.5,185,246.9,293.7,370] }
];

function guitarSVG(frets) {
  let svg = `<svg viewBox="0 0 120 120" class="guitar-svg">`;
  for (let i = 0; i < 6; i++) svg += `<line x1="${15+i*18}" y1="20" x2="${15+i*18}" y2="108" stroke="#52525b" stroke-width="1.5"/>`;
  for (let j = 0; j < 5; j++) svg += `<line x1="15" y1="${20+j*22}" x2="105" y2="${20+j*22}" stroke="#18181b" stroke-width="${j===0?3:1.2}"/>`;
  frets.forEach((f, i) => {
    const x = 15 + i * 18;
    if (f === -1) svg += `<text x="${x}" y="14" font-size="11" text-anchor="middle" fill="#dc2626">×</text>`;
    else if (f === 0) svg += `<circle cx="${x}" cy="10" r="4" fill="none" stroke="#0f766e" stroke-width="1.5"/>`;
    else svg += `<circle cx="${x}" cy="${20 + f*22 - 11}" r="6" fill="#0f766e"/>`;
  });
  return svg + `</svg>`;
}

function renderGuitarChords() {
  const filter = document.getElementById('guitarFilter').value;
  const search = document.getElementById('guitarSearch').value.toLowerCase();
  const grid = document.getElementById('guitarChordsGrid');
  grid.innerHTML = '';
  GUITAR_CHORDS.filter(c =>
    (filter === 'todos' || c.level === filter) && c.name.toLowerCase().includes(search)
  ).forEach(chord => {
    const learned = state.learned.includes(chord.id);
    const card = document.createElement('div');
    card.className = `chord-card ${learned ? 'learned' : ''}`;
    card.innerHTML = `
      <div class="chord-top"><h4>${chord.name}</h4><span class="badge ${chord.level}">${chord.level}</span></div>
      ${guitarSVG(chord.frets)}
      <div class="card-actions">
        <button class="btn-dark" data-play>Rasguear</button>
        <button class="btn-tab" data-learn>${learned ? 'Aprendido ✓' : 'Marcar'}</button>
      </div>`;
    card.querySelector('[data-play]').addEventListener('click', () => {
      chord.freqs.forEach((f, i) => playTone(f, 1.0, 'triangle', 0.14, i * 0.045));
    });
    card.querySelector('[data-learn]').addEventListener('click', () => toggleLearned(chord.id, renderGuitarChords));
    grid.appendChild(card);
  });
}
document.getElementById('guitarFilter').addEventListener('change', renderGuitarChords);
document.getElementById('guitarSearch').addEventListener('input', renderGuitarChords);
renderGuitarChords();

// === BAJO ===
const BASS_STRINGS = [
  { name: 'G', open: 98.00 }, { name: 'D', open: 73.42 }, { name: 'A', open: 55.00 }, { name: 'E', open: 41.20 }
];
const BASS_SCALES = {
  mayor: [[0,2,4,5,7],[0,2,4,5],[0,2,3,5,7],[0,3,5]],
  menor: [[0,2,4,5,7],[0,2,3,5,7],[0,2,3,5,7],[0,3,5]],
  pentatonica: [[0,2,5,7],[0,2,5,7],[0,2,5,7],[0,3,5,7]]
};
function renderBassFretboard() {
  const scale = BASS_SCALES[document.getElementById('bassScaleSelect').value];
  const board = document.getElementById('bassFretboard');
  board.innerHTML = '';
  BASS_STRINGS.forEach((st, sIdx) => {
    for (let fret = 0; fret <= 7; fret++) {
      const cell = document.createElement('div');
      cell.className = 'fret-cell';
      const dot = document.createElement('span');
      const inScale = scale[sIdx].includes(fret);
      dot.className = `fret-dot ${inScale ? 'in-scale' : ''}`;
      dot.textContent = `${st.name}${fret}`;
      dot.addEventListener('click', () => playTone(st.open * Math.pow(2, fret / 12), 0.7, 'triangle', 0.28));
      cell.appendChild(dot);
      board.appendChild(cell);
    }
  });
}
document.getElementById('bassScaleSelect').addEventListener('change', renderBassFretboard);
renderBassFretboard();

const BASS_GROOVES = [
  { name: 'Groove Pop Básico', desc: 'Fundamentales en negras (C - G - Am - F).', freqs: [65.4,65.4,49,49,55,55,43.7,43.7] },
  { name: 'Blues Walking', desc: 'Subida clásica de 12 compases.', freqs: [55,69.3,82.4,92.5,98,92.5,82.4,69.3] },
  { name: 'Octavas Funk', desc: 'Salto de octava sobre Mi.', freqs: [41.2,82.4,41.2,82.4,49,98,49,98] }
];
const groovesGrid = document.getElementById('bassGroovesGrid');
BASS_GROOVES.forEach(g => {
  const card = document.createElement('div');
  card.className = 'chord-card';
  card.innerHTML = `<h4>${g.name}</h4><p class="chord-notes">${g.desc}</p><button class="btn-dark">Reproducir Groove</button>`;
  card.querySelector('button').addEventListener('click', () => {
    g.freqs.forEach((f, i) => playTone(f, 0.35, 'sawtooth', 0.14, i * 0.32));
  });
  groovesGrid.appendChild(card);
});

// === PROGRESIONES ===
const PROGRESSIONS = [
  { name: 'Pop Universal (I-V-vi-IV)', chords: ['C', 'G', 'Am', 'F'], roots: [130.8, 98.0, 110.0, 87.3] },
  { name: 'Blues 12 Compases', chords: ['A7', 'D7', 'A7', 'E7'], roots: [110.0, 146.8, 110.0, 82.4] },
  { name: 'Jazz ii-V-I', chords: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'], roots: [146.8, 98.0, 130.8, 130.8] }
];
let progTimer = null;
const progGrid = document.getElementById('progressionsGrid');
PROGRESSIONS.forEach(p => {
  const card = document.createElement('div');
  card.className = 'chord-card';
  card.innerHTML = `<h4>${p.name}</h4><div class="chord-notes">${p.chords.join(' - ')}</div><button class="btn-dark">Tocar con pulso</button>`;
  card.querySelector('button').addEventListener('click', () => startProgression(p));
  progGrid.appendChild(card);
});

function startProgression(p) {
  stopProgression();
  document.getElementById('progNowTitle').textContent = `Reproduciendo: ${p.name}`;
  const display = document.getElementById('progChordsDisplay');
  document.getElementById('progStopBtn').disabled = false;
  let step = 0;
  function tick() {
    const idx = step % p.chords.length;
    display.innerHTML = p.chords.map((c, i) => `<span class="prog-pill ${i===idx?'now':''}">${c}</span>`).join('');
    playTone(p.roots[idx], 0.9, 'triangle', 0.22);
    playTone(p.roots[idx] * 2, 0.7, 'sine', 0.08);
    step++;
  }
  tick();
  progTimer = setInterval(tick, 1200);
}
function stopProgression() {
  if (progTimer) clearInterval(progTimer);
  progTimer = null;
  document.getElementById('progStopBtn').disabled = true;
}
document.getElementById('progStopBtn').addEventListener('click', stopProgression);

// === AFINADOR ===
const REF_GUITAR = [{n:'E2',f:82.41},{n:'A2',f:110},{n:'D3',f:146.83},{n:'G3',f:196},{n:'B3',f:246.94},{n:'E4',f:329.63}];
const REF_BASS = [{n:'E1',f:41.2},{n:'A1',f:55},{n:'D2',f:73.42},{n:'G2',f:98}];
function buildRefBtns(list, elId) {
  const box = document.getElementById(elId);
  list.forEach(item => {
    const b = document.createElement('button');
    b.className = 'btn-tab';
    b.textContent = item.n;
    b.addEventListener('click', () => playTone(item.f, 1.4, 'triangle', 0.25));
    box.appendChild(b);
  });
}
buildRefBtns(REF_GUITAR, 'guitarRefBtns');
buildRefBtns(REF_BASS, 'bassRefBtns');

let tunerStream = null, tunerRaf = null;
const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
document.getElementById('tunerToggle').addEventListener('click', async () => {
  if (tunerStream) {
    tunerStream.getTracks().forEach(t => t.stop());
    tunerStream = null;
    cancelAnimationFrame(tunerRaf);
    document.getElementById('tunerToggle').textContent = 'Activar Micrófono';
    document.getElementById('tunerFreq').textContent = 'Micrófono detenido';
    return;
  }
  try {
    const ctx = getAudioCtx();
    tunerStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const src = ctx.createMediaStreamSource(tunerStream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    document.getElementById('tunerToggle').textContent = 'Detener Micrófono';
    function updatePitch() {
      analyser.getFloatTimeDomainData(buf);
      const freq = autoCorrelate(buf, ctx.sampleRate);
      if (freq > 35 && freq < 1200) {
        const midi = 69 + 12 * Math.log2(freq / 440);
        const rounded = Math.round(midi);
        const cents = Math.round((midi - rounded) * 100);
        document.getElementById('tunerNote').textContent = NOTE_NAMES[((rounded % 12) + 12) % 12];
        document.getElementById('tunerFreq').textContent = `${freq.toFixed(1)} Hz`;
        document.getElementById('tunerCents').textContent = `${cents >= 0 ? '+' : ''}${cents} cents`;
        const pct = Math.max(5, Math.min(95, 50 + cents * 0.9));
        document.getElementById('tunerNeedle').style.left = pct + '%';
      }
      tunerRaf = requestAnimationFrame(updatePitch);
    }
    updatePitch();
  } catch {
    document.getElementById('tunerFreq').textContent = 'No se pudo acceder al micrófono.';
  }
});

function autoCorrelate(buf, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.01) return -1;
  let bestOffset = -1, bestCorr = 0;
  for (let offset = 20; offset < buf.length / 2; offset++) {
    let corr = 0;
    for (let i = 0; i < buf.length / 2; i++) corr += buf[i] * buf[i + offset];
    if (corr > bestCorr) { bestCorr = corr; bestOffset = offset; }
  }
  return bestOffset > 0 ? sampleRate / bestOffset : -1;
}

// === QUIZ Y OÍDO ===
const QUIZ_BANK = {
  piano: [
    { q: '¿Qué notas forman el acorde de Do Mayor (C)?', opts: ['C - E - G', 'C - Eb - G', 'C - F - A'], a: 0 },
    { q: '¿Cuántos semitonos tiene una tercera menor?', opts: ['2', '3', '4'], a: 1 },
    { q: '¿Qué nota añade un acorde maj7 sobre la tríada mayor?', opts: ['Séptima menor', 'Séptima mayor', 'Novena'], a: 1 }
  ],
  guitarra: [
    { q: '¿Cuál es la afinación estándar de la 6ª a la 1ª cuerda?', opts: ['EADGBE', 'DADGBE', 'EADGCF'], a: 0 },
    { q: '¿Qué técnica usa un dedo pisando todas las cuerdas?', opts: ['Vibrato', 'Cejilla', 'Bend'], a: 1 },
    { q: '¿Cuántas cuerdas tiene una guitarra estándar?', opts: ['4', '5', '6'], a: 2 }
  ],
  bajo: [
    { q: '¿Qué función principal cumple el bajo en una banda?', opts: ['Solo melodía', 'Conectar armonía y ritmo', 'Afinar la voz'], a: 1 },
    { q: '¿Cuál es la afinación estándar de un bajo de 4 cuerdas?', opts: ['EADG', 'DGCF', 'BEAD'], a: 0 },
    { q: '¿Qué nota suele tocar el bajo en un acorde de G?', opts: ['La fundamental (Sol)', 'La séptima', 'La segunda'], a: 0 }
  ]
};
let quizInst = 'piano', qIdx = 0, qScore = 0;
document.querySelectorAll('[data-quiz-inst]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-quiz-inst]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    quizInst = btn.dataset.quizInst;
    qIdx = 0; qScore = 0;
    renderQuiz();
  });
});

function renderQuiz() {
  const list = QUIZ_BANK[quizInst];
  const item = list[qIdx];
  document.getElementById('quizProgress').textContent = `Pregunta ${qIdx+1}/${list.length}`;
  document.getElementById('quizScore').textContent = `Puntos: ${qScore}`;
  document.getElementById('quizQuestion').textContent = item.q;
  document.getElementById('quizFeedback').textContent = '';
  document.getElementById('quizNextBtn').style.display = 'none';
  const box = document.getElementById('quizOptions');
  box.innerHTML = '';
  item.opts.forEach((opt, i) => {
    const b = document.createElement('button');
    b.textContent = opt;
    b.addEventListener('click', () => {
      box.querySelectorAll('button').forEach(x => x.disabled = true);
      if (i === item.a) {
        b.classList.add('correct');
        qScore += 10;
        document.getElementById('quizFeedback').textContent = '¡Correcto! +10 puntos';
        if (qScore > state.quizBest) { state.quizBest = qScore; saveStats(); }
      } else {
        b.classList.add('wrong');
        box.children[item.a].classList.add('correct');
        document.getElementById('quizFeedback').textContent = 'Casi… revisa la respuesta marcada.';
      }
      document.getElementById('quizScore').textContent = `Puntos: ${qScore}`;
      document.getElementById('quizNextBtn').style.display = 'inline-block';
    });
    box.appendChild(b);
  });
}
document.getElementById('quizNextBtn').addEventListener('click', () => {
  qIdx = (qIdx + 1) % QUIZ_BANK[quizInst].length;
  renderQuiz();
});
renderQuiz();

let currentEarType = 'mayor', earStreak = 0;
document.getElementById('earPlayBtn').addEventListener('click', () => {
  currentEarType = Math.random() > 0.5 ? 'mayor' : 'menor';
  const root = 261.63;
  const third = currentEarType === 'mayor' ? 329.63 : 311.13;
  const fifth = 392.00;
  [root, third, fifth].forEach((f, i) => playTone(f, 1.0, 'triangle', 0.16, i * 0.05));
  document.getElementById('earFeedback').textContent = 'Escuchando… ¿Mayor o Menor?';
});
document.querySelectorAll('[data-ear]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.ear === currentEarType) {
      earStreak++;
      document.getElementById('earFeedback').textContent = `¡Exacto! Era ${currentEarType}.`;
      if (earStreak > state.earBest) { state.earBest = earStreak; saveStats(); }
    } else {
      earStreak = 0;
      document.getElementById('earFeedback').textContent = `Era ${currentEarType}. ¡Vuelve a intentarlo!`;
    }
    document.getElementById('earCurrentStreak').textContent = earStreak;
  });
});