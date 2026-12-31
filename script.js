"use strict";

/* ============ fullscreen game shell ============ */
var canvas = document.getElementById("game");
var ctx = canvas.getContext("2d");
var shell = document.getElementById("gameShell");
var W = canvas.width, H = canvas.height;
var zBuffer = new Float32Array(W);

var mini = document.getElementById("minimap");
var mctx = mini.getContext("2d");
mctx.imageSmoothingEnabled = false;

var hudAmmo = document.getElementById("hudAmmo");
var hudAmmoLabel = document.getElementById("hudAmmoLabel");
var hudScore = document.getElementById("hudScore");
var hudFiles = document.getElementById("hudFiles");
var muzzle = document.getElementById("muzzle");
var hitmarker = document.getElementById("hitmarker");
var toast = document.getElementById("toast");
var overlay = document.getElementById("startOverlay");
var panelTitle = document.getElementById("panelTitle");
var panelBody = document.getElementById("panelBody");
var inventory = document.getElementById("inventory");

function resize() {
  var iw = window.innerWidth, ih = window.innerHeight;
  var h = Math.max(240, Math.min(600, Math.floor(ih / 2)));
  var w = Math.round(h * iw / ih);
  if (w > 980) { w = 980; h = Math.round(w * ih / iw); }
  if (w < 320) { w = 320; h = Math.round(w * ih / iw); }
  canvas.width = w; canvas.height = h;
  W = w; H = h;
  zBuffer = new Float32Array(W);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener("resize", resize);
resize();

/* ============ 6-room map (1=brick 2=tech 3=lab 4=server) ============ */
var MAP = [
  "1111111111111111",
  "1000010000100001",
  "1000010000100001",
  "1022000330000401",
  "1020010000104401",
  "1000010000100001",
  "1000010000100001",
  "1101111011110111",
  "1000010000100001",
  "1000010000100001",
  "1040010010100201",
  "1004000100002001",
  "1000010000100001",
  "1000010000100001",
  "1000010000100001",
  "1111111111111111"
];
var MW = MAP[0].length, MH = MAP.length;
var HEAT = {"2026":{"total":614,"weeks":["0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000100","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000040","0000103","4443444","0123000","302442"]},"2027":{"total":4,"weeks":["0000020","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000"]}};
function cellAt(x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 1;
  var c = MAP[y].charAt(x);
  return c === "0" ? 0 : parseInt(c, 10);
}
function openCell(x, y) { return cellAt(x, y) === 0; }

/* ============ procedural 8-bit wall textures ============ */
function makeTex(paint) {
  var c = document.createElement("canvas");
  c.width = c.height = 64;
  paint(c.getContext("2d"));
  return c;
}
function rndDots(g, color, n) {
  g.fillStyle = color;
  for (var i = 0; i < n; i++) g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);
}
var TEX = [
  makeTex(function (g) { /* brick */
    g.fillStyle = "#2a0d0b"; g.fillRect(0, 0, 64, 64);
    for (var row = 0; row < 4; row++) {
      var off = (row % 2) * -16;
      for (var col = -1; col < 3; col++) {
        g.fillStyle = (row + col) % 3 === 0 ? "#9B0000" : "#7a1a14";
        g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 14);
      }
    }
    rndDots(g, "#4a0d0a", 90);
  }),
  makeTex(function (g) { /* tech screens */
    g.fillStyle = "#1e2733"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#46586e"; g.lineWidth = 3; g.strokeRect(2, 2, 60, 60);
    g.fillStyle = "#9B0000"; g.fillRect(12, 10, 40, 24);
    g.fillStyle = "#ff6b6b";
    g.fillRect(16, 15, 30, 3); g.fillRect(16, 21, 22, 3); g.fillRect(16, 27, 26, 3);
    g.fillStyle = "#39485c"; g.fillRect(12, 42, 40, 12);
    g.fillStyle = "#57ff8a"; g.fillRect(16, 46, 4, 4); g.fillRect(24, 46, 4, 4);
    g.fillStyle = "#ffb300"; g.fillRect(44, 46, 4, 4);
    g.fillStyle = "#c8d4e4";
    g.fillRect(4, 4, 3, 3); g.fillRect(57, 4, 3, 3); g.fillRect(4, 57, 3, 3); g.fillRect(57, 57, 3, 3);
  }),
  makeTex(function (g) { /* lab hazard */
    g.fillStyle = "#171512"; g.fillRect(0, 0, 64, 64);
    g.save(); g.beginPath(); g.rect(0, 0, 64, 64); g.clip();
    for (var i = -64; i < 128; i += 24) {
      g.fillStyle = "#9B0000";
      g.beginPath();
      g.moveTo(i, 64); g.lineTo(i + 12, 64); g.lineTo(i + 36, 0); g.lineTo(i + 24, 0);
      g.closePath(); g.fill();
    }
    g.restore();
    g.fillStyle = "#241f18"; g.fillRect(0, 26, 64, 12);
    g.fillStyle = "#57ff8a"; g.fillRect(6, 30, 4, 4); g.fillRect(54, 30, 4, 4);
    rndDots(g, "#000000", 60);
  }),
  makeTex(function (g) { /* server vents */
    g.fillStyle = "#241d16"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#171207";
    for (var y = 8; y < 56; y += 12) g.fillRect(8, y, 48, 5);
    g.fillStyle = "#9B0000"; g.fillRect(8, 4, 48, 3);
    for (var j = 0; j < 5; j++) {
      g.fillStyle = j % 2 ? "#57ff8a" : "#ffb300";
      g.fillRect(10 + j * 11, 58, 5, 3);
    }
    g.strokeStyle = "#4a3a20"; g.lineWidth = 2; g.strokeRect(2, 2, 60, 60);
  })
];

var BARREL = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#6e3a16"; g.fillRect(16, 8, 32, 48);
  g.fillStyle = "#8a4d1f"; g.fillRect(16, 8, 8, 48);
  g.fillStyle = "#9B0000"; g.fillRect(16, 18, 32, 6); g.fillRect(16, 40, 32, 6);
  g.fillStyle = "#d8b25c"; g.fillRect(16, 8, 32, 3); g.fillRect(16, 53, 32, 3);
  g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(40, 8, 8, 48);
});

function makePickupTex(letter, bg) {
  return makeTex(function (g) {
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = bg; g.fillRect(10, 10, 44, 44);
    g.strokeStyle = "#d8b25c"; g.lineWidth = 4; g.strokeRect(10, 10, 44, 44);
    g.fillStyle = "#ffffff";
    g.font = "bold " + (letter.length > 1 ? 26 : 34) + "px monospace";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(letter, 32, 34);
    g.fillStyle = "#d8b25c";
    g.fillRect(14, 14, 4, 4); g.fillRect(46, 14, 4, 4); g.fillRect(14, 46, 4, 4); g.fillRect(46, 46, 4, 4);
  });
}

/* ============ 5x7 pixel font (for 8-bit skill icons) ============ */
var FONT5 = {
  "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  "H": ["#...#", "#...#", "#####", "#...#", "#...#", "#...#", "#...#"],
  "J": ["..###", "....#", "....#", "....#", "....#", "#...#", ".###."],
  "L": ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  "N": ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "P": ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  "S": [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."]
};
function makePixelTile(label, bg, fg) {
  var scale = 3, pad = 9;
  var units = label.length * 6 - 1;
  var c = document.createElement("canvas");
  c.width = units * scale + pad * 2;
  c.height = 7 * scale + pad * 2;
  var g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#000000";
  g.fillRect(0, 0, c.width, 3); g.fillRect(0, c.height - 3, c.width, 3);
  g.fillRect(0, 0, 3, c.height); g.fillRect(c.width - 3, 0, 3, c.height);
  g.fillStyle = fg || "#ffffff";
  for (var i = 0; i < label.length; i++) {
    var pat = FONT5[label.charAt(i)];
    if (!pat) continue;
    for (var r = 0; r < 7; r++) {
      for (var col = 0; col < 5; col++) {
        if (pat[r].charAt(col) === "#") {
          g.fillRect(pad + (i * 6 + col) * scale, pad + r * scale, scale, scale);
        }
      }
    }
  }
  return c;
}
function buildPixelTiles() {
  var row = document.getElementById("pixelRow");
  if (!row) return;
  var tiles = [
    { text: "C++", bg: "#9B0000", cap: "C++", big: true },
    { text: "LUA", bg: "#2C2D72", cap: "Lua" },
    { text: "PYTHON", bg: "#3776AB", cap: "Python" },
    { text: "HTML", bg: "#E34F26", cap: "HTML" },
    { text: "CSS", bg: "#1572B6", cap: "CSS" },
    { text: "JS", bg: "#F7DF1E", cap: "JS", fg: "#111111" },
    { text: "C", bg: "#A8B9CC", cap: "C for Embedded", fg: "#111111" },
    { text: "8086", bg: "#4B4B4B", cap: "8086 Assembly" }
  ];
  tiles.forEach(function (t) {
    var div = document.createElement("div");
    div.className = "pixel-tile" + (t.big ? " big" : "");
    div.appendChild(makePixelTile(t.text, t.bg, t.fg));
    var cap = document.createElement("span");
    cap.textContent = t.cap;
    div.appendChild(cap);
    row.appendChild(div);
  });
}
buildPixelTiles();

/* ============ player / state ============ */
var player = { x: 8.5, y: 13.5, dirX: 0, dirY: -1, planeX: 0.66, planeY: 0 };
var keys = {}, touch = {};
var started = false, invOpen = false;
var gameMode = "wolf"; /* wolf | pacman */
var ammo = 30, score = 0, filesFound = 0, centerDist = 99, lastShot = 0;

var barrels = [
  { x: 5.5, y: 3.5, alive: true, tex: BARREL },
  { x: 10.5, y: 11.5, alive: true, tex: BARREL },
  { x: 7.5, y: 7.5, alive: true, tex: BARREL },
  { x: 12.5, y: 7.5, alive: true, tex: BARREL }
];

var pickups = [
  { x: 2.5, y: 2.5, name: "ROBLOX FILE", tex: makePickupTex("R", "#9B0000"), taken: false },
  { x: 3.5, y: 5.5, name: "UNREAL FILE", tex: makePickupTex("U", "#33415c"), taken: false },
  { x: 7.5, y: 2.5, name: "OPTICAL FILE", tex: makePickupTex("O", "#1d5c4d"), taken: false },
  { x: 8.5, y: 5.5, name: "SIGMOS FILE", tex: makePickupTex("S", "#8a6d00"), taken: false },
  { x: 12.5, y: 2.5, name: "CPP FILE", tex: makePickupTex("C+", "#9B0000"), taken: false },
  { x: 13.5, y: 5.5, name: "PYTHON FILE", tex: makePickupTex("P", "#3776AB"), taken: false },
  { x: 2.5, y: 9.5, name: "BAKERY FILE", tex: makePickupTex("B", "#8a4d1f"), taken: false },
  { x: 3.5, y: 12.5, name: "SAP-1 FILE", tex: makePickupTex("8", "#5c2a72"), taken: false },
  { x: 8.5, y: 9.5, name: "SCRIPTS FILE", tex: makePickupTex(">", "#1d5c2a"), taken: false },
  { x: 6.5, y: 11.5, name: "LINUX FILE", tex: makePickupTex("L", "#44444d"), taken: false },
  { x: 12.5, y: 9.5, name: "ESP32 FILE", tex: makePickupTex("E", "#333333"), taken: false },
  { x: 13.5, y: 12.5, name: "TOOLS FILE", tex: makePickupTex("G", "#9B0000"), taken: false }
];

/* ============ sector panels (rooms = topics) ============ */
var PANELS = {
  GAME: {
    title: "🎮 GAME DEV LAB",
    body: "<p>🎮 <b>Roblox Games (Lua, Roblox Studio)</b> — gameplay systems, UI, events.</p>" +
      "<p>👤 <a href=\"https://www.roblox.com/ar/users/981486857/profile\" target=\"_blank\" rel=\"noopener\">My Roblox account ↗</a> · " +
      "👥 <a href=\"https://www.roblox.com/ar/communities/32961154/helal-studio#!/about\" target=\"_blank\" rel=\"noopener\">Helal Studio group ↗</a></p>" +
      "<p>🎯 <b>Unreal Engine (C++)</b> · 🧊 <b>Blender 3D</b> assets · 🕹️ Retro mods</p>"
  },
  PHYSICS: {
    title: "🔬 PHYSICS LAB",
    body: "<p>🔭 <b>Physics Optical Assistant</b> — optical physics simulations &amp; calculations: lenses, light behavior, optical systems (C++ on Linux).</p>" +
      "<p>📊 <b><a href=\"https://github.com/movdy2/Sigmos\" target=\"_blank\" rel=\"noopener\">Sigmos ↗</a></b> — math &amp; probability: Normal / Binomial / Custom distributions, ASCII/GUI charts.</p>"
  },
  LANG: {
    title: "⚡ LANGUAGES VAULT",
    body: "<p><b>C++</b> · <b>Lua</b> · <b>Python</b> · <b>HTML</b> · <b>CSS</b> · <b>JS</b> · <b>C for Embedded</b> · <b>8086 Assembly</b></p>" +
      "<p>🎒 Press <b>I</b> to see every language as an <b>8-bit pixel icon</b> in your Inventory.</p>"
  },
  EMBEDDED: {
    title: "🔌 EMBEDDED BAY",
    body: "<p>🥖 <b><a href=\"https://github.com/movdy2/Bakery-Oven-Temperature-Controller\" target=\"_blank\" rel=\"noopener\">Bakery Oven Temperature Controller ↗</a></b> — sensor feedback, control logic, dashboard.</p>" +
      "<p>🖥️ <b>SAP-1 Computer</b> — 8-bit computer built from scratch · ⚙️ <b>8086 Emulator</b> (8086 Assembly) · 🔌 ESP32 / Arduino in C for Embedded</p>"
  },
  HQ: {
    title: "🐧 ARCH LINUX HQ",
    body: "<p>📍 Egypt 🇪🇬 · UAE 🇦🇪 — game dev &amp; CS student. Walk into the other rooms to load their files.</p>" +
      "<p>🐧 <b>IT, Linux, Networks &amp; Bash Scripting</b> — Arch sysadmin, Cisco/Wireshark networking, Bash automation: " +
      "<a href=\"https://github.com/movdy2/movdy2/tree/main/scripts\" target=\"_blank\" rel=\"noopener\">scripts toolkit ↗</a></p>"
  },
  TOOLS: {
    title: "🛠️ TOOLS ARMORY",
    body: "<p><b>ESP32</b> · <b>Arduino</b> · <b>Obsidian</b> · <b>Flask</b> · <b>Git</b> · <b>Qt</b></p>" +
      "<p>Hardware, dev tools, and notes — everything needed to build the rooms around you.</p>"
  }
};
var lastSectorKey = "";
function sectorKeyFrom(x, y) {
  var col = x < 5.5 ? 0 : x < 10.5 ? 1 : 2;
  var row = y < 7.5 ? 0 : 1;
  return [["GAME", "PHYSICS", "LANG"], ["EMBEDDED", "HQ", "TOOLS"]][row][col];
}
function updatePanelFor(x, y) {
  var k = sectorKeyFrom(x, y);
  if (k === lastSectorKey) return;
  lastSectorKey = k;
  panelTitle.textContent = PANELS[k].title;
  panelBody.innerHTML = PANELS[k].body;
}

/* ============ helpers ============ */
function rotatePlayer(angle) {
  var cos = Math.cos(angle), sin = Math.sin(angle);
  var dx = player.dirX * cos - player.dirY * sin;
  var dy = player.dirX * sin + player.dirY * cos;
  var px = player.planeX * cos - player.planeY * sin;
  var py = player.planeX * sin + player.planeY * cos;
  player.dirX = dx; player.dirY = dy; player.planeX = px; player.planeY = py;
}
function tryMove(mx, my) {
  var nx = player.x + mx, ny = player.y + my;
  if (cellAt(Math.floor(nx), Math.floor(player.y)) === 0) player.x = nx;
  if (cellAt(Math.floor(player.x), Math.floor(ny)) === 0) player.y = ny;
}
var audioCtx = null;
function blip(f1, f2, dur) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(f1, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* optional audio */ }
}
var toastTimer = null;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("on");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.remove("on"); }, 1400);
}
function reload() { ammo = 30; hudAmmo.textContent = ammo; blip(330, 660, 0.1); }

function shoot() {
  var now = performance.now();
  if (!started || invOpen || gameMode !== "wolf" || now - lastShot < 180) return;
  lastShot = now;
  if (ammo <= 0) { reload(); return; }
  ammo--; hudAmmo.textContent = ammo;
  blip(220, 40, 0.09);
  muzzle.classList.add("on");
  setTimeout(function () { muzzle.classList.remove("on"); }, 70);
  if (centerDist < 4.5) {
    hitmarker.classList.add("on");
    setTimeout(function () { hitmarker.classList.remove("on"); }, 160);
    score += 5; hudScore.textContent = score;
  }
  for (var i = 0; i < barrels.length; i++) {
    var s = barrels[i];
    if (!s.alive) continue;
    var dx = s.x - player.x, dy = s.y - player.y;
    if (Math.sqrt(dx * dx + dy * dy) > 3) continue;
    var diff = Math.abs(Math.atan2(dy, dx) - Math.atan2(player.dirY, player.dirX));
    while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
    if (diff < 0.3) {
      s.alive = false;
      score += 100; hudScore.textContent = score;
      blip(660, 990, 0.12);
      (function (sp) { setTimeout(function () { sp.alive = true; }, 4000); })(s);
      break;
    }
  }
}

function checkPickups() {
  pickups.forEach(function (p) {
    if (p.taken) return;
    var dx = p.x - player.x, dy = p.y - player.y;
    if (Math.sqrt(dx * dx + dy * dy) < 1.15) {
      p.taken = true;
      filesFound++;
      score += 250;
      hudScore.textContent = score;
      hudFiles.textContent = filesFound + "/" + pickups.length;
      showToast("📁 FOUND: " + p.name + " +250");
      blip(523, 1046, 0.16);
      if (filesFound === pickups.length) {
        setTimeout(function () { showToast("🏆 ALL FILES FOUND!"); }, 1500);
      }
    }
  });
}

/* ============ inventory ============ */
function setInventory(open) {
  invOpen = open;
  inventory.classList.toggle("open", open);
  if (open && document.pointerLockElement) document.exitPointerLock();
}
document.getElementById("inventoryBtn").addEventListener("click", function () { setInventory(!invOpen); });
document.getElementById("inventoryClose").addEventListener("click", function () { setInventory(false); });

/* ============ mode switch: Wolfenstein <-> Pac-Man ============ */
var modeBtn = document.getElementById("modeBtn");
function setGameMode(m) {
  gameMode = m;
  shell.classList.toggle("pacman-mode", m === "pacman");
  modeBtn.textContent = m === "pacman" ? "🔫 WOLFENSTEIN" : "🕹 PAC-MAN";
  hudAmmoLabel.textContent = m === "pacman" ? "LIVES" : "AMMO";
  hudAmmo.textContent = m === "pacman" ? pacLives : ammo;
  var fireBtn = document.querySelector('[data-touch="fire"]');
  if (fireBtn) fireBtn.textContent = m === "pacman" ? "▼" : "🔥";
  if (m === "pacman") {
    if (document.pointerLockElement) document.exitPointerLock();
    showToast("🕹 PAC-MAN MODE");
    updatePanelFor(pac.x, pac.y);
  } else {
    showToast("🔫 WOLFENSTEIN MODE");
    updatePanelFor(player.x, player.y);
  }
  canvas.focus();
}
modeBtn.addEventListener("click", function () {
  setGameMode(gameMode === "wolf" ? "pacman" : "wolf");
});

/* ============ Pac-Man mode ============ */
var pac = { x: 8.5, y: 13.5, dirX: 0, dirY: -1, face: -Math.PI / 2 };
var pacLives = 3;
var dotGrid = new Uint8Array(MW * MH);
var dotCount = 0;
var pacWantX = 0, pacWantY = -1; /* buffered direction from keydown */
function resetDots() {
  dotCount = 0;
  for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
    var open = MAP[y].charAt(x) === "0";
    dotGrid[y * MW + x] = open ? 1 : 0;
    if (open) dotCount++;
  }
  dotGrid[13 * MW + 8] = 0; /* spawn clear */
  dotCount--;
}
resetDots();

function eatDot(cx, cy) {
  var idx = cy * MW + cx;
  if (!dotGrid[idx]) return;
  dotGrid[idx] = 0;
  dotCount--;
  score += 10;
  hudScore.textContent = score;
  if (dotCount === 0) {
    score += 250; hudScore.textContent = score;
    showToast("🏆 YOU WIN! +250");
    blip(523, 1046, 0.2);
    resetDots();
  }
}

var ghosts = [
  { x: 5.5, y: 3.5, dirX: -1, dirY: 0, color: "#e02020" },
  { x: 10.5, y: 11.5, dirX: 1, dirY: 0, color: "#3b82f6" },
  { x: 7.5, y: 7.5, dirX: 0, dirY: -1, color: "#ff9f1c" }
];
function resetPacPositions() {
  pac.x = 8.5; pac.y = 13.5; pac.dirX = 0; pac.dirY = -1; pac.face = -Math.PI / 2;
  pacWantX = 0; pacWantY = -1;
  ghosts[0].x = 5.5; ghosts[0].y = 3.5; ghosts[0].dirX = -1; ghosts[0].dirY = 0;
  ghosts[1].x = 10.5; ghosts[1].y = 11.5; ghosts[1].dirX = 1; ghosts[1].dirY = 0;
  ghosts[2].x = 7.5; ghosts[2].y = 7.5; ghosts[2].dirX = 0; ghosts[2].dirY = -1;
}

var bfsCache = { key: -1, dist: null };
function bfsDistances(sx, sy) {
  var key = sy * MW + sx;
  if (bfsCache.key === key && bfsCache.dist) return bfsCache.dist;
  var dist = new Int16Array(MW * MH).fill(9999);
  var q = new Int16Array(MW * MH);
  var head = 0, tail = 0, start = sy * MW + sx;
  dist[start] = 0;
  q[tail++] = start;
  while (head < tail) {
    var cur = q[head++];
    var cx = cur % MW, cy = (cur / MW) | 0;
    var nd = dist[cur] + 1, n;
    if (cx + 1 < MW) { n = cur + 1; if (dist[n] === 9999 && openCell(cx + 1, cy)) { dist[n] = nd; q[tail++] = n; } }
    if (cx > 0)      { n = cur - 1; if (dist[n] === 9999 && openCell(cx - 1, cy)) { dist[n] = nd; q[tail++] = n; } }
    if (cy + 1 < MH) { n = cur + MW; if (dist[n] === 9999 && openCell(cx, cy + 1)) { dist[n] = nd; q[tail++] = n; } }
    if (cy > 0)      { n = cur - MW; if (dist[n] === 9999 && openCell(cx, cy - 1)) { dist[n] = nd; q[tail++] = n; } }
  }
  bfsCache.key = key;
  bfsCache.dist = dist;
  return dist;
}

/* tile-center movement shared by Pac-Man and ghosts */
function stepEntity(e, wantX, wantY, speed, dt, isPlayer, onArrive) {
  var cx = Math.floor(e.x), cy = Math.floor(e.y);
  var centerX = cx + 0.5, centerY = cy + 0.5;
  var step = speed * dt;

  if (e.dirX === 0 && e.dirY === 0) {
    if ((wantX || wantY) && openCell(cx + wantX, cy + wantY)) {
      e.dirX = wantX; e.dirY = wantY;
      if (onArrive) onArrive(cx, cy);
    } else return;
  }

  /* signed distance to the tile center along the movement direction:
     negative once past the center — only snap while still approaching it,
     otherwise the entity oscillates around the center and stalls */
  var along = (centerX - e.x) * e.dirX + (centerY - e.y) * e.dirY;

  if (along >= -0.001 && along <= step + 0.001) {
    e.x = centerX; e.y = centerY;
    if (onArrive) onArrive(cx, cy);
    if (isPlayer) {
      if ((wantX || wantY) && openCell(cx + wantX, cy + wantY)) {
        e.dirX = wantX; e.dirY = wantY;
      } else if (!openCell(cx + e.dirX, cy + e.dirY)) {
        e.dirX = 0; e.dirY = 0;
        return;
      }
    } else {
      var dists = bfsDistances(Math.floor(pac.x), Math.floor(pac.y));
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      var opts = dirs.filter(function (d) { return openCell(cx + d[0], cy + d[1]); });
      if (opts.length) {
        var nonRev = opts.filter(function (d) { return !(d[0] === -e.dirX && d[1] === -e.dirY); });
        var pool = nonRev.length ? nonRev : opts;
        pool.sort(function (a, b) { return dists[(cy + a[1]) * MW + cx + a[0]] - dists[(cy + b[1]) * MW + cx + b[0]]; });
        e.dirX = pool[0][0]; e.dirY = pool[0][1];
      }
    }
    if ((e.dirX || e.dirY) && openCell(cx + e.dirX, cy + e.dirY)) {
      var leftover = step - Math.max(along, 0);
      e.x += e.dirX * leftover;
      e.y += e.dirY * leftover;
    }
  } else {
    e.x += e.dirX * step;
    e.y += e.dirY * step;
  }
}

function updatePacman(dt) {
  /* buffered direction (remembers quick taps) + live keys/touch override */
  var wantX = pacWantX, wantY = pacWantY;
  if (keys["ArrowLeft"] || keys["KeyA"] || touch.left) { wantX = -1; wantY = 0; }
  if (keys["ArrowRight"] || keys["KeyD"] || touch.right) { wantX = 1; wantY = 0; }
  if (keys["ArrowUp"] || keys["KeyW"] || touch.forward) { wantX = 0; wantY = -1; }
  if (keys["ArrowDown"] || keys["KeyS"] || touch.fire) { wantX = 0; wantY = 1; }

  /* instant reverse — never wait for the next tile center */
  if ((pac.dirX || pac.dirY) && (wantX || wantY) && wantX === -pac.dirX && wantY === -pac.dirY) {
    pac.dirX = wantX; pac.dirY = wantY;
  }
  /* early turn: snap to the junction center and turn just before reaching it */
  else if ((wantX || wantY) && (pac.dirX || pac.dirY) && !(wantX === pac.dirX && wantY === pac.dirY)) {
    var pcx = Math.floor(pac.x), pcy = Math.floor(pac.y);
    var dcx = pcx + 0.5, dcy = pcy + 0.5;
    var remaining = (dcx - pac.x) * pac.dirX + (dcy - pac.y) * pac.dirY;
    var crossOff = pac.dirX ? Math.abs(pac.y - dcy) : Math.abs(pac.x - dcx);
    if (remaining >= -0.02 && remaining <= 0.3 && crossOff <= 0.3 && openCell(pcx + wantX, pcy + wantY)) {
      pac.x = dcx; pac.y = dcy; pac.dirX = wantX; pac.dirY = wantY;
      eatDot(pcx, pcy);
    }
  }

  stepEntity(pac, wantX, wantY, 3.2, dt, true, eatDot);
  if (pac.dirX || pac.dirY) pac.face = Math.atan2(pac.dirY, pac.dirX);

  for (var i = 0; i < ghosts.length; i++) {
    stepEntity(ghosts[i], 0, 0, 2.3, dt, false, null);
    var g = ghosts[i];
    var d = Math.hypot(g.x - pac.x, g.y - pac.y);
    if (d < 0.55) {
      pacLives--;
      hudAmmo.textContent = pacLives;
      blip(300, 60, 0.25);
      if (pacLives <= 0) {
        showToast("👻 GAME OVER");
        score = 0; hudScore.textContent = score;
        pacLives = 3; hudAmmo.textContent = pacLives;
        resetDots();
      } else {
        showToast("👻 CAUGHT! Lives: " + pacLives);
      }
      resetPacPositions();
      break;
    }
  }
  updatePanelFor(pac.x, pac.y);
}

function renderPacman(now) {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, H);

  var availH = H * 0.64;
  var s = Math.floor(Math.min(W - 16, availH - 8) / MW);
  if (s < 8) s = 8;
  var ox = Math.floor((W - s * MW) / 2);
  var oy = Math.floor(44 + Math.max(0, (availH - s * MH) / 2));

  var x, y;
  for (y = 0; y < MH; y++) {
    for (x = 0; x < MW; x++) {
      var id = cellAt(x, y);
      if (id > 0) {
        ctx.fillStyle = miniColors[id];
        ctx.fillRect(ox + x * s + 1, oy + y * s + 1, s - 2, s - 2);
      }
    }
  }
  ctx.strokeStyle = "#9B0000";
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oy, s * MW, s * MH);

  ctx.fillStyle = "#ffb300";
  for (var gy = 0; gy < MH; gy++) for (var gx = 0; gx < MW; gx++) {
    if (!dotGrid[gy * MW + gx]) continue;
    ctx.beginPath();
    ctx.arc(ox + (gx + 0.5) * s, oy + (gy + 0.5) * s, Math.max(2, s * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  /* ghosts */
  ghosts.forEach(function (g) {
    var gx = ox + g.x * s, gy = oy + g.y * s, r = s * 0.42;
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.arc(gx, gy - r * 0.15, r, Math.PI, 0);
    ctx.lineTo(gx + r, gy + r * 0.85);
    for (var i = 0; i < 4; i++) {
      var lx = gx + r - (i + 0.5) * (r / 2);
      ctx.lineTo(lx, gy + r * 0.55);
      ctx.lineTo(lx - r / 4, gy + r * 0.85);
    }
    ctx.closePath();
    ctx.fill();
    var ex = g.dirX * r * 0.25, ey = g.dirY * r * 0.2;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(gx - r * 0.35 + ex, gy - r * 0.25 + ey, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + r * 0.35 + ex, gy - r * 0.25 + ey, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111122";
    ctx.beginPath(); ctx.arc(gx - r * 0.35 + ex * 2, gy - r * 0.25 + ey * 2, r * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + r * 0.35 + ex * 2, gy - r * 0.25 + ey * 2, r * 0.12, 0, Math.PI * 2); ctx.fill();
  });

  /* Pac-Man */
  var px = ox + pac.x * s, py = oy + pac.y * s, pr = s * 0.44;
  var mouth = (0.12 + 0.22 * Math.abs(Math.sin(now * 0.012))) * Math.PI;
  ctx.fillStyle = "#ffe135";
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, pr, pac.face + mouth, pac.face + Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
}

/* ============ Wolfenstein rendering ============ */
function renderWolf() {
  var grad = ctx.createLinearGradient(0, H / 2, 0, H);
  grad.addColorStop(0, "#3a2a20");
  grad.addColorStop(1, "#14100d");
  ctx.fillStyle = "#101013";
  ctx.fillRect(0, 0, W, H / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, H / 2, W, H / 2);

  for (var x = 0; x < W; x++) {
    var cameraX = 2 * x / W - 1;
    var rayDirX = player.dirX + player.planeX * cameraX;
    var rayDirY = player.dirY + player.planeY * cameraX;
    var mapX = Math.floor(player.x), mapY = Math.floor(player.y);
    var deltaX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
    var deltaY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);
    var stepX, stepY, sideDistX, sideDistY;
    if (rayDirX < 0) { stepX = -1; sideDistX = (player.x - mapX) * deltaX; }
    else { stepX = 1; sideDistX = (mapX + 1 - player.x) * deltaX; }
    if (rayDirY < 0) { stepY = -1; sideDistY = (player.y - mapY) * deltaY; }
    else { stepY = 1; sideDistY = (mapY + 1 - player.y) * deltaY; }

    var side = 0, hitCell = 1, guard = 0;
    while (guard++ < 64) {
      if (sideDistX < sideDistY) { sideDistX += deltaX; mapX += stepX; side = 0; }
      else { sideDistY += deltaY; mapY += stepY; side = 1; }
      hitCell = cellAt(mapX, mapY);
      if (hitCell > 0) break;
    }
    var perp = side === 0 ? (sideDistX - deltaX) : (sideDistY - deltaY);
    if (perp <= 0) perp = 0.001;
    zBuffer[x] = perp;

    var lineH = H / perp;
    var drawStart = -lineH / 2 + H / 2;
    var wallX = side === 0 ? player.y + perp * rayDirY : player.x + perp * rayDirX;
    wallX -= Math.floor(wallX);
    var texX = Math.floor(wallX * 64);
    if (side === 0 && rayDirX > 0) texX = 63 - texX;
    if (side === 1 && rayDirY < 0) texX = 63 - texX;

    ctx.drawImage(TEX[hitCell - 1] || TEX[0], texX, 0, 1, 64, x, drawStart, 1, lineH);
    if (side === 1) {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillRect(x, drawStart, 1, lineH);
    }
    if (x === (W >> 1)) centerDist = perp;
  }

  var drawList = [];
  barrels.forEach(function (s) { if (s.alive) drawList.push(s); });
  pickups.forEach(function (p) { if (!p.taken) drawList.push(p); });
  drawList.sort(function (a, b) {
    var da = (a.x - player.x) ** 2 + (a.y - player.y) ** 2;
    var db = (b.x - player.x) ** 2 + (b.y - player.y) ** 2;
    return db - da;
  });
  var invDet = 1.0 / (player.planeX * player.dirY - player.dirX * player.planeY);
  drawList.forEach(function (s) {
    var relX = s.x - player.x, relY = s.y - player.y;
    var tX = invDet * (player.dirY * relX - player.dirX * relY);
    var tY = invDet * (-player.planeY * relX + player.planeX * relY);
    if (tY <= 0.1) return;
    var screenX = Math.floor((W / 2) * (1 + tX / tY));
    var size = H / tY;
    var drawStartY = -size / 2 + H / 2;
    var startX = Math.floor(screenX - size / 2), endX = Math.floor(screenX + size / 2);
    for (var stripe = Math.max(0, startX); stripe < Math.min(W, endX); stripe++) {
      if (tY >= zBuffer[stripe]) continue;
      var texCol = Math.floor((stripe - startX) / size * 64);
      if (texCol < 0 || texCol > 63) continue;
      if (s.tex) ctx.drawImage(s.tex, texCol, 0, 1, 64, stripe, drawStartY, 1, size);
    }
  });

  renderMinimap();
}

/* ============ minimap: maze or heatmap graph ============ */
var miniColors = ["#26262b", "#8a2a22", "#2e4a66", "#3d5a2e", "#8a6d1f"];
var HEAT_COLORS = ["#17171c", "#4a0d0d", "#7a1010", "#b80000", "#ff3b30"];
var MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
var mapMode = "heat", heatYear = "2026";

function setMode(mode) {
  mapMode = mode;
  var heat = mode === "heat";
  mini.width = heat ? 320 : 128;
  mini.height = heat ? 64 : 128;
  mini.className = heat ? "minimap heat" : "minimap maze";
  mctx.imageSmoothingEnabled = false;
  document.getElementById("modeHeatBtn").classList.toggle("active", heat);
  document.getElementById("modeMapBtn").classList.toggle("active", !heat);
  document.getElementById("yearRow").style.display = heat ? "flex" : "none";
  document.getElementById("heatLegend").style.display = heat ? "flex" : "none";
}
function setYear(y) {
  heatYear = String(y);
  document.querySelectorAll(".year-btn").forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-year") === heatYear);
  });
  document.getElementById("heatTotal").textContent =
    heatYear + " · " + HEAT[heatYear].total + " contributions";
}
document.getElementById("modeHeatBtn").addEventListener("click", function () { setMode("heat"); });
document.getElementById("modeMapBtn").addEventListener("click", function () { setMode("maze"); });
Array.prototype.forEach.call(document.querySelectorAll(".year-btn"), function (b) {
  b.addEventListener("click", function () { setYear(b.getAttribute("data-year")); });
});

function drawHeatmap() {
  var data = HEAT[heatYear];
  mctx.fillStyle = "#0d0d10";
  mctx.fillRect(0, 0, mini.width, mini.height);
  mctx.font = "8px monospace";
  mctx.fillStyle = "#8a8a95";
  data.weeks.forEach(function (week, wi) {
    var d = new Date(Date.UTC(Number(heatYear), 0, 1 + wi * 7));
    if (d.getUTCDate() <= 7) mctx.fillText(MONTHS[d.getUTCMonth()], 2 + wi * 6, 10);
    for (var di = 0; di < 7; di++) {
      var lvl = parseInt(week.charAt(di) || "0", 10);
      mctx.fillStyle = HEAT_COLORS[lvl] || HEAT_COLORS[0];
      mctx.fillRect(2 + wi * 6, 14 + di * 6, 5, 5);
    }
  });
}

function renderMinimap() {
  if (mapMode === "heat") { drawHeatmap(); return; }
  var s = 128 / MW;
  for (var y = 0; y < MH; y++) {
    for (var x = 0; x < MW; x++) {
      mctx.fillStyle = miniColors[cellAt(x, y)];
      mctx.fillRect(x * s, y * s, s - 1, s - 1);
    }
  }
  mctx.fillStyle = "#ffb300";
  pickups.forEach(function (p) {
    if (!p.taken) mctx.fillRect(p.x * s - 2, p.y * s - 2, 4, 4);
  });
  mctx.fillStyle = "#ffffff";
  mctx.fillRect(player.x * s - 2, player.y * s - 2, 4, 4);
  mctx.strokeStyle = "#57ff8a";
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(player.x * s, player.y * s);
  mctx.lineTo((player.x + player.dirX) * s, (player.y + player.dirY) * s);
  mctx.stroke();
}

/* ============ input ============ */
function startGame() {
  if (started) return;
  started = true;
  overlay.classList.add("hidden");
  canvas.focus();
  try {
    var fs = shell.requestFullscreen && shell.requestFullscreen();
    if (fs && fs.then) fs.then(lockPointer).catch(lockPointer);
    else lockPointer();
  } catch (e) { lockPointer(); }
  function lockPointer() {
    try {
      var p = canvas.requestPointerLock && canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { /* drag-look fallback */ });
    } catch (e) { /* drag-look fallback */ }
  }
}
document.getElementById("startBtn").addEventListener("click", startGame);
overlay.addEventListener("click", startGame);

window.addEventListener("keydown", function (e) {
  if (e.code === "Tab") { e.preventDefault(); setInventory(!invOpen); return; }
  if (e.code === "KeyI") { setInventory(!invOpen); return; }
  if (e.code === "Escape") { setInventory(false); return; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0 && started) e.preventDefault();
  keys[e.code] = true;
  if (e.code === "KeyR" && gameMode === "wolf") reload();
  if (gameMode === "pacman") {
    if (e.code === "ArrowLeft" || e.code === "KeyA") { pacWantX = -1; pacWantY = 0; }
    else if (e.code === "ArrowRight" || e.code === "KeyD") { pacWantX = 1; pacWantY = 0; }
    else if (e.code === "ArrowUp" || e.code === "KeyW") { pacWantX = 0; pacWantY = -1; }
    else if (e.code === "ArrowDown" || e.code === "KeyS") { pacWantX = 0; pacWantY = 1; }
  }
});
window.addEventListener("keyup", function (e) { keys[e.code] = false; });
window.addEventListener("blur", function () { for (var bk in keys) keys[bk] = false; });

document.addEventListener("mousemove", function (e) {
  if (started && !invOpen && gameMode === "wolf" && document.pointerLockElement === canvas) {
    rotatePlayer(e.movementX * 0.0022);
  }
});

var dragging = false, dragLastX = 0, dragMoved = 0;
canvas.addEventListener("pointerdown", function (e) {
  canvas.focus();
  if (!started || invOpen) return;
  dragging = true; dragMoved = 0; dragLastX = e.clientX;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener("pointermove", function (e) {
  if (!dragging || !started || invOpen || gameMode !== "wolf" || document.pointerLockElement === canvas) return;
  var dx = e.clientX - dragLastX;
  dragLastX = e.clientX;
  dragMoved += Math.abs(dx);
  rotatePlayer(dx * 0.0035);
});
canvas.addEventListener("pointerup", function () {
  if (dragging && dragMoved < 6 && gameMode === "wolf") shoot();
  dragging = false;
});
canvas.addEventListener("pointercancel", function () { dragging = false; });
canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

Array.prototype.forEach.call(document.querySelectorAll("[data-touch]"), function (btn) {
  var name = btn.getAttribute("data-touch");
  function on(e) { e.preventDefault(); touch[name] = true; btn.classList.add("held"); canvas.focus(); }
  function off(e) { e.preventDefault(); touch[name] = false; btn.classList.remove("held"); }
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointercancel", off);
  btn.addEventListener("pointerleave", off);
});

/* ============ main loop ============ */
var lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  try { loopFrame(now); } catch (e) { console.error(e); }
}
function loopFrame(now) {
  var dt = Math.min(((now || 0) - lastTime) / 1000, 0.05);
  if (dt < 0) dt = 0;
  lastTime = now || lastTime;

  if (started && !invOpen) {
    if (gameMode === "pacman") {
      updatePacman(dt);
    } else {
      var speed = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 3.4 : 2.1;
      var turn = 2.4 * dt;
      if (keys["ArrowLeft"] || touch.left) rotatePlayer(-turn);
      if (keys["ArrowRight"] || touch.right) rotatePlayer(turn);

      var rx = player.planeX / 0.66, ry = player.planeY / 0.66;
      var mx = 0, my = 0;
      if (keys["KeyW"] || keys["ArrowUp"] || touch.forward) { mx += player.dirX; my += player.dirY; }
      if (keys["KeyS"] || keys["ArrowDown"]) { mx -= player.dirX; my -= player.dirY; }
      if (keys["KeyD"]) { mx += rx; my += ry; }
      if (keys["KeyA"]) { mx -= rx; my -= ry; }
      if (mx !== 0 || my !== 0) {
        var len = Math.sqrt(mx * mx + my * my);
        tryMove(mx / len * speed * dt, my / len * speed * dt);
      }
      if (keys["Space"] || touch.fire) shoot();
      checkPickups();
      updatePanelFor(player.x, player.y);
    }
  }

  if (gameMode === "pacman") renderPacman(now);
  else renderWolf();
}
try { setMode("heat"); } catch (e) { console.error(e); }
try { setYear(2026); } catch (e) { console.error(e); }
try { updatePanelFor(player.x, player.y); } catch (e) { console.error(e); }
requestAnimationFrame(loop);
