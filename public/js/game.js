/**
 * The Knowsoft Engineer v2
 * Multi-stage construction, valuation, sell-for-cash, Paystack credits
 * No password – guest progress saved locally + optional server
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ===== LEVEL & STAGE DEFINITIONS =====
const LEVELS = {
  1: {
    name: 'Bungalow',
    time: 120,
    unlockCost: 0,
    stages: [
      { id: 'dig',      title: '1. Foundation Digging', hint: 'Dig the foundation trench. Use the right tools/materials.', correct: ['concrete', 'steel', 'cement'], points: 80 },
      { id: 'pour',     title: '2. Concrete Pouring',   hint: 'Pour strong concrete for the foundation.', correct: ['concrete', 'cement', 'steel'], points: 100 },
      { id: 'block',    title: '3. Block Work',         hint: 'Lay the walls with blocks or bricks.', correct: ['brick', 'concrete', 'wood'], points: 100 },
      { id: 'roof',     title: '4. Roofing',            hint: 'Choose a good roof – tiles or steel.', correct: ['roof', 'steel'], points: 120 },
      { id: 'fitting',  title: '5. Doors & Windows',    hint: 'Fit doors and windows.', correct: ['wood', 'glass', 'steel'], points: 90 },
      { id: 'paint',    title: '6. Painting & Finishing', hint: 'Paint and finish the house.', correct: ['paint', 'cement'], points: 110 }
    ]
  },
  2: {
    name: 'Two Storey',
    time: 100,
    unlockCost: 3000,
    stages: [
      { id: 'dig',      title: '1. Foundation Digging', hint: 'Deeper foundation needed for two floors.', correct: ['concrete', 'steel'], points: 90 },
      { id: 'pour',     title: '2. Concrete Pouring',   hint: 'Reinforced concrete only.', correct: ['concrete', 'steel', 'cement'], points: 110 },
      { id: 'block',    title: '3. Block Work (Ground)', hint: 'Strong ground floor walls.', correct: ['brick', 'concrete', 'steel'], points: 100 },
      { id: 'slab',     title: '4. Slab / Deck',        hint: 'Cast the first floor slab (decking).', correct: ['concrete', 'steel'], points: 130 },
      { id: 'block2',   title: '5. Upper Walls',        hint: 'Build the second storey walls.', correct: ['brick', 'concrete'], points: 100 },
      { id: 'roof',     title: '6. Steel / Tile Roof',  hint: 'Strong roof for two storeys.', correct: ['steel', 'roof'], points: 120 },
      { id: 'fitting',  title: '7. Doors & Windows',    hint: 'Install openings on both floors.', correct: ['wood', 'glass', 'steel'], points: 90 },
      { id: 'paint',    title: '8. Painting & Finish',  hint: 'Final painting and finishing.', correct: ['paint', 'cement'], points: 110 }
    ]
  },
  3: {
    name: 'Four Storey +',
    time: 90,
    unlockCost: 8000,
    stages: [
      { id: 'dig',      title: '1. Deep Foundation',    hint: 'High-rise needs deep reinforced foundation.', correct: ['concrete', 'steel'], points: 100 },
      { id: 'pour',     title: '2. Pile & Concrete',    hint: 'Heavy concrete + steel reinforcement.', correct: ['concrete', 'steel'], points: 120 },
      { id: 'block',    title: '3. Core Structure',     hint: 'Only concrete & steel for the core.', correct: ['concrete', 'steel'], points: 110 },
      { id: 'slab',     title: '4. Multiple Slabs',     hint: 'Cast successive floor slabs.', correct: ['concrete', 'steel'], points: 140 },
      { id: 'block2',   title: '5. Upper Storeys',      hint: 'Continue strong walls upward.', correct: ['concrete', 'steel', 'brick'], points: 110 },
      { id: 'roof',     title: '6. Steel Roof System',  hint: 'Engineered steel roof only.', correct: ['steel'], points: 130 },
      { id: 'fitting',  title: '7. Full Fitting',       hint: 'Doors, windows, glass panels.', correct: ['glass', 'steel', 'wood'], points: 100 },
      { id: 'paint',    title: '8. Finishing',          hint: 'Paint and final finishes.', correct: ['paint', 'cement'], points: 120 }
    ]
  }
};

const MATERIALS = [
  { id: 'concrete', label: 'Concrete',   icon: '🧱', color: 0x9e9e9e },
  { id: 'brick',    label: 'Bricks',     icon: '🧱', color: 0xc62828 },
  { id: 'wood',     label: 'Wood',       icon: '🪵', color: 0x8d6e63 },
  { id: 'steel',    label: 'Steel',      icon: '⚙️', color: 0x546e7a },
  { id: 'roof',     label: 'Roof Tiles', icon: '🏠', color: 0xd32f2f },
  { id: 'cement',   label: 'Cement',     icon: '📦', color: 0xb0bec5 },
  { id: 'glass',    label: 'Glass',      icon: '🪟', color: 0x81d4fa },
  { id: 'paint',    label: 'Paint',      icon: '🎨', color: 0x7e57c2 }
];

// ===== STATE =====
let guestId = localStorage.getItem('ke-guest-id') || null;
let progress = {
  cash: 0,
  credits: 0,
  stars: { 1: 0, 2: 0, 3: 0 },
  unlocked: { 1: true, 2: false, 3: false },
  lastLevel: 1,
  totalSold: 0
};

let currentLevel = 1;
let currentStageIndex = 0;
let score = 0;
let timeLeft = 120;
let timerId = null;
let stageQuality = []; // track quality per stage for valuation
let isCollapsing = false;
let houseValue = 0;

// Three.js
let scene, camera, renderer, controls, houseGroup;
let particles = [];

// DOM
const $ = s => document.querySelector(s);
const screens = {
  home: $('#screen-home'),
  levels: $('#screen-levels'),
  howto: $('#screen-howto'),
  game: $('#screen-game')
};

// ===== PROGRESS (local + server) =====
async function loadProgress() {
  // local first
  try {
    const raw = localStorage.getItem('ke-progress');
    if (raw) progress = { ...progress, ...JSON.parse(raw) };
  } catch (e) {}

  // try server
  try {
    const res = await fetch('/api/progress/load', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestId })
    });
    if (res.ok) {
      const data = await res.json();
      guestId = data.guestId;
      localStorage.setItem('ke-guest-id', guestId);
      if (data.progress) {
        progress = { ...progress, ...data.progress };
        // keep local cash if higher (offline play)
        const localCash = JSON.parse(localStorage.getItem('ke-progress') || '{}').cash || 0;
        if (localCash > progress.cash) progress.cash = localCash;
      }
    }
  } catch (e) {
    // offline OK
    if (!guestId) {
      guestId = 'guest-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('ke-guest-id', guestId);
    }
  }
  saveProgressLocal();
  updateCashUI();
  updateLevelCards();
}

function saveProgressLocal() {
  localStorage.setItem('ke-progress', JSON.stringify(progress));
}

async function saveProgressServer() {
  saveProgressLocal();
  try {
    await fetch('/api/progress/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestId, progress })
    });
  } catch (e) {}
}

function updateCashUI() {
  const c = progress.cash || 0;
  $('#home-cash').textContent = c.toLocaleString();
  $('#levels-cash').textContent = c.toLocaleString();
  const gc = $('#game-cash');
  if (gc) gc.textContent = c.toLocaleString();
}

function updateLevelCards() {
  document.querySelectorAll('.level-card').forEach(card => {
    const lvl = parseInt(card.dataset.level);
    const cost = parseInt(card.dataset.cost || 0);
    if (progress.unlocked[lvl]) {
      card.classList.remove('locked');
      card.classList.add('unlocked');
      const lock = card.querySelector('.lock');
      if (lock) lock.remove();
    } else {
      card.classList.add('locked');
      card.classList.remove('unlocked');
    }
    const starsEl = card.querySelector('.stars') || document.createElement('div');
    starsEl.className = 'stars';
    starsEl.textContent = '★'.repeat(progress.stars[lvl] || 0) + '☆'.repeat(3 - (progress.stars[lvl] || 0));
    if (!card.querySelector('.stars')) card.appendChild(starsEl);
  });
}

// ===== SCREENS =====
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
  if (name === 'levels') updateLevelCards();
  updateCashUI();
}

// ===== THREE.JS =====
function initThree() {
  const canvas = $('#game-canvas');
  const wrap = $('#canvas-wrap');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 28, 60);

  camera = new THREE.PerspectiveCamera(45, wrap.clientWidth / wrap.clientHeight, 0.1, 100);
  camera.position.set(11, 10, 15);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minDistance = 7;
  controls.maxDistance = 30;
  controls.target.set(0, 2.5, 0);
  controls.enablePan = false;

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sun = new THREE.DirectionalLight(0xfff8e7, 1.15);
  sun.position.set(12, 22, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -16;
  sun.shadow.camera.right = sun.shadow.camera.top = 16;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: 0x5d9c45, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const plot = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 10),
    new THREE.MeshStandardMaterial({ color: 0xc2a06a, roughness: 1 })
  );
  plot.rotation.x = -Math.PI / 2;
  plot.position.y = 0.02;
  scene.add(plot);

  houseGroup = new THREE.Group();
  scene.add(houseGroup);

  window.addEventListener('resize', () => {
    camera.aspect = wrap.clientWidth / wrap.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  });

  (function loop() {
    requestAnimationFrame(loop);
    controls.update();
    // debris physics
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.velocity.y -= 0.014;
      p.mesh.position.add(p.velocity);
      p.mesh.rotation.x += p.rot.x;
      p.mesh.rotation.y += p.rot.y;
      p.life--;
      if (p.life <= 0) {
        houseGroup.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  })();
}

function clearHouse() {
  while (houseGroup.children.length) houseGroup.remove(houseGroup.children[0]);
  particles = [];
  isCollapsing = false;
}

// Visual builders for each stage type
function visDig() {
  // hole
  const hole = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 0.6, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x5d4037 })
  );
  hole.position.set(0, -0.2, 0);
  houseGroup.add(hole);
}
function visPour() {
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.7 })
  );
  base.position.set(0, 0.28, 0);
  base.castShadow = true;
  houseGroup.add(base);
  // wet look cylinders as "pouring"
  for (let i = -2; i <= 2; i++) {
    const wet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.2, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x90a4ae, transparent: true, opacity: 0.7 })
    );
    wet.position.set(i * 1.2, 0.55, (i % 2) * 0.8);
    houseGroup.add(wet);
  }
}
function visBlock(level, upper = false) {
  const h = level === 1 ? 2.8 : upper ? 2.6 : 2.8;
  const y0 = upper ? 3.6 : 0.55;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5e6d3, roughness: 0.8 });
  const front = new THREE.Mesh(new THREE.BoxGeometry(7.2, h, 0.28), wallMat);
  front.position.set(0, y0 + h / 2, 2.85);
  front.castShadow = true;
  houseGroup.add(front);
  const back = front.clone(); back.position.z = -2.85; houseGroup.add(back);
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 5.7), wallMat);
  side.position.set(-3.45, y0 + h / 2, 0); side.castShadow = true; houseGroup.add(side);
  const side2 = side.clone(); side2.position.x = 3.45; houseGroup.add(side2);
}
function visSlab(level) {
  const y = level >= 3 ? 6.5 : 3.5;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 0.25, 5.9),
    new THREE.MeshStandardMaterial({ color: 0x90a4ae, roughness: 0.85 })
  );
  slab.position.set(0, y, 0);
  slab.castShadow = true;
  houseGroup.add(slab);
}
function visRoof(level, steel = false) {
  const baseH = level === 1 ? 3.4 : level === 2 ? 6.2 : 9.5;
  const mat = new THREE.MeshStandardMaterial({
    color: steel ? 0x607d8b : 0xc62828,
    metalness: steel ? 0.65 : 0.1,
    roughness: steel ? 0.35 : 0.7
  });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2.1, 4), mat);
  roof.position.set(0, baseH + 1.0, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  houseGroup.add(roof);
}
function visFitting(level) {
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.05, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x5d4037 })
  );
  door.position.set(0, 1.6, 3.0);
  houseGroup.add(door);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x81d4fa, transparent: true, opacity: 0.5, roughness: 0.1 });
  const wins = [[-2.1, 2.1, 3.0], [2.1, 2.1, 3.0]];
  if (level >= 2) wins.push([-2.1, 4.8, 3.0], [2.1, 4.8, 3.0]);
  if (level >= 3) wins.push([-2.1, 7.5, 3.0], [2.1, 7.5, 3.0]);
  wins.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.05, 0.1), glassMat);
    w.position.set(x, y, z);
    houseGroup.add(w);
  });
}
function visPaint() {
  // repaint walls slightly brighter
  houseGroup.children.forEach(c => {
    if (c.material && c.material.color && c.geometry?.type === 'BoxGeometry') {
      const col = c.material.color.getHex();
      if (col === 0xf5e6d3) c.material.color.setHex(0xfff3e0);
    }
  });
}

function applyStageVisual(stageId, level) {
  switch (stageId) {
    case 'dig': visDig(); break;
    case 'pour': visPour(); break;
    case 'block': visBlock(level, false); break;
    case 'block2': visBlock(level, true); break;
    case 'slab': visSlab(level); break;
    case 'roof': visRoof(level, true); break;
    case 'fitting': visFitting(level); break;
    case 'paint': visPaint(); break;
  }
}

function triggerCollapse() {
  if (isCollapsing) return;
  isCollapsing = true;
  const meshes = [...houseGroup.children];
  houseGroup.clear();
  meshes.forEach(mesh => {
    for (let i = 0; i < 4; i++) {
      const s = 0.25 + Math.random() * 0.6;
      const d = new THREE.Mesh(
        new THREE.BoxGeometry(s, s * 0.7, s * 0.9),
        mesh.material?.clone?.() || new THREE.MeshStandardMaterial({ color: 0xaaaaaa })
      );
      d.position.copy(mesh.position);
      d.position.x += (Math.random() - 0.5) * 2.5;
      d.position.y += Math.random() * 2;
      d.position.z += (Math.random() - 0.5) * 2.5;
      houseGroup.add(d);
      particles.push({
        mesh: d,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.12 + Math.random() * 0.25, (Math.random() - 0.5) * 0.3),
        rot: new THREE.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, 0),
        life: 80 + Math.random() * 50
      });
    }
  });
  setTimeout(() => $('#collapse-overlay').classList.remove('hidden'), 800);
}

// ===== GAME FLOW =====
function startLevel(level) {
  currentLevel = level;
  currentStageIndex = 0;
  score = 0;
  stageQuality = [];
  timeLeft = LEVELS[level].time;
  isCollapsing = false;
  houseValue = 0;

  $('#game-level-label').textContent = `Level ${level} • ${LEVELS[level].name}`;
  $('#game-score').textContent = '0';
  updateCashUI();
  updateTimerDisplay();
  renderStageIndicators();
  renderMaterials();
  updateHint();

  clearHouse();
  showScreen('game');
  camera.position.set(11, 10, 15);
  controls.target.set(0, 2.5, 0);

  startTimer();
  ['collapse-overlay', 'value-overlay', 'sold-overlay', 'credits-overlay'].forEach(id => {
    $(`#${id}`).classList.add('hidden');
  });
}

function renderStageIndicators() {
  const el = $('#stage-indicator');
  el.innerHTML = '';
  LEVELS[currentLevel].stages.forEach((s, i) => {
    const d = document.createElement('div');
    d.className = 'stage' + (i === currentStageIndex ? ' active' : i < currentStageIndex ? ' done' : '');
    d.textContent = s.title.split('. ')[1] || s.title;
    el.appendChild(d);
  });
}

function updateHint() {
  const stage = LEVELS[currentLevel].stages[currentStageIndex];
  const box = $('#hint-box');
  const title = $('#stage-title');
  if (stage) {
    box.textContent = stage.hint;
    title.textContent = stage.title;
    box.style.opacity = '1';
  } else {
    box.style.opacity = '0';
  }
}

function renderMaterials() {
  const row = $('#materials-row');
  row.innerHTML = '';
  MATERIALS.forEach(m => {
    const btn = document.createElement('button');
    btn.className = 'mat-btn';
    btn.innerHTML = `<span class="icon">${m.icon}</span><span class="label">${m.label}</span>`;
    btn.onclick = () => onMaterialSelect(m.id);
    row.appendChild(btn);
  });
}

function onMaterialSelect(matId) {
  if (isCollapsing) return;
  const stages = LEVELS[currentLevel].stages;
  if (currentStageIndex >= stages.length) return;

  const stage = stages[currentStageIndex];
  const correct = stage.correct.includes(matId);

  if (correct) {
    const pts = stage.points + Math.floor(timeLeft * 0.3);
    score += pts;
    stageQuality.push(1.0);
    $('#game-score').textContent = score;
    applyStageVisual(stage.id, currentLevel);
    currentStageIndex++;
    renderStageIndicators();
    updateHint();

    if (currentStageIndex >= stages.length) {
      stopTimer();
      finishBuilding();
    }
  } else {
    stopTimer();
    triggerCollapse();
  }
}

function finishBuilding() {
  // Valuation formula
  const base = currentLevel === 1 ? 2500 : currentLevel === 2 ? 5500 : 12000;
  const qualityMul = stageQuality.reduce((a, b) => a + b, 0) / stageQuality.length;
  const timeBonus = Math.floor(timeLeft * 15);
  const scoreBonus = Math.floor(score * 1.2);
  houseValue = Math.floor(base * qualityMul + timeBonus + scoreBonus);

  // Stars
  let earned = 1;
  if (timeLeft > LEVELS[currentLevel].time * 0.35) earned = 2;
  if (timeLeft > LEVELS[currentLevel].time * 0.55 && score > 600) earned = 3;
  progress.stars[currentLevel] = Math.max(progress.stars[currentLevel] || 0, earned);
  saveProgressLocal();

  $('#quality-score').textContent = Math.round(qualityMul * 100) + '%';
  $('#house-value').textContent = houseValue.toLocaleString();
  $('#value-msg').textContent = `Level ${currentLevel} ${LEVELS[currentLevel].name} finished with ${earned} star(s).`;
  setTimeout(() => $('#value-overlay').classList.remove('hidden'), 500);
}

function sellHouse() {
  progress.cash = (progress.cash || 0) + houseValue;
  progress.totalSold = (progress.totalSold || 0) + houseValue;
  saveProgressServer();
  updateCashUI();

  $('#sold-amount').textContent = '₦' + houseValue.toLocaleString();
  $('#new-cash').textContent = progress.cash.toLocaleString();
  $('#value-overlay').classList.add('hidden');
  $('#sold-overlay').classList.remove('hidden');
}

function tryUnlockLevel(level) {
  const cost = LEVELS[level].unlockCost || 0;
  if (progress.unlocked[level]) {
    startLevel(level);
    return;
  }
  if (progress.cash >= cost) {
    progress.cash -= cost;
    progress.unlocked[level] = true;
    saveProgressServer();
    updateCashUI();
    updateLevelCards();
    startLevel(level);
  } else {
    // not enough – open credits
    $('#credits-overlay').classList.remove('hidden');
  }
}

// ===== TIMER =====
function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    timeLeft--;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      stopTimer();
      triggerCollapse();
    }
  }, 1000);
}
function stopTimer() {
  if (timerId) { clearInterval(timerId); timerId = null; }
}
function updateTimerDisplay() {
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  $('#game-time').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ===== PAYSTACK =====
async function buyCredits() {
  const status = $('#pay-status');
  status.textContent = 'Preparing payment…';
  try {
    const res = await fetch('/api/paystack/initialize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestId, email: `guest-${(guestId || 'x').slice(0, 8)}@knowsoft.org.uk` })
    });
    const data = await res.json();
    if (data.authorization_url) {
      status.textContent = 'Redirecting to Paystack…';
      window.location.href = data.authorization_url;
    } else {
      status.textContent = data.error || 'Could not start payment. Check server Paystack keys.';
    }
  } catch (e) {
    status.textContent = 'Network error. Try again later.';
  }
}

async function checkPaymentReturn() {
  const params = new URLSearchParams(location.search);
  if (params.get('payment') === 'success' && params.get('ref')) {
    const ref = params.get('ref');
    try {
      const res = await fetch(`/api/paystack/verify/${ref}`);
      const data = await res.json();
      if (data.ok) {
        progress = { ...progress, ...data.progress };
        saveProgressLocal();
        updateCashUI();
        alert(`Payment successful! +${data.creditsAdded} credits and ₦${data.cashBonus} cash added.`);
      }
    } catch (e) {}
    // clean URL
    history.replaceState({}, '', '/');
  }
}

// ===== BINDINGS =====
function bindUI() {
  $('#btn-play').onclick = () => showScreen('levels');
  $('#btn-how').onclick = () => showScreen('howto');
  $('#btn-howto-play').onclick = () => showScreen('levels');
  $('#btn-back-home').onclick = () => showScreen('home');
  $('#btn-back-howto').onclick = () => showScreen('home');
  $('#btn-home-game').onclick = () => { stopTimer(); showScreen('home'); };

  document.querySelectorAll('.level-card').forEach(card => {
    card.onclick = () => tryUnlockLevel(parseInt(card.dataset.level));
  });

  $('#btn-restart').onclick = () => {
    $('#collapse-overlay').classList.add('hidden');
    startLevel(currentLevel);
  };

  $('#btn-sell').onclick = sellHouse;
  $('#btn-keep-building').onclick = () => {
    $('#value-overlay').classList.add('hidden');
    showScreen('levels');
  };
  $('#btn-next-after-sell').onclick = () => {
    $('#sold-overlay').classList.add('hidden');
    showScreen('levels');
  };

  $('#btn-buy-credits-home').onclick = () => {
    showScreen('game'); // reuse overlay
    $('#credits-overlay').classList.remove('hidden');
  };
  $('#btn-paystack').onclick = buyCredits;
  $('#btn-close-credits').onclick = () => $('#credits-overlay').classList.add('hidden');
}

// ===== INIT =====
bindUI();
initThree();
loadProgress().then(() => {
  checkPaymentReturn();
  updateCashUI();
  updateLevelCards();
});
console.log('Knowsoft Engineer v2 ready');
