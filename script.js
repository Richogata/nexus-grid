const grid = document.getElementById("grid");
const levelDisplay = document.getElementById("level");
const scoreDisplay = document.getElementById("score");
const movesDisplay = document.getElementById("moves");
const bestDisplay = document.getElementById("best");
const message = document.getElementById("message");
const resetBtn = document.getElementById("resetBtn");
const hintBtn = document.getElementById("hintBtn");
const nextBtn = document.getElementById("nextBtn");
const levelMap = document.getElementById("levelMap");
const progressText = document.getElementById("progressText");
const starResult = document.getElementById("starResult");

const SIZE = 5;
const DIRECTIONS = ["N", "E", "S", "W"];
const STORAGE_KEY = "nexusProgressV1";
const LEVEL_ROUTES = [
  [[2,0],[2,1],[2,2],[2,3],[2,4]],
  [[2,0],[2,1],[1,1],[1,2],[1,3],[2,3],[2,4]],
  [[2,0],[2,1],[3,1],[3,2],[3,3],[2,3],[2,4]],
  [[2,0],[2,1],[1,1],[1,2],[2,2],[2,3],[2,4]],
  [[2,0],[1,0],[1,1],[1,2],[2,2],[2,3],[2,4]],
  [[2,0],[3,0],[3,1],[2,1],[2,2],[2,3],[2,4]],
  [[2,0],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[3,4],[2,4]],
  [[2,0],[1,0],[1,1],[2,1],[3,1],[3,2],[3,3],[2,3],[2,4]],
  [[2,0],[2,1],[3,1],[3,2],[2,2],[1,2],[1,3],[2,3],[2,4]],
  [[2,0],[1,0],[1,1],[1,2],[2,2],[3,2],[3,3],[2,3],[2,4]]
];

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      unlocked: Math.max(1, Math.min(LEVEL_ROUTES.length, Number(saved.unlocked) || 1)),
      stars: saved.stars && typeof saved.stars === "object" ? saved.stars : {},
      score: Math.max(0, Number(saved.score) || 0),
      best: Math.max(0, Number(saved.best) || Number(localStorage.getItem("nexusBest")) || 0)
    };
  } catch {
    return { unlocked: 1, stars: {}, score: 0, best: 0 };
  }
}
let progress = loadProgress();
let tiles = [];
let level = 1;
let score = progress.score;
let moves = 0;
let best = progress.best;
let completed = false;
let hintUsed = false;
let initialRotations = [];

scoreDisplay.textContent = score;
bestDisplay.textContent = best;

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}
function key(row, col) { return `${row}-${col}`; }
function directionBetween(a, b) {
  if (b[0] < a[0]) return "N";
  if (b[0] > a[0]) return "S";
  if (b[1] > a[1]) return "E";
  return "W";
}
function getConnections(tile) {
  return tile.connections.map(direction => {
    const index = DIRECTIONS.indexOf(direction);
    return DIRECTIONS[(index + tile.rotation) % 4];
  });
}
function opposite(direction) {
  return ({N:"S", S:"N", E:"W", W:"E"})[direction];
}

function buildLevelMap() {
  levelMap.innerHTML = "";
  let completedCount = 0;
  for (let number = 1; number <= LEVEL_ROUTES.length; number++) {
    const stars = Number(progress.stars[number]) || 0;
    if (stars > 0) completedCount++;
    const button = document.createElement("button");
    button.className = "level-button";
    button.type = "button";
    button.disabled = number > progress.unlocked;
    if (number > progress.unlocked) button.classList.add("locked");
    if (number === level) button.classList.add("current");
    button.innerHTML = `${number}<small>${stars ? "★".repeat(stars) : (number > progress.unlocked ? "🔒" : "—")}</small>`;
    button.setAttribute("aria-label", `Niveau ${number}${stars ? `, ${stars} étoiles` : number > progress.unlocked ? ", verrouillé" : ", disponible"}`);
    button.addEventListener("click", () => startLevel(number));
    levelMap.appendChild(button);
  }
  progressText.textContent = `${completedCount}/${LEVEL_ROUTES.length} terminé${completedCount > 1 ? "s" : ""}`;
}

function createLevel() {
  const route = LEVEL_ROUTES[level - 1];
  tiles = [];
  moves = 0;
  completed = false;
  hintUsed = false;
  levelDisplay.textContent = level;
  movesDisplay.textContent = "0";
  starResult.textContent = "";
  message.textContent = "Trouve le bon chemin énergétique !";
  hintBtn.textContent = "Voir un indice";
  hintBtn.disabled = false;
  nextBtn.hidden = true;

  const routeMap = new Map();
  route.forEach((position, index) => {
    const previous = route[index - 1];
    const next = route[index + 1];
    const connections = [];
    connections.push(previous ? directionBetween(position, previous) : "W");
    connections.push(next ? directionBetween(position, next) : "E");
    routeMap.set(key(...position), {
      connections, rotation: Math.floor(Math.random() * 4),
      source: index === 0, target: index === route.length - 1
    });
  });

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const data = routeMap.get(key(row, col));
      tiles.push({
        row, col, connections: data ? data.connections : [],
        rotation: data ? data.rotation : 0,
        source: data ? data.source : false,
        target: data ? data.target : false,
        active: Boolean(data)
      });
    }
  }

  // Conserve une configuration de départ qui n'est pas déjà gagnée.
  let attempts = 0;
  while (isSolved() && attempts < 30) {
    tiles.filter(tile => tile.active).forEach(tile => {
      tile.rotation = Math.floor(Math.random() * 4);
    });
    attempts++;
  }
  initialRotations = tiles.map(tile => tile.rotation);
  render();
  buildLevelMap();
}

function isSolved() {
  const start = tiles.find(tile => tile.source);
  if (!start) return false;
  if (!getConnections(start).includes("W")) return false;
  const queue = [start];
  const visited = new Set([key(start.row, start.col)]);
  while (queue.length) {
    const current = queue.shift();
    const connections = getConnections(current);
    if (current.target && connections.includes("E")) return true;
    for (const direction of connections) {
      let row = current.row, col = current.col;
      if (direction === "N") row--;
      if (direction === "S") row++;
      if (direction === "E") col++;
      if (direction === "W") col--;
      if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) continue;
      const next = tiles.find(tile => tile.row === row && tile.col === col);
      if (!next || !next.active) continue;
      const id = key(row, col);
      if (!visited.has(id) && getConnections(next).includes(opposite(direction))) {
        visited.add(id);
        queue.push(next);
      }
    }
  }
  return false;
}

function render() {
  grid.innerHTML = "";
  tiles.forEach(tile => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile";
    if (!tile.active) {
      button.classList.add("empty");
      button.disabled = true;
      button.setAttribute("aria-hidden", "true");
      grid.appendChild(button);
      return;
    }
    if (tile.source) button.classList.add("source");
    if (tile.target) button.classList.add("target");
    button.setAttribute("aria-label", `Circuit ligne ${tile.row + 1}, colonne ${tile.col + 1}. Appuyer pour pivoter.`);
    const pipe = document.createElement("div");
    pipe.className = "pipe";
    pipe.style.transform = `rotate(${tile.rotation * 90}deg)`;
    const hub = document.createElement("div");
    hub.className = "hub";
    pipe.appendChild(hub);
    tile.connections.forEach(direction => {
      const arm = document.createElement("div");
      arm.className = `arm ${{N:"north",E:"east",S:"south",W:"west"}[direction]}`;
      pipe.appendChild(arm);
    });
    button.appendChild(pipe);
    if (tile.source || tile.target) {
      const marker = document.createElement("span");
      marker.className = "marker";
      marker.textContent = tile.source ? "S" : "D";
      button.appendChild(marker);
    }
    button.addEventListener("click", () => rotateTile(tile));
    grid.appendChild(button);
  });
}

function rotateTile(tile) {
  if (completed || !tile.active) return;
  tile.rotation = (tile.rotation + 1) % 4;
  moves++;
  movesDisplay.textContent = moves;
  render();
  if (isSolved()) winLevel();
  else message.textContent = "Continue ! Le réseau n'est pas encore connecté.";
}

function winLevel() {
  completed = true;
  const stars = moves <= 7 ? 3 : moves <= 13 ? 2 : 1;
  const points = Math.max(100, 500 - moves * 10) * stars;
  score += points;
  progress.score = score;
  if (score > best) best = score;
  progress.best = best;
  progress.stars[level] = Math.max(Number(progress.stars[level]) || 0, stars);
  if (level < LEVEL_ROUTES.length) progress.unlocked = Math.max(progress.unlocked, level + 1);
  saveProgress();
  scoreDisplay.textContent = score;
  bestDisplay.textContent = best;
  message.textContent = `⚡ Réseau connecté ! +${points} points`;
  starResult.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  hintBtn.disabled = true;
  nextBtn.hidden = level >= LEVEL_ROUTES.length;
  buildLevelMap();
}

function startLevel(number) {
  if (number < 1 || number > progress.unlocked) return;
  level = number;
  createLevel();
  document.querySelector(".game-panel").scrollIntoView({behavior:"smooth", block:"start"});
}

function resetLevel() {
  tiles.forEach((tile, index) => { tile.rotation = initialRotations[index]; });
  moves = 0;
  completed = false;
  hintUsed = false;
  movesDisplay.textContent = "0";
  starResult.textContent = "";
  message.textContent = "Niveau réinitialisé. À toi de jouer !";
  hintBtn.disabled = false;
  nextBtn.hidden = true;
  render();
}

function showHint() {
  if (completed) return;
  hintUsed = true;
  message.textContent = "Indice : les deux extrémités doivent pointer vers l'extérieur, et chaque circuit doit rejoindre son voisin.";
}

resetBtn.addEventListener("click", resetLevel);
hintBtn.addEventListener("click", showHint);
nextBtn.addEventListener("click", () => {
  if (level < progress.unlocked && level < LEVEL_ROUTES.length) startLevel(level + 1);
});
createLevel();
