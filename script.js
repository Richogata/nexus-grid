
const grid = document.getElementById("grid");
const levelDisplay = document.getElementById("level");
const scoreDisplay = document.getElementById("score");
const movesDisplay = document.getElementById("moves");
const bestDisplay = document.getElementById("best");
const message = document.getElementById("message");
const resetBtn = document.getElementById("resetBtn");
const hintBtn = document.getElementById("hintBtn");

const SIZE = 5;
const DIRECTIONS = ["N", "E", "S", "W"];

const ROUTE = [
  [2, 0],
  [2, 1],
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 3],
  [2, 4]
];

let tiles = [];
let level = 1;
let score = 0;
let moves = 0;
let best = Number(localStorage.getItem("nexusBest")) || 0;
let completed = false;

bestDisplay.textContent = best;

function key(row, col) {
  return `${row}-${col}`;
}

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

function createLevel() {
  tiles = [];
  moves = 0;
  completed = false;

  levelDisplay.textContent = level;
  movesDisplay.textContent = moves;
  hintBtn.textContent = "Voir un indice";
  message.textContent = "Trouve le bon chemin énergétique !";

  const routeMap = new Map();

  ROUTE.forEach((position, index) => {
    const previous = ROUTE[index - 1];
    const next = ROUTE[index + 1];

    const connections = [];

    if (!previous) {
      connections.push("W");
    } else {
      connections.push(directionBetween(position, previous));
    }

    if (!next) {
      connections.push("E");
    } else {
      connections.push(directionBetween(position, next));
    }

    routeMap.set(key(...position), {
      connections,
      rotation: Math.floor(Math.random() * 4),
      source: index === 0,
      target: index === ROUTE.length - 1
    });
  });

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const data = routeMap.get(key(row, col));

      tiles.push({
        row,
        col,
        connections: data ? data.connections : [],
        rotation: data ? data.rotation : 0,
        source: data ? data.source : false,
        target: data ? data.target : false,
        active: Boolean(data)
      });
    }
  }

  let attempts = 0;

  while (isSolved() && attempts < 20) {
    tiles.forEach(tile => {
      if (tile.active) {
        tile.rotation = Math.floor(Math.random() * 4);
      }
    });
    attempts++;
  }

  render();
}

function isSolved() {
  const start = tiles.find(tile => tile.source);
  const target = tiles.find(tile => tile.target);

  if (!start || !target) return false;

  if (!getConnections(start).includes("W")) {
    return false;
  }

  const queue = [start];
  const visited = new Set([key(start.row, start.col)]);

  while (queue.length > 0) {
    const current = queue.shift();
    const connections = getConnections(current);

    if (
      current.target &&
      connections.includes("E")
    ) {
      return true;
    }

    for (const direction of connections) {
      const opposite = {
        N: "S",
        S: "N",
        E: "W",
        W: "E"
      }[direction];

      let nextRow = current.row;
      let nextCol = current.col;

      if (direction === "N") nextRow--;
      if (direction === "S") nextRow++;
      if (direction === "E") nextCol++;
      if (direction === "W") nextCol--;

      if (
        nextRow < 0 ||
        nextRow >= SIZE ||
        nextCol < 0 ||
        nextCol >= SIZE
      ) {
        continue;
      }

      const next = tiles.find(
        tile => tile.row === nextRow && tile.col === nextCol
      );

      if (!next || !next.active) continue;

      const nextKey = key(nextRow, nextCol);

      if (
        !visited.has(nextKey) &&
        getConnections(next).includes(opposite)
      ) {
        visited.add(nextKey);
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

    button.className = "tile";

    if (!tile.active) {
      button.classList.add("empty");
      button.disabled = true;
      grid.appendChild(button);
      return;
    }

    if (tile.source) button.classList.add("source");
    if (tile.target) button.classList.add("target");

    button.setAttribute(
      "aria-label",
      `Circuit ligne ${tile.row + 1}, colonne ${tile.col + 1}`
    );

    const pipe = document.createElement("div");
    pipe.className = "pipe";
    pipe.style.transform = `rotate(${tile.rotation * 90}deg)`;

    const hub = document.createElement("div");
    hub.className = "hub";
    pipe.appendChild(hub);

    tile.connections.forEach(direction => {
      const arm = document.createElement("div");
      arm.className = `arm ${{
        N: "north",
        E: "east",
        S: "south",
        W: "west"
      }[direction]}`;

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
  if (completed) return;

  tile.rotation = (tile.rotation + 1) % 4;
  moves++;

  movesDisplay.textContent = moves;

  render();

  if (isSolved()) {
    winLevel();
  } else {
    message.textContent = "Continue ! Le réseau n'est pas encore connecté.";
  }
}

function winLevel() {
  completed = true;

  const points = Math.max(100, 500 - moves * 10);

  score += points;
  scoreDisplay.textContent = score;

  if (score > best) {
    best = score;
    localStorage.setItem("nexusBest", best);
    bestDisplay.textContent = best;
  }

  message.textContent =
    `⚡ Réseau connecté ! +${points} points`;

  hintBtn.textContent = "Niveau suivant";
}

function nextLevel() {
  level++;
  createLevel();
}

resetBtn.addEventListener("click", () => {
  createLevel();
});

hintBtn.addEventListener("click", () => {
  if (completed) {
    nextLevel();
    return;
  }

  message.textContent =
    "Indice : chaque circuit doit relier deux côtés qui se font face.";
});

createLevel();
