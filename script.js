/**
 * MANUPA — Jogo Educacional de Conquista Territorial (Paper.io 2 Style)
 * Autora: Emanuelly | Turma: 9B | Disciplinas: Ciências e Geografia
 */

// =========================================================================
// 1. METADADOS DO MANIFEST ESCOLAR E INTEGRAÇÃO POSTMESSAGE
// =========================================================================
const GAME_MANIFEST = {
  name: "Manupa",
  short_name: "Manupa",
  version: "1.0.0",
  author: "Emanuelly",
  grade_class: "9B",
  disciplines: ["Ciências", "Geografia"],
  theme: "Fauna e Biomas do Brasil — Satélite Orbital",
  duration_seconds: 180,
  missions_count: 5,
  offline_ready: true
};

document.getElementById('manifestContent').textContent = JSON.stringify(GAME_MANIFEST, null, 2);

function notifySchoolPortal(eventType, payload = {}) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: eventType,
        game: GAME_MANIFEST.name,
        author: GAME_MANIFEST.author,
        class: GAME_MANIFEST.grade_class,
        disciplines: GAME_MANIFEST.disciplines,
        timestamp: Date.now(),
        ...payload
      }, '*');
    }
  } catch (e) {
    // Ignora restrições de sandbox quando aberto localmente
  }
}

// =========================================================================
// 2. SINTETIZADOR DE ÁUDIO OFFLINE (WEB AUDIO API)
// =========================================================================
const SoundEngine = {
  ctx: null,
  muted: false,
  lastHunterSound: 0,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  playTone(freq, type = 'sine', duration = 0.15, vol = 0.12, slideTo = null) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  },

  playCapture() {
    this.playTone(440, 'triangle', 0.14, 0.14, 660);
    setTimeout(() => this.playTone(660, 'sine', 0.18, 0.12, 880), 70);
  },

  playAnimalCorrect() {
    this.playTone(523.25, 'sine', 0.12, 0.15);
    setTimeout(() => this.playTone(659.25, 'sine', 0.12, 0.15), 90);
    setTimeout(() => this.playTone(783.99, 'triangle', 0.25, 0.16), 180);
  },

  playAnimalWrong() {
    this.playTone(220, 'sawtooth', 0.22, 0.13, 140);
  },

  playMissionUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.22, 0.15), idx * 95);
    });
  },

  playHunterAlert() {
    const now = performance.now();
    if (now - this.lastHunterSound < 2800) return;
    this.lastHunterSound = now;
    this.playTone(740, 'square', 0.09, 0.06, 580);
  },

  playExplosion() {
    this.playTone(180, 'sawtooth', 0.45, 0.22, 42);
  }
};

// =========================================================================
// 3. DADOS GEOGRÁFICOS DO BRASIL, BIOMAS, CAPITAIS E FAUNA
// =========================================================================
const GRID_SIZE = 86;
const CELL_PX = 28;

const BRAZIL_POLYGON = [
  [0.37, 0.05], [0.44, 0.06], [0.49, 0.10], [0.55, 0.11],
  [0.62, 0.16], [0.72, 0.22], [0.83, 0.26], [0.91, 0.31],
  [0.92, 0.39], [0.87, 0.48], [0.82, 0.56], [0.80, 0.64],
  [0.73, 0.69], [0.65, 0.72], [0.61, 0.79], [0.57, 0.87],
  [0.51, 0.94], [0.46, 0.90], [0.45, 0.82], [0.48, 0.75],
  [0.44, 0.68], [0.38, 0.63], [0.35, 0.54], [0.27, 0.50],
  [0.16, 0.48], [0.10, 0.43], [0.12, 0.35], [0.19, 0.28],
  [0.21, 0.18], [0.29, 0.13], [0.33, 0.08]
];

const BIOME_COLORS = {
  amazonia: { base: '#0b3b24', light: '#14532d', neon: '#10b981', name: 'Amazônia (Norte)' },
  caatinga: { base: '#5c4018', light: '#785320', neon: '#f59e0b', name: 'Caatinga (Nordeste)' },
  cerrado: { base: '#3f4d1c', light: '#566824', neon: '#a3e635', name: 'Cerrado (Centro-Oeste)' },
  pantanal: { base: '#1e463a', light: '#285e4e', neon: '#2dd4bf', name: 'Pantanal (Centro-Oeste)' },
  mata_atlantica: { base: '#124734', light: '#1a6349', neon: '#34d399', name: 'Mata Atlântica (Sudeste/Sul)' },
  pampa: { base: '#2c5228', light: '#3b6e35', neon: '#4ade80', name: 'Pampa (Sul)' }
};

const RIVERS = [
  { name: 'Rio Amazonas', pts: [[0.14, 0.31], [0.26, 0.29], [0.39, 0.27], [0.52, 0.24], [0.61, 0.20]] },
  { name: 'Rio Negro', pts: [[0.23, 0.16], [0.31, 0.22], [0.39, 0.27]] },
  { name: 'Rio Madeira', pts: [[0.22, 0.46], [0.31, 0.38], [0.41, 0.29]] },
  { name: 'Rio São Francisco', pts: [[0.67, 0.60], [0.71, 0.48], [0.76, 0.38], [0.86, 0.35]] },
  { name: 'Rio Paraná', pts: [[0.59, 0.56], [0.53, 0.67], [0.49, 0.77]] }
];

const STATE_CAPITALS = [
  { uf: 'AM', city: 'Manaus', x: 0.38, y: 0.26 },
  { uf: 'PA', city: 'Belém', x: 0.61, y: 0.22 },
  { uf: 'RR', city: 'Boa Vista', x: 0.36, y: 0.09 },
  { uf: 'AP', city: 'Macapá', x: 0.54, y: 0.14 },
  { uf: 'AC', city: 'Rio Branco', x: 0.15, y: 0.42 },
  { uf: 'RO', city: 'Porto Velho', x: 0.26, y: 0.42 },
  { uf: 'TO', city: 'Palmas', x: 0.60, y: 0.40 },
  { uf: 'MA', city: 'São Luís', x: 0.69, y: 0.23 },
  { uf: 'PI', city: 'Teresina', x: 0.74, y: 0.29 },
  { uf: 'CE', city: 'Fortaleza', x: 0.83, y: 0.27 },
  { uf: 'RN', city: 'Natal', x: 0.89, y: 0.31 },
  { uf: 'PB', city: 'João Pessoa', x: 0.90, y: 0.35 },
  { uf: 'PE', city: 'Recife', x: 0.89, y: 0.38 },
  { uf: 'AL', city: 'Maceió', x: 0.87, y: 0.41 },
  { uf: 'SE', city: 'Aracaju', x: 0.85, y: 0.44 },
  { uf: 'BA', city: 'Salvador', x: 0.81, y: 0.49 },
  { uf: 'MT', city: 'Cuiabá', x: 0.43, y: 0.48 },
  { uf: 'GO', city: 'Goiânia', x: 0.57, y: 0.54 },
  { uf: 'DF', city: 'Brasília', x: 0.60, y: 0.51 },
  { uf: 'MS', city: 'Campo Grande', x: 0.46, y: 0.61 },
  { uf: 'MG', city: 'Belo Horizonte', x: 0.69, y: 0.60 },
  { uf: 'ES', city: 'Vitória', x: 0.77, y: 0.61 },
  { uf: 'RJ', city: 'Rio de Janeiro', x: 0.72, y: 0.67 },
  { uf: 'SP', city: 'São Paulo', x: 0.63, y: 0.68 },
  { uf: 'PR', city: 'Curitiba', x: 0.57, y: 0.74 },
  { uf: 'SC', city: 'Florianópolis', x: 0.57, y: 0.80 },
  { uf: 'RS', city: 'Porto Alegre', x: 0.52, y: 0.87 }
];

const ANIMALS_CATALOG = [
  { id: 'onca_pintada', name: 'Onça-Pintada', group: 'Mamífero', biome: 'amazonia', regionLabel: 'Amazônia e Pantanal', emoji: '🐆', color: '#f59e0b' },
  { id: 'boto', name: 'Boto-Cor-de-Rosa', group: 'Mamífero', biome: 'amazonia', regionLabel: 'Rios da Amazônia', emoji: '🐬', color: '#f472b6' },
  { id: 'peixe_boi', name: 'Peixe-Boi', group: 'Mamífero', biome: 'amazonia', regionLabel: 'Bacia Amazônica', emoji: '🐋', color: '#38bdf8' },
  { id: 'pirarucu', name: 'Pirarucu', group: 'Peixe', biome: 'amazonia', regionLabel: 'Amazônia', emoji: '🐟', color: '#fb7185' },
  { id: 'arara_azul', name: 'Arara-Azul', group: 'Ave', biome: 'pantanal', regionLabel: 'Pantanal e Cerrado', emoji: '🦜', color: '#3b82f6' },
  { id: 'tucano', name: 'Tucano-Toco', group: 'Ave', biome: 'cerrado', regionLabel: 'Cerrado e Mata Atlântica', emoji: '🦤', color: '#fb923c' },
  { id: 'lobo_guara', name: 'Lobo-Guará', group: 'Mamífero', biome: 'cerrado', regionLabel: 'Cerrado (Centro-Oeste)', emoji: '🐺', color: '#ea580c' },
  { id: 'tamandua', name: 'Tamanduá-Bandeira', group: 'Mamífero', biome: 'cerrado', regionLabel: 'Cerrado', emoji: '🐜', color: '#94a3b8' },
  { id: 'jacare', name: 'Jacaré-do-Pantanal', group: 'Réptil', biome: 'pantanal', regionLabel: 'Pantanal', emoji: '🐊', color: '#22c55e' },
  { id: 'sucuri', name: 'Sucuri-Verde', group: 'Réptil', biome: 'pantanal', regionLabel: 'Pantanal e Amazônia', emoji: '🐍', color: '#4ade80' },
  { id: 'capivara', name: 'Capivara', group: 'Mamífero', biome: 'mata_atlantica', regionLabel: 'Mata Atlântica e Pantanal', emoji: '🦫', color: '#d97706' },
  { id: 'mico_leao', name: 'Mico-Leão-Dourado', group: 'Mamífero', biome: 'mata_atlantica', regionLabel: 'Mata Atlântica (RJ)', emoji: '🐒', color: '#facc15' },
  { id: 'tatu_bola', name: 'Tatu-Bola', group: 'Mamífero', biome: 'caatinga', regionLabel: 'Caatinga (Nordeste)', emoji: '🦔', color: '#d6d3d1' },
  { id: 'quero_quero', name: 'Quero-Quero', group: 'Ave', biome: 'pampa', regionLabel: 'Pampa (Região Sul)', emoji: '🐦', color: '#a8a29e' }
];

const MISSIONS = [
  {
    title: 'Missão 1: Mamíferos Aquáticos e da Floresta Amazônica',
    targetIds: ['onca_pintada', 'boto', 'peixe_boi'],
    hint: 'Procure na Região Norte (Amazônia)!'
  },
  {
    title: 'Missão 2: Aves Símbolo do Pantanal e Cerrado',
    targetIds: ['arara_azul', 'tucano', 'arara_azul'],
    hint: 'Sobrevoe o Centro-Oeste brasileiro!'
  },
  {
    title: 'Missão 3: Grandes Répteis das Áreas Alagadas',
    targetIds: ['jacare', 'sucuri', 'jacare'],
    hint: 'Investigue o Pantanal e os rios do Centro-Oeste!'
  },
  {
    title: 'Missão 4: Fauna Ameaçada da Mata Atlântica',
    targetIds: ['mico_leao', 'capivara', 'mico_leao'],
    hint: 'Explore a faixa litorânea do Sudeste e Sul!'
  },
  {
    title: 'Missão 5: Sobreviventes da Caatinga e do Pampa',
    targetIds: ['tatu_bola', 'quero_quero', 'lobo_guara'],
    hint: 'Conecte o Nordeste semiárido aos campos do Sul!'
  }
];

const BOT_CONFIGS = [
  { id: 2, name: 'BOT-01 Alfa', color: '#ff2a6d' },
  { id: 3, name: 'BOT-02 Vênus', color: '#ff9e00' },
  { id: 4, name: 'BOT-03 Orion', color: '#b5179e' },
  { id: 5, name: 'BOT-04 Titan', color: '#f72585' },
  { id: 6, name: 'BOT-05 Draco', color: '#ff5400' },
  { id: 7, name: 'BOT-06 Vega', color: '#c77dff' },
  { id: 8, name: 'BOT-07 Pulsar', color: '#fb5607' }
];

// =========================================================================
// 4. ESTADO DO JOGO E GRIDS DE TERRITÓRIO
// =========================================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let validMask = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
let regionGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill('cerrado'));
let ownerGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
let trailGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
let totalValidCells = 1;
let mapOffscreenCanvas = null;

const gameState = {
  running: false,
  score: 0,
  timeLeft: 180,
  spawnShield: 2.5,
  missionIndex: 0,
  capturedInMission: [],
  entities: [],
  animalsOnMap: [],
  particles: [],
  clouds: [],
  anyBotHunting: false,
  lastTime: 0
};

// =========================================================================
// 5. GEOMETRIA DO MAPA DO BRASIL & TEXTURA DE SATÉLITE OFFLINE
// =========================================================================
function isPointInPolygon(nx, ny, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > ny) !== (yj > ny)) &&
      (nx < (xj - xi) * (ny - yi) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function determineBiome(nx, ny) {
  if (ny < 0.44 && nx < 0.63) return 'amazonia';
  if (nx >= 0.66 && ny >= 0.22 && ny <= 0.52) return 'caatinga';
  if (nx >= 0.36 && nx <= 0.49 && ny >= 0.49 && ny <= 0.66) return 'pantanal';
  if (ny >= 0.79) return 'pampa';
  if (nx >= 0.63 && ny >= 0.52) return 'mata_atlantica';
  return 'cerrado';
}

function buildBrazilMapData() {
  totalValidCells = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const nx = (c + 0.5) / GRID_SIZE;
      const ny = (r + 0.5) / GRID_SIZE;
      const inside = isPointInPolygon(nx, ny, BRAZIL_POLYGON);
      validMask[r][c] = inside;
      if (inside) {
        totalValidCells++;
        regionGrid[r][c] = determineBiome(nx, ny);
      }
    }
  }

  gameState.clouds = Array.from({ length: 14 }, () => ({
    x: Math.random() * GRID_SIZE * CELL_PX,
    y: Math.random() * GRID_SIZE * CELL_PX,
    rx: 95 + Math.random() * 140,
    ry: 45 + Math.random() * 65,
    vx: 4 + Math.random() * 7
  }));

  renderSatelliteMapCache();
}

function renderSatelliteMapCache() {
  const worldW = GRID_SIZE * CELL_PX;
  const worldH = GRID_SIZE * CELL_PX;
  mapOffscreenCanvas = document.createElement('canvas');
  mapOffscreenCanvas.width = worldW;
  mapOffscreenCanvas.height = worldH;
  const mctx = mapOffscreenCanvas.getContext('2d');

  const oceanGrad = mctx.createRadialGradient(worldW * 0.55, worldH * 0.45, 120, worldW * 0.5, worldH * 0.5, worldW * 0.85);
  oceanGrad.addColorStop(0, '#071b34');
  oceanGrad.addColorStop(0.55, '#041022');
  oceanGrad.addColorStop(1, '#020712');
  mctx.fillStyle = oceanGrad;
  mctx.fillRect(0, 0, worldW, worldH);

  mctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  mctx.lineWidth = 1;
  for (let i = 0; i <= worldW; i += CELL_PX * 6) {
    mctx.beginPath(); mctx.moveTo(i, 0); mctx.lineTo(i, worldH); mctx.stroke();
    mctx.beginPath(); mctx.moveTo(0, i); mctx.lineTo(worldW, i); mctx.stroke();
  }

  mctx.save();
  mctx.setLineDash([8, 6]);
  mctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
  mctx.lineWidth = 1.5;
  const eqY = worldH * 0.14;
  mctx.beginPath(); mctx.moveTo(0, eqY); mctx.lineTo(worldW, eqY); mctx.stroke();
  const tropY = worldH * 0.69;
  mctx.beginPath(); mctx.moveTo(0, tropY); mctx.lineTo(worldW, tropY); mctx.stroke();
  mctx.restore();

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!validMask[r][c]) continue;
      const biome = BIOME_COLORS[regionGrid[r][c]];
      const noise = ((Math.sin(r * 12.9898 + c * 78.233) * 43758.5453) % 1 + 1) % 1;
      mctx.fillStyle = noise > 0.48 ? biome.base : biome.light;
      mctx.fillRect(c * CELL_PX, r * CELL_PX, CELL_PX + 0.6, CELL_PX + 0.6);

      const isEdge = !validMask[r - 1]?.[c] || !validMask[r + 1]?.[c] || !validMask[r]?.[c - 1] || !validMask[r]?.[c + 1];
      if (isEdge) {
        mctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        mctx.fillRect(c * CELL_PX, r * CELL_PX, CELL_PX, CELL_PX);
      }
    }
  }

  mctx.save();
  mctx.beginPath();
  BRAZIL_POLYGON.forEach(([nx, ny], idx) => {
    const px = nx * worldW;
    const py = ny * worldH;
    if (idx === 0) mctx.moveTo(px, py);
    else mctx.lineTo(px, py);
  });
  mctx.closePath();
  mctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  mctx.lineWidth = 4;
  mctx.stroke();
  mctx.restore();

  for (const river of RIVERS) {
    mctx.save();
    mctx.beginPath();
    river.pts.forEach(([nx, ny], idx) => {
      const px = nx * worldW;
      const py = ny * worldH;
      if (idx === 0) mctx.moveTo(px, py);
      else mctx.lineTo(px, py);
    });
    mctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
    mctx.lineWidth = 5;
    mctx.lineCap = 'round';
    mctx.lineJoin = 'round';
    mctx.stroke();
    mctx.restore();
  }

  for (const cap of STATE_CAPITALS) {
    const cx = cap.x * worldW;
    const cy = cap.y * worldH;

    const cityGlow = mctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
    cityGlow.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
    cityGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.35)');
    cityGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    mctx.fillStyle = cityGlow;
    mctx.beginPath();
    mctx.arc(cx, cy, 24, 0, Math.PI * 2);
    mctx.fill();

    mctx.fillStyle = '#fef08a';
    mctx.beginPath();
    mctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    mctx.fill();

    mctx.font = '700 11px Inter, sans-serif';
    mctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
    mctx.textAlign = 'center';
    mctx.fillText(cap.uf, cx, cy - 7);
  }
}

// =========================================================================
// 6. CRIAÇÃO DE ENTIDADES, TERRITÓRIOS INICIAIS E IA DOS 7 ROBÔS CAÇADORES
// =========================================================================
function findSafeSpawn(preferredR, preferredC, minDistFrom = null, minD = 16, maxD = 42) {
  let best = { r: preferredR, c: preferredC };
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < 260; attempt++) {
    const r = 6 + Math.floor(Math.random() * (GRID_SIZE - 12));
    const c = 6 + Math.floor(Math.random() * (GRID_SIZE - 12));

    let blockFree = true;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (!validMask[rr]?.[cc] || ownerGrid[rr][cc] !== 0) {
          blockFree = false;
          break;
        }
      }
      if (!blockFree) break;
    }
    if (!blockFree) continue;

    let score = -Math.hypot(r - preferredR, c - preferredC) * 0.4;
    if (minDistFrom) {
      const d = Math.hypot(r - minDistFrom.r, c - minDistFrom.c);
      if (d < minD || d > maxD) continue;
      score += 50 - Math.abs(d - 26);
    }

    if (score > bestScore) {
      bestScore = score;
      best = { r, c };
    }
  }
  return best;
}

function claimInitialBase(entityId, centerR, centerC) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const rr = centerR + dr;
      const cc = centerC + dc;
      if (validMask[rr]?.[cc]) {
        ownerGrid[rr][cc] = entityId;
      }
    }
  }
}

function createEntity(id, name, color, isPlayer, spawn) {
  claimInitialBase(id, spawn.r, spawn.c);
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ];
  const startDir = dirs[Math.floor(Math.random() * dirs.length)];
  const baseSpeed = isPlayer ? 4.4 : 3.75 + Math.random() * 0.35;

  return {
    id,
    name,
    color,
    isPlayer,
    x: spawn.c + 0.5,
    y: spawn.r + 0.5,
    dirX: isPlayer ? 1 : startDir.x,
    dirY: isPlayer ? 0 : startDir.y,
    baseSpeed,
    speed: baseSpeed,
    trail: [],
    alive: true,
    isHunting: false,
    aiTimer: 0.35 + Math.random() * 0.4,
    aiTargetTrailLen: 6 + Math.floor(Math.random() * 5),
    respawnTimer: 0
  };
}

function updateBotAI(bot, dt) {
  bot.aiTimer -= dt;
  const r = Math.floor(bot.y);
  const c = Math.floor(bot.x);
  const inOwnTerritory = ownerGrid[r]?.[c] === bot.id;

  const player = gameState.entities[0];
  const playerExposed = player && player.alive && player.trail.length > 0 && gameState.spawnShield <= 0;

  let huntTarget = null;
  if (playerExposed) {
    let bestTargetDist = 24;
    const vulnerablePoints = [{ r: Math.floor(player.y), c: Math.floor(player.x) }, ...player.trail];
    for (const pt of vulnerablePoints) {
      const d = Math.hypot(pt.c + 0.5 - bot.x, pt.r + 0.5 - bot.y);
      if (d < bestTargetDist) {
        bestTargetDist = d;
        huntTarget = pt;
      }
    }
  }

  bot.isHunting = Boolean(huntTarget);
  bot.speed = bot.isHunting ? Math.min(4.15, bot.baseSpeed * 1.07) : bot.baseSpeed;

  if (bot.aiTimer > 0 && validMask[r + bot.dirY]?.[c + bot.dirX]) {
    return;
  }
  bot.aiTimer = bot.isHunting ? 0.22 : (0.35 + Math.random() * 0.45);

  const candidates = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ].filter(d => !(d.x === -bot.dirX && d.y === -bot.dirY));

  let homeTarget = null;
  if (!inOwnTerritory && !bot.isHunting && bot.trail.length >= bot.aiTargetTrailLen) {
    let minHomeDist = Infinity;
    for (let rr = Math.max(0, r - 22); rr <= Math.min(GRID_SIZE - 1, r + 22); rr++) {
      for (let cc = Math.max(0, c - 22); cc <= Math.min(GRID_SIZE - 1, c + 22); cc++) {
        if (ownerGrid[rr][cc] === bot.id) {
          const d = Math.hypot(cc - c, rr - r);
          if (d < minHomeDist) {
            minHomeDist = d;
            homeTarget = { r: rr, c: cc };
          }
        }
      }
    }
  }

  let bestDir = candidates[0] || { x: bot.dirX, y: bot.dirY };
  let bestScore = -Infinity;

  for (const d of candidates) {
    const nr = r + d.y;
    const nc = c + d.x;
    const nr2 = r + d.y * 2;
    const nc2 = c + d.x * 2;

    if (!validMask[nr]?.[nc]) continue;

    let score = (Math.random() - 0.5) * 6;
    if (!validMask[nr2]?.[nc2]) score -= 35;
    if (trailGrid[nr][nc] === bot.id) score -= 120;

    if (huntTarget) {
      const distBefore = Math.hypot(huntTarget.c - c, huntTarget.r - r);
      const distAfter = Math.hypot(huntTarget.c - nc, huntTarget.r - nr);
      score += (distBefore - distAfter) * 28;
    } else if (homeTarget) {
      const distBefore = Math.hypot(homeTarget.c - c, homeTarget.r - r);
      const distAfter = Math.hypot(homeTarget.c - nc, homeTarget.r - nr);
      score += (distBefore - distAfter) * 22;
    } else if (ownerGrid[nr][nc] !== bot.id) {
      score += 8;
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = d;
    }
  }

  bot.dirX = bestDir.x;
  bot.dirY = bestDir.y;
}

// =========================================================================
// 7. CONQUISTA DE TERRITÓRIO (FLOOD-FILL POLIGONAL) E VERIFICAÇÃO DE FAUNA
// =========================================================================
function closeTerritoryAndCapture(entity) {
  const id = entity.id;
  for (const cell of entity.trail) {
    if (validMask[cell.r]?.[cell.c]) {
      ownerGrid[cell.r][cell.c] = id;
      trailGrid[cell.r][cell.c] = 0;
    }
  }
  entity.trail = [];

  const visited = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
  const queue = [];

  for (let i = 0; i < GRID_SIZE; i++) {
    if (ownerGrid[0][i] !== id) { visited[0][i] = true; queue.push([0, i]); }
    if (ownerGrid[GRID_SIZE - 1][i] !== id) { visited[GRID_SIZE - 1][i] = true; queue.push([GRID_SIZE - 1, i]); }
    if (ownerGrid[i][0] !== id) { visited[i][0] = true; queue.push([i, 0]); }
    if (ownerGrid[i][GRID_SIZE - 1] !== id) { visited[i][GRID_SIZE - 1] = true; queue.push([i, GRID_SIZE - 1]); }
  }

  let head = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (head < queue.length) {
    const [cr, cc] = queue[head++];
    for (const [dr, dc] of dirs) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && !visited[nr][nc] && ownerGrid[nr][nc] !== id) {
        visited[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
  }

  let newlyClaimed = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (validMask[r][c] && !visited[r][c] && ownerGrid[r][c] !== id) {
        ownerGrid[r][c] = id;
        newlyClaimed++;
      }
    }
  }

  if (entity.isPlayer) {
    SoundEngine.playCapture();
    gameState.score += Math.max(15, newlyClaimed * 6);
    checkAnimalsInsidePlayerTerritory();
    updateHUD();
  }
}

function wipeEntityCompletely(entity) {
  const id = entity.id;
  for (const cell of entity.trail) {
    if (trailGrid[cell.r]?.[cell.c] === id) {
      trailGrid[cell.r][cell.c] = 0;
    }
  }
  entity.trail = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (ownerGrid[r][c] === id) ownerGrid[r][c] = 0;
      if (trailGrid[r][c] === id) trailGrid[r][c] = 0;
    }
  }
}

// =========================================================================
// 8. SPAWN DE ANIMAIS, MISSÕES EDUCATIVAS E FEEDBACK
// =========================================================================
function populateAnimalsForCurrentMission() {
  gameState.animalsOnMap = [];
  const mission = MISSIONS[gameState.missionIndex];
  const player = gameState.entities[0];
  const pR = player ? Math.floor(player.y) : 40;
  const pC = player ? Math.floor(player.x) : 45;

  const spawnQueue = [...mission.targetIds];
  const distractors = ANIMALS_CATALOG.filter(a => !mission.targetIds.includes(a.id));
  for (let i = 0; i < 9; i++) {
    const pick = distractors[(i + gameState.missionIndex * 3) % distractors.length];
    spawnQueue.push(pick.id);
  }

  spawnQueue.forEach((animalId, idx) => {
    const meta = ANIMALS_CATALOG.find(a => a.id === animalId);
    if (!meta) return;

    let pos = null;
    for (let tries = 0; tries < 180; tries++) {
      const r = 7 + Math.floor(Math.random() * (GRID_SIZE - 14));
      const c = 7 + Math.floor(Math.random() * (GRID_SIZE - 14));
      if (!validMask[r][c] || ownerGrid[r][c] === 1) continue;
      const distP = Math.hypot(r - pR, c - pC);
      if (idx < 3 && (distP < 7 || distP > 34)) continue;
      const tooClose = gameState.animalsOnMap.some(a => Math.hypot(a.r - r, a.c - c) < 5);
      if (tooClose) continue;
      pos = { r, c };
      break;
    }
    if (!pos) pos = findSafeSpawn(pR, pC);

    gameState.animalsOnMap.push({
      uid: `${animalId}_${idx}_${Date.now()}`,
      ...meta,
      r: pos.r,
      c: pos.c,
      pulse: Math.random() * Math.PI * 2
    });
  });
}

function checkAnimalsInsidePlayerTerritory() {
  const mission = MISSIONS[gameState.missionIndex];
  const remaining = [];

  for (const animal of gameState.animalsOnMap) {
    if (ownerGrid[animal.r]?.[animal.c] === 1) {
      const targetSlot = mission.targetIds.findIndex(
        (tid, idx) => tid === animal.id && !gameState.capturedInMission[idx]
      );

      spawnBurstParticles((animal.c + 0.5) * CELL_PX, (animal.r + 0.5) * CELL_PX, animal.color, 22);

      if (targetSlot !== -1) {
        gameState.capturedInMission[targetSlot] = true;
        gameState.score += 250;
        SoundEngine.playAnimalCorrect();
        showEduToast(`✅ Excelente! ${animal.emoji} ${animal.name} (${animal.group} — ${animal.regionLabel}) capturado! +250 pts`, 'success');
      } else if (mission.targetIds.includes(animal.id)) {
        gameState.score += 100;
        SoundEngine.playCapture();
        showEduToast(`🌟 Bônus! Você cercou outro ${animal.name} (+100 pts)!`, 'success');
      } else {
        gameState.score = Math.max(0, gameState.score - 80);
        SoundEngine.playAnimalWrong();
        showEduToast(`⚠️ Atenção! ${animal.emoji} ${animal.name} é um ${animal.group} típico de: ${animal.regionLabel}. (-80 pts)`, 'warn');
      }
    } else {
      remaining.push(animal);
    }
  }

  gameState.animalsOnMap = remaining;

  if (gameState.capturedInMission.every(Boolean)) {
    if (gameState.missionIndex < MISSIONS.length - 1) {
      gameState.missionIndex++;
      gameState.capturedInMission = Array(MISSIONS[gameState.missionIndex].targetIds.length).fill(false);
      gameState.score += 400;
      SoundEngine.playMissionUp();
      populateAnimalsForCurrentMission();
      showEduToast(`🎉 Missão concluída! Avançando para a Missão ${gameState.missionIndex + 1}/5 (+400 pts)!`, 'success');
    } else {
      gameState.score += 600;
      SoundEngine.playMissionUp();
      finishGame(true, 'Parabéns! Você completou todas as 5 missões de Ciências e Geografia pelo Brasil!');
    }
  }
}

let toastTimeout = null;
function showEduToast(msg, kind = 'info') {
  const el = document.getElementById('eduToast');
  el.textContent = msg;
  el.classList.remove('hidden', 'border-amber-400/70', 'border-emerald-400/80', 'border-rose-400/80');
  if (kind === 'success') el.classList.add('border-emerald-400/80');
  else if (kind === 'warn') el.classList.add('border-rose-400/80');
  else el.classList.add('border-amber-400/70');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    el.classList.add('hidden');
  }, 4200);
}

function spawnBurstParticles(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 140;
    gameState.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 0.55 + Math.random() * 0.35,
      maxLife: 0.9,
      color,
      size: 3 + Math.random() * 3.5
    });
  }
}

// =========================================================================
// 9. ATUALIZAÇÃO DE FÍSICA, COLISÕES DE RASTRO E LOOP PRINCIPAL
// =========================================================================
function updateSimulation(dt) {
  gameState.timeLeft -= dt;
  if (gameState.spawnShield > 0) {
    gameState.spawnShield = Math.max(0, gameState.spawnShield - dt);
  }
  if (gameState.timeLeft <= 0) {
    gameState.timeLeft = 0;
    finishGame(true, 'Tempo esgotado! Confira sua conquista territorial e científica pelo Brasil.');
    return;
  }

  const worldW = GRID_SIZE * CELL_PX;
  for (const cl of gameState.clouds) {
    cl.x += cl.vx * dt;
    if (cl.x - cl.rx > worldW) cl.x = -cl.rx;
  }

  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }

  let anyHuntingNow = false;

  for (const ent of gameState.entities) {
    if (!ent.alive) {
      ent.respawnTimer -= dt;
      if (ent.respawnTimer <= 0 && !ent.isPlayer) {
        const player = gameState.entities[0];
        const pPos = player ? { r: Math.floor(player.y), c: Math.floor(player.x) } : null;
        const sp = findSafeSpawn(42, 42, pPos, 16, 40);
        claimInitialBase(ent.id, sp.r, sp.c);
        ent.x = sp.c + 0.5;
        ent.y = sp.r + 0.5;
        ent.trail = [];
        ent.alive = true;
      }
      continue;
    }

    if (!ent.isPlayer) {
      updateBotAI(ent, dt);
      if (ent.isHunting) anyHuntingNow = true;
    }

    const prevR = Math.floor(ent.y);
    const prevC = Math.floor(ent.x);

    let nextX = ent.x + ent.dirX * ent.speed * dt;
    let nextY = ent.y + ent.dirY * ent.speed * dt;
    let nextR = Math.floor(nextY);
    let nextC = Math.floor(nextX);

    if (!validMask[nextR]?.[nextC]) {
      if (ent.isPlayer) {
        nextX = ent.x;
        nextY = ent.y;
        nextR = prevR;
        nextC = prevC;
      } else {
        ent.dirX = -ent.dirX;
        ent.dirY = -ent.dirY;
        ent.aiTimer = 0;
        continue;
      }
    }

    ent.x = nextX;
    ent.y = nextY;

    if (nextR !== prevR || nextC !== prevC) {
      const trailOwnerId = trailGrid[nextR][nextC];

      if (trailOwnerId !== 0) {
        if (trailOwnerId === ent.id) {
          if (ent.isPlayer && gameState.spawnShield <= 0) {
            SoundEngine.playExplosion();
            finishGame(false, 'Você cruzou o seu próprio rastro antes de fechar o território!');
            return;
          } else if (!ent.isPlayer) {
            wipeEntityCompletely(ent);
            ent.alive = false;
            ent.respawnTimer = 3.5;
            continue;
          }
        } else {
          const victim = gameState.entities.find(e => e.id === trailOwnerId);
          if (victim && victim.alive) {
            if (victim.isPlayer && gameState.spawnShield > 0) {
              continue;
            }
            SoundEngine.playExplosion();
            spawnBurstParticles(ent.x * CELL_PX, ent.y * CELL_PX, victim.color, 32);

            if (victim.isPlayer) {
              finishGame(false, `O drone caçador ${ent.name} cortou o seu rastro exposto! Volte mais rápido para sua base na próxima!`);
              return;
            } else {
              wipeEntityCompletely(victim);
              victim.alive = false;
              victim.respawnTimer = 4.5;
              if (ent.isPlayer) {
                gameState.score += 300;
                showEduToast(`💥 Drone neutralizado! Você cortou o rastro de ${victim.name} (+300 pts)!`, 'success');
              }
            }
          }
        }
      }

      if (ownerGrid[nextR][nextC] === ent.id) {
        if (ent.trail.length > 0) {
          closeTerritoryAndCapture(ent);
        }
      } else {
        trailGrid[nextR][nextC] = ent.id;
        ent.trail.push({ r: nextR, c: nextC });
      }
    }
  }

  if (anyHuntingNow && !gameState.anyBotHunting) {
    SoundEngine.playHunterAlert();
  }
  gameState.anyBotHunting = anyHuntingNow;
  document.getElementById('hunterAlert').classList.toggle('hidden', !anyHuntingNow);
}

// =========================================================================
// 10. RENDERIZAÇÃO DO CANVAS (MAPA, TERRITÓRIOS, DRONES, RADAR E MINIMAPA)
// =========================================================================
function renderFrame(timeSec) {
  const w = canvas.width;
  const h = canvas.height;
  const player = gameState.entities[0];
  const worldW = GRID_SIZE * CELL_PX;
  const worldH = GRID_SIZE * CELL_PX;

  const zoom = w < 640 ? 0.78 : 0.85;
  const viewW = w / zoom;
  const viewH = h / zoom;

  let camX = 0;
  let camY = 0;
  if (player) {
    camX = Math.max(0, Math.min(worldW - viewW, player.x * CELL_PX - viewW / 2));
    camY = Math.max(0, Math.min(worldH - viewH, player.y * CELL_PX - viewH / 2));
  }

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  if (mapOffscreenCanvas) {
    ctx.drawImage(mapOffscreenCanvas, 0, 0);
  }

  const startCol = Math.max(0, Math.floor(camX / CELL_PX) - 1);
  const endCol = Math.min(GRID_SIZE - 1, Math.ceil((camX + viewW) / CELL_PX) + 1);
  const startRow = Math.max(0, Math.floor(camY / CELL_PX) - 1);
  const endRow = Math.min(GRID_SIZE - 1, Math.ceil((camY + viewH) / CELL_PX) + 1);

  const entityMap = {};
  for (const e of gameState.entities) entityMap[e.id] = e;

  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const oid = ownerGrid[r][c];
      if (oid !== 0 && entityMap[oid]) {
        ctx.fillStyle = entityMap[oid].color + '72';
        ctx.fillRect(c * CELL_PX, r * CELL_PX, CELL_PX + 0.5, CELL_PX + 0.5);

        if (ownerGrid[r - 1]?.[c] !== oid || ownerGrid[r + 1]?.[c] !== oid ||
            ownerGrid[r]?.[c - 1] !== oid || ownerGrid[r]?.[c + 1] !== oid) {
          ctx.strokeStyle = entityMap[oid].color;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(c * CELL_PX + 0.75, r * CELL_PX + 0.75, CELL_PX - 1.5, CELL_PX - 1.5);
        }
      }
    }
  }

  for (const ent of gameState.entities) {
    if (!ent.alive || ent.trail.length === 0) continue;
    ctx.save();
    ctx.fillStyle = ent.color + 'cc';
    ctx.shadowColor = ent.color;
    ctx.shadowBlur = 10;
    for (const cell of ent.trail) {
      ctx.beginPath();
      ctx.roundRect(cell.c * CELL_PX + 4, cell.r * CELL_PX + 4, CELL_PX - 8, CELL_PX - 8, 6);
      ctx.fill();
    }
    ctx.restore();
  }

  const currentMission = MISSIONS[gameState.missionIndex];
  for (const animal of gameState.animalsOnMap) {
    const ax = (animal.c + 0.5) * CELL_PX;
    const ay = (animal.r + 0.5) * CELL_PX;
    if (ax < camX - 60 || ax > camX + viewW + 60 || ay < camY - 60 || ay > camY + viewH + 60) continue;

    const isTarget = currentMission && currentMission.targetIds.includes(animal.id);
    const pulse = Math.sin(timeSec * 4 + animal.pulse) * 3;

    ctx.save();
    if (isTarget) {
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ax, ay, 21 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = isTarget ? 'rgba(6, 78, 59, 0.92)' : 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = isTarget ? '#34d399' : animal.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax, ay, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(animal.emoji, ax, ay + 1);

    ctx.font = '700 10px Inter, sans-serif';
    ctx.fillStyle = isTarget ? '#6ee7b7' : '#e2e8f0';
    ctx.fillText(animal.name, ax, ay + 26);
    ctx.restore();
  }

  for (const ent of gameState.entities) {
    if (!ent.alive) continue;
    const ex = ent.x * CELL_PX;
    const ey = ent.y * CELL_PX;
    const angle = Math.atan2(ent.dirY, ent.dirX);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(ex + 4, ey + 6, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);

    ctx.fillStyle = ent.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = ent.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(-12, -10, 24, 20, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(3, -4.5, 5.5, 9, 2);
    ctx.fill();
    ctx.restore();

    if (ent.isPlayer && gameState.spawnShield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(ex, ey, 22 + Math.sin(timeSec * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.font = '800 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    if (ent.isHunting) {
      ctx.fillStyle = '#ff2a6d';
      ctx.fillText(`! CAÇANDO • ${ent.name}`, ex, ey - 20);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ent.name, ex, ey - 18);
    }
    ctx.restore();
  }

  for (const cl of gameState.clouds) {
    if (cl.x + cl.rx < camX || cl.x - cl.rx > camX + viewW || cl.y + cl.ry < camY || cl.y - cl.ry > camY + viewH) continue;
    const cGrad = ctx.createRadialGradient(cl.x, cl.y, 10, cl.x, cl.y, cl.rx);
    cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cl.x, cl.y, cl.rx, cl.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const p of gameState.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  renderOffscreenBotIndicators(w, h, camX, camY, zoom);
  renderMinimap(w, h);
}

function renderOffscreenBotIndicators(screenW, screenH, camX, camY, zoom = 1) {
  const margin = 36;
  const centerX = screenW / 2;
  const centerY = screenH / 2;

  for (const ent of gameState.entities) {
    if (ent.isPlayer || !ent.alive) continue;
    const sx = (ent.x * CELL_PX - camX) * zoom;
    const sy = (ent.y * CELL_PX - camY) * zoom;

    if (sx >= 20 && sx <= screenW - 20 && sy >= 20 && sy <= screenH - 20) continue;

    const ang = Math.atan2(sy - centerY, sx - centerX);
    const ix = Math.max(margin, Math.min(screenW - margin, centerX + Math.cos(ang) * (centerX - margin)));
    const iy = Math.max(margin + 55, Math.min(screenH - margin, centerY + Math.sin(ang) * (centerY - margin)));

    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = ent.isHunting ? '#ff2a6d' : ent.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function renderMinimap(screenW, screenH) {
  const size = screenW < 640 ? 104 : 136;
  const pad = 14;
  const mx = screenW - size - pad;
  const my = screenH - size - pad;
  const scale = size / GRID_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mx - 4, my - 4, size + 8, size + 8, 14);
  ctx.fill();
  ctx.stroke();

  const entityMap = {};
  for (const e of gameState.entities) entityMap[e.id] = e;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!validMask[r][c]) continue;
      const oid = ownerGrid[r][c];
      if (oid !== 0 && entityMap[oid]) {
        ctx.fillStyle = entityMap[oid].color;
      } else {
        ctx.fillStyle = 'rgba(30, 58, 95, 0.65)';
      }
      ctx.fillRect(mx + c * scale, my + r * scale, scale + 0.3, scale + 0.3);
    }
  }

  for (const ent of gameState.entities) {
    if (!ent.alive) continue;
    ctx.fillStyle = ent.isPlayer ? '#ffffff' : ent.color;
    ctx.beginPath();
    ctx.arc(mx + ent.x * scale, my + ent.y * scale, ent.isPlayer ? 3.5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// =========================================================================
// 11. ATUALIZAÇÃO DO HUD, INÍCIO E FIM DE PARTIDA
// =========================================================================
function updateHUD() {
  const mission = MISSIONS[gameState.missionIndex];
  document.getElementById('missionBadge').textContent = `Missão ${gameState.missionIndex + 1}/${MISSIONS.length}`;
  document.getElementById('missionTitle').textContent = mission.title;

  const targetsEl = document.getElementById('missionTargets');
  targetsEl.innerHTML = '';
  mission.targetIds.forEach((tid, idx) => {
    const meta = ANIMALS_CATALOG.find(a => a.id === tid);
    const done = gameState.capturedInMission[idx];
    const chip = document.createElement('span');
    chip.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
      done
        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 line-through opacity-80'
        : 'bg-slate-800/90 border-slate-600 text-slate-100'
    }`;
    chip.textContent = `${done ? '✅' : meta.emoji} ${meta.name}`;
    targetsEl.appendChild(chip);
  });

  let playerCells = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (ownerGrid[r][c] === 1) playerCells++;
    }
  }
  const pct = ((playerCells / totalValidCells) * 100).toFixed(1);
  document.getElementById('hudScore').textContent = gameState.score;
  document.getElementById('hudTerritory').textContent = `${pct}%`;

  const mins = Math.floor(gameState.timeLeft / 60);
  const secs = Math.floor(gameState.timeLeft % 60);
  document.getElementById('hudTimer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function startNewGame() {
  SoundEngine.init();
  ownerGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  trailGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));

  gameState.score = 0;
  gameState.timeLeft = 180;
  gameState.spawnShield = 2.5;
  gameState.missionIndex = 0;
  gameState.capturedInMission = Array(MISSIONS[0].targetIds.length).fill(false);
  gameState.particles = [];
  gameState.anyBotHunting = false;

  const playerSpawn = findSafeSpawn(44, 46);
  const player = createEntity(1, 'Você (Manu)', '#00f5d4', true, playerSpawn);
  gameState.entities = [player];

  for (const cfg of BOT_CONFIGS) {
    const botSpawn = findSafeSpawn(42, 44, playerSpawn, 15, 38);
    gameState.entities.push(createEntity(cfg.id, cfg.name, cfg.color, false, botSpawn));
  }

  populateAnimalsForCurrentMission();
  updateHUD();

  document.getElementById('startModal').classList.add('hidden');
  document.getElementById('endModal').classList.add('hidden');
  document.getElementById('hunterAlert').classList.add('hidden');

  gameState.running = true;
  gameState.lastTime = performance.now();
}

function finishGame(victory, reasonText) {
  gameState.running = false;
  document.getElementById('hunterAlert').classList.add('hidden');

  let playerCells = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (ownerGrid[r][c] === 1) playerCells++;
    }
  }
  const pct = ((playerCells / totalValidCells) * 100).toFixed(1);
  const completedMissions = victory ? MISSIONS.length : gameState.missionIndex;

  document.getElementById('endBadge').textContent = victory ? '🏆 Missão Concluída' : '💥 Rastro Interceptado';
  document.getElementById('endTitle').textContent = victory ? 'Vitória Orbital no Brasil!' : 'Drone Interceptado!';
  document.getElementById('endReason').textContent = reasonText;
  document.getElementById('endScore').textContent = gameState.score;
  document.getElementById('endTerritory').textContent = `${pct}%`;
  document.getElementById('endMissions').textContent = `${completedMissions}/${MISSIONS.length}`;
  document.getElementById('endModal').classList.remove('hidden');

  notifySchoolPortal('vrgame:finish', {
    victory,
    score: gameState.score,
    territoryPercent: Number(pct),
    missionsCompleted: completedMissions
  });
}

function gameLoop(now) {
  const dt = Math.min(0.05, (now - gameState.lastTime) / 1000);
  gameState.lastTime = now;

  if (gameState.running) {
    updateSimulation(dt);
    updateHUD();
  }
  renderFrame(now / 1000);
  requestAnimationFrame(gameLoop);
}

// =========================================================================
// 12. CONTROLES (TECLADO, TOQUE/SWIPE E JOYSTICK VIRTUAL)
// =========================================================================
function setPlayerDirection(dx, dy) {
  const player = gameState.entities[0];
  if (!player || !player.alive) return;
  if (dx === -player.dirX && dy === -player.dirY) return;
  player.dirX = dx;
  player.dirY = dy;
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'arrowup' || key === 'w') setPlayerDirection(0, -1);
  else if (key === 'arrowdown' || key === 's') setPlayerDirection(0, 1);
  else if (key === 'arrowleft' || key === 'a') setPlayerDirection(-1, 0);
  else if (key === 'arrowright' || key === 'd') setPlayerDirection(1, 0);
});

let touchStartX = 0;
let touchStartY = 0;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length > 0) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length === 0) return;
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  if (Math.hypot(dx, dy) > 22) {
    if (Math.abs(dx) > Math.abs(dy)) setPlayerDirection(dx > 0 ? 1 : -1, 0);
    else setPlayerDirection(0, dy > 0 ? 1 : -1);
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

const joystickZone = document.getElementById('joystickZone');
const joystickKnob = document.getElementById('joystickKnob');
function handleJoystickMove(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.min(34, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  joystickKnob.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;

  if (Math.hypot(dx, dy) > 12) {
    if (Math.abs(dx) > Math.abs(dy)) setPlayerDirection(dx > 0 ? 1 : -1, 0);
    else setPlayerDirection(0, dy > 0 ? 1 : -1);
  }
}

joystickZone.addEventListener('touchstart', (e) => {
  if (e.touches[0]) handleJoystickMove(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
joystickZone.addEventListener('touchmove', (e) => {
  if (e.touches[0]) handleJoystickMove(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
joystickZone.addEventListener('touchend', () => {
  joystickKnob.style.transform = 'translate(0px, 0px)';
});

document.getElementById('btnStartGame').addEventListener('click', startNewGame);
document.getElementById('btnRestartGame').addEventListener('click', startNewGame);

document.getElementById('btnMute').addEventListener('click', (e) => {
  SoundEngine.muted = !SoundEngine.muted;
  e.currentTarget.textContent = SoundEngine.muted ? '🔇' : '🔊';
});

document.getElementById('btnManifest').addEventListener('click', () => {
  document.getElementById('manifestModal').classList.remove('hidden');
});
document.getElementById('btnCloseManifest').addEventListener('click', () => {
  document.getElementById('manifestModal').classList.add('hidden');
});
document.getElementById('btnCopyManifest').addEventListener('click', () => {
  const temp = document.createElement('textarea');
  temp.value = JSON.stringify(GAME_MANIFEST, null, 2);
  document.body.appendChild(temp);
  temp.select();
  document.execCommand('copy');
  document.body.removeChild(temp);
  showEduToast('📋 manifest.json copiado para a área de transferência!', 'success');
});

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);

window.onload = function () {
  resizeCanvas();
  buildBrazilMapData();
  notifySchoolPortal('vrgame:ready');
  gameState.lastTime = performance.now();
  requestAnimationFrame(gameLoop);
};