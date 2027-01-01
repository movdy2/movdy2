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
var hudHpEl = document.getElementById("hudHp");
var damageFlash = document.getElementById("damageFlash");
var faceCanvasEl = document.getElementById("faceCanvas");
var fctx = faceCanvasEl ? faceCanvasEl.getContext("2d") : null;
var playerHp = 100;
var faceLookX = 0, faceLookY = 0, lookKick = 0;
var faceGrimaceUntil = 0, faceHurtUntil = 0;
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
  "1000001000010001",
  "1000000000010001",
  "1002201000014001",
  "1000001030010001",
  "1000001000000001",
  "1000001000010401",
  "1110111101110111",
  "1000010000100001",
  "1040010000002001",
  "1000010030100001",
  "1000010000100001",
  "1000000000100021",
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
  { x: 5.5, y: 2.5, alive: true, tex: BARREL },
  { x: 10.5, y: 6.5, alive: true, tex: BARREL },
  { x: 6.5, y: 9.5, alive: true, tex: BARREL },
  { x: 11.5, y: 12.5, alive: true, tex: BARREL }
];

var pickups = [
  { x: 2.5, y: 2.5, name: "ROBLOX FILE", tex: makePickupTex("R", "#9B0000"), taken: false },
  { x: 4.5, y: 5.5, name: "UNREAL FILE", tex: makePickupTex("U", "#33415c"), taken: false },
  { x: 7.5, y: 2.5, name: "OPTICAL FILE", tex: makePickupTex("O", "#1d5c4d"), taken: false },
  { x: 9.5, y: 5.5, name: "SIGMOS FILE", tex: makePickupTex("S", "#8a6d00"), taken: false },
  { x: 12.5, y: 2.5, name: "CPP FILE", tex: makePickupTex("C+", "#9B0000"), taken: false },
  { x: 13.5, y: 5.5, name: "PYTHON FILE", tex: makePickupTex("P", "#3776AB"), taken: false },
  { x: 2.5, y: 10.5, name: "BAKERY FILE", tex: makePickupTex("B", "#8a4d1f"), taken: false },
  { x: 3.5, y: 13.5, name: "SAP-1 FILE", tex: makePickupTex("8", "#5c2a72"), taken: false },
  { x: 7.5, y: 10.5, name: "SCRIPTS FILE", tex: makePickupTex(">", "#1d5c2a"), taken: false },
  { x: 8.5, y: 12.5, name: "LINUX FILE", tex: makePickupTex("L", "#44444d"), taken: false },
  { x: 12.5, y: 11.5, name: "ESP32 FILE", tex: makePickupTex("E", "#333333"), taken: false },
  { x: 13.5, y: 13.5, name: "TOOLS FILE", tex: makePickupTex("G", "#9B0000"), taken: false }
];

function makeSpriteTex(rows, pal) {
  var c = document.createElement("canvas");
  c.width = rows[0].length * 4; c.height = rows.length * 4;
  var g = c.getContext("2d");
  for (var r = 0; r < rows.length; r++) for (var col = 0; col < rows[r].length; col++) {
    var ch = rows[r].charAt(col);
    if (ch === "." || !pal[ch]) continue;
    g.fillStyle = pal[ch];
    g.fillRect(col * 4, r * 4, 4, 4);
  }
  return c;
}
var SOLDIER_PAL = { H: "#46503e", F: "#a8bfa0", E: "#10131a", U: "#5c6353", D: "#3c4038", B: "#211d19", G: "#15171c", S: "#a8bfa0" };
var SOLDIER_BODY = [
    "................",
    ".....HHHHHH.....",
    "....HHHHHHHH....",
    "...HHHHHHHHHH...",
    "...HHHHHHHHHH...",
    "....FFFFFFFF....",
    "....FEFFFFEF....",
    "....FFFFFFFF....",
    ".....FFFFFF.....",
    "....UUUUUUUU....",
    "..UUUUUUUUUUUU..",
    "..UUUUUUUUUUUU..",
    "..UUUUUUUUUGGG..",
    ".SUUUUUUUUUGGGS.",
    "....UUUUUUUU....",
    "....DDDDDDDD...."
];
var SOLDIER_LEGS_A = [
    "....DDD..DDD....",
    "....DDD..DDD....",
    "...DDD....DDD...",
    "...DDD....DDD...",
    "..BBB......BBB..",
    "..BBB......BBB.."
];
var SOLDIER_LEGS_B = [
    "...DDD.DDD......",
    "...DDD.DDD......",
    "....DDD..DDD....",
    "....DDD..DDD....",
    "..BBBB...BBB....",
    ".BBBB.....BBBB.."
];
function makeSoldierTex(legs, pal) { return makeSpriteTex(SOLDIER_BODY.concat(legs), pal || SOLDIER_PAL); }
var TEX_SOLDIER_A = makeSoldierTex(SOLDIER_LEGS_A);
var TEX_SOLDIER_B = makeSoldierTex(SOLDIER_LEGS_B);
var TEX_SOLDIER_HIT = makeSoldierTex(SOLDIER_LEGS_A, { H: "#8f9784", F: "#ffc0a8", E: "#3a0d08", U: "#e6cfc0", D: "#b39a8a", B: "#5a4638", G: "#3a3f4a", S: "#ffc0a8" });
var TEX_SOLDIER_DEAD = makeSpriteTex([
    "................",
    "................",
    ".....HHHH.......",
    "....HHHHHH......",
    "..UUUUUUUUUU....",
    ".UUUDDUUUUDDUU..",
    ".UUUUUUUUUUUU...",
    "..DDDDDDDDDD....",
    ".BBB......BBB...",
    "................"
], SOLDIER_PAL);
var GUN_ROWS = [
  "........................",
  "..........KKKK..........",
  "..........KLLK..........",
  ".........KLLLLK.........",
  ".........KLLLLK.........",
  ".........KMMMMK.........",
  ".SSSS...KMMMMMMK...SSSS.",
  ".SSSS..KMMMMMMMMK..SSSS.",
  "..SSS.KMMMMMMMMMMK.SSS..",
  "..SSS.KMMKMMMMKMMK.SSS..",
  ".SSSS.KMMMMMMMMMMMK.SSS.",
  ".GGGG..KMMMMMMMMK..GGGG.",
  ".GGGG.KMMMKKKKMMMK.GGGG.",
  "..GGG..KKKKKKKKKK..GGG..",
  "..GGG....KKKKKK....GGG..",
  ".........KKKKKK........."
];
var GUN_PAL = { K: "#23262b", L: "#6a7280", M: "#3d434b", S: "#d8a878", G: "#3d5a2e" };
var gunTex = makeSpriteTex(GUN_ROWS, GUN_PAL);
var gunRecoil = 0, gunFlashUntil = 0, bobPhase = 0;
function starPath(g2, cx, cy, spikes, outer, inner) {
  var rot = -Math.PI / 2, step = Math.PI / spikes;
  g2.beginPath();
  g2.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
  for (var i = 0; i < spikes; i++) {
    rot += step;
    g2.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
    rot += step;
    g2.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
  }
  g2.closePath();
}
var TEX_SOLDIER_FIRE = (function () {
  var c = document.createElement("canvas");
  c.width = 64; c.height = 88;
  var g = c.getContext("2d");
  g.drawImage(TEX_SOLDIER_A, 0, 0);
  g.fillStyle = "#ffe135";
  starPath(g, 57, 52, 5, 10, 4.5);
  g.fill();
  g.fillStyle = "#ff8a1c";
  starPath(g, 57, 52, 5, 5.5, 2.5);
  g.fill();
  return c;
})();

/* Doom-style first-person gun viewmodel (bobbing + recoil + muzzle flash) */
function drawWeapon(now) {
  var gw = Math.round(W * 0.36);
  var gh = Math.round(gw * gunTex.height / gunTex.width);
  var bobY = Math.round(Math.sin(bobPhase) * 3);
  var bobX = Math.round(Math.cos(bobPhase * 0.5) * 2);
  var gx = Math.round((W - gw) / 2 + bobX);
  var gy = Math.round(H - gh + 6 + bobY - gunRecoil * 9);
  ctx.drawImage(gunTex, gx, gy, gw, gh);
  if (now < gunFlashUntil) {
    var fx = gx + gw / 2, fy = gy + gh * 0.1;
    ctx.fillStyle = "#ffe135";
    starPath(ctx, fx, fy, 5, gw * 0.11, gw * 0.05);
    ctx.fill();
    ctx.fillStyle = "#ff8a1c";
    starPath(ctx, fx, fy, 5, gw * 0.06, gw * 0.028);
    ctx.fill();
  }
}

/* ============ Wolfenstein-style guard enemies (patrol -> chase -> attack) ============ */
var enemies = [
  { sx: 4, sy: 1, wp: [[1, 1], [4, 5], [1, 5]] },
  { sx: 9, sy: 2, wp: [[7, 1], [10, 5], [7, 5]] },
  { sx: 13, sy: 1, wp: [[14, 5], [12, 2], [14, 2]] },
  { sx: 1, sy: 13, wp: [[1, 9], [4, 13], [4, 9]] },
  { sx: 6, sy: 8, wp: [[9, 8], [6, 13], [9, 13]] },
  { sx: 14, sy: 10, wp: [[11, 8], [14, 13], [11, 13]] }
].map(function (d) {
  return {
    x: d.sx + 0.5, y: d.sy + 0.5, sx: d.sx, sy: d.sy, wps: d.wp, wpi: 0,
    dirX: 1, dirY: 0, hp: 3, state: "patrol", lastSeen: 0, nextAttack: 0,
    flashUntil: 0, muzzleUntil: 0, respawnAt: 0, tex: TEX_SOLDIER_A, hScale: 1
  };
});

function hasLOS(x0, y0, x1, y1) {
  var dist = Math.hypot(x1 - x0, y1 - y0);
  var steps = Math.max(1, Math.ceil(dist * 6));
  for (var i = 1; i < steps; i++) {
    var t = i / steps;
    if (cellAt(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t)) > 0) return false;
  }
  return true;
}

/* tile-center chaser movement (same snap logic as stepEntity, free target cell) */
function stepChaser(e, tx, ty, speed, dt) {
  var cx = Math.floor(e.x), cy = Math.floor(e.y);
  var centerX = cx + 0.5, centerY = cy + 0.5;
  var step = speed * dt;
  if (e.dirX === 0 && e.dirY === 0) { e.dirX = 1; e.dirY = 0; }
  var along = (centerX - e.x) * e.dirX + (centerY - e.y) * e.dirY;
  if (along >= -0.001 && along <= step + 0.001) {
    e.x = centerX; e.y = centerY;
    var dists = bfsDistances(tx, ty);
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var opts = dirs.filter(function (d) { return openCell(cx + d[0], cy + d[1]); });
    if (opts.length) {
      var nonRev = opts.filter(function (d) { return !(d[0] === -e.dirX && d[1] === -e.dirY); });
      var pool = nonRev.length ? nonRev : opts;
      pool.sort(function (a, b) { return dists[(cy + a[1]) * MW + cx + a[0]] - dists[(cy + b[1]) * MW + cx + b[0]]; });
      e.dirX = pool[0][0]; e.dirY = pool[0][1];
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

/* ============ player HP + Doom-style reactive face ============ */
function setHp(v) {
  playerHp = Math.max(0, Math.min(100, v));
  if (hudHpEl) hudHpEl.textContent = playerHp;
}
function damagePlayer(amount) {
  if (gameMode !== "wolf" || playerHp <= 0) return;
  setHp(playerHp - amount);
  faceHurtUntil = performance.now() + 350;
  damageFlash.classList.add("on");
  setTimeout(function () { damageFlash.classList.remove("on"); }, 180);
  if (playerHp <= 0) {
    showToast("☠️ YOU DIED — back at HQ (-200)");
    score = Math.max(0, score - 200); hudScore.textContent = score;
    player.x = 8.5; player.y = 13.5; player.dirX = 0; player.dirY = -1; player.planeX = 0.66; player.planeY = 0;
    setHp(100);
    blip(200, 40, 0.4);
  }
}

var BLOOD_SPOTS = [[30, 10, 3, 6], [14, 16, 2, 8], [36, 20, 3, 4], [20, 6, 2, 5], [34, 30, 2, 7], [16, 34, 3, 3], [26, 42, 2, 5], [38, 12, 2, 4]];
function drawFace(now) {
  if (!fctx) return;
  var g = fctx;
  function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  var shocked = now < faceHurtUntil;
  var grinning = now < faceGrimaceUntil;
  var stage = playerHp > 75 ? 0 : playerHp > 50 ? 1 : playerHp > 25 ? 2 : 3;
  var blink = !shocked && (now % 3400) < 130;
  var lx = Math.round(faceLookX * 2), ly = Math.round(faceLookY);
  R(0, 50, 48, 6, "#31451f");
  R(8, 48, 32, 3, "#3d5a2e");
  R(19, 44, 10, 6, "#c78e5e");
  R(12, 10, 24, 32, "#d8a878");
  R(15, 42, 18, 4, "#d8a878");
  R(10, 24, 3, 8, "#d8a878"); R(35, 24, 3, 8, "#d8a878");
  R(10, 2, 28, 8, "#c9a227"); R(10, 10, 4, 12, "#c9a227"); R(34, 10, 4, 12, "#c9a227");
  R(10, 2, 28, 2, "#e8c84a");
  var browY = (grinning || shocked) ? 19 : 20;
  R(15, browY, 7, 2, "#4a3520"); R(26, browY, 7, 2, "#4a3520");
  if (grinning) { R(17, browY + 2, 2, 2, "#4a3520"); R(29, browY + 2, 2, 2, "#4a3520"); }
  if (blink) {
    R(15, 24, 6, 2, "#8a5f36"); R(27, 24, 6, 2, "#8a5f36");
  } else if (shocked) {
    R(15, 22, 6, 3, "#f4f0e6"); R(27, 22, 6, 3, "#f4f0e6");
    R(17 + lx, 23, 2, 1, "#14100c"); R(29 + lx, 23, 2, 1, "#14100c");
  } else {
    R(15, 22, 6, 4, "#f4f0e6"); R(27, 22, 6, 4, "#f4f0e6");
    R(17 + lx, 23 + ly, 3, 3, "#14100c"); R(29 + lx, 23 + ly, 3, 3, "#14100c");
  }
  R(22, 29, 4, 6, "#b07f4f"); R(21, 35, 6, 2, "#b07f4f");
  if (grinning) {
    R(17, 38, 14, 4, "#f4f0e6");
    R(20, 38, 1, 4, "#8a7a5a"); R(24, 38, 1, 4, "#8a7a5a"); R(28, 38, 1, 4, "#8a7a5a");
  } else if (shocked) {
    R(20, 38, 8, 5, "#4a1410");
  } else if (stage >= 2) {
    R(18, 39, 12, 3, "#f4f0e6");
    R(21, 39, 1, 3, "#8a7a5a"); R(25, 39, 1, 3, "#8a7a5a"); R(28, 39, 1, 3, "#8a7a5a");
  } else {
    R(19, 40, 10, 2, "#7a4a2a");
  }
  var nb = stage * 2;
  for (var bi = 0; bi < nb && bi < BLOOD_SPOTS.length; bi++) {
    var b = BLOOD_SPOTS[bi];
    R(b[0], b[1], b[2], b[3], "#9B0000");
  }
  if (stage === 3) { R(16, 12, 3, 10, "#c01515"); R(33, 14, 2, 8, "#c01515"); }
}

function updateEnemies(dt, now) {
  for (var i = 0; i < enemies.length; i++) {
    var en = enemies[i];
    if (en.state === "dead") {
      if (now > en.respawnAt) {
        en.x = en.sx + 0.5; en.y = en.sy + 0.5;
        en.hp = 3; en.state = "patrol"; en.wpi = 0;
        en.dirX = 1; en.dirY = 0; en.tex = TEX_SOLDIER_A; en.hScale = 1;
      }
      continue;
    }
    var dx = player.x - en.x, dy = player.y - en.y;
    var dist = Math.hypot(dx, dy);
    var sees = dist < 9 && hasLOS(en.x, en.y, player.x, player.y);
    if (sees) { en.state = "chase"; en.lastSeen = now; }
    else if (en.state === "chase" && now - en.lastSeen > 4000) en.state = "patrol";

    if (en.state === "chase") {
      var melee = dist < 1.1;
      if ((sees && dist < 7.5) || melee) {
        if (now >= en.nextAttack) {
          en.nextAttack = now + 900;
          damagePlayer(melee ? 8 : 6 + (Math.random() * 7 | 0));
          en.muzzleUntil = now + 90;
          blip(140, 60, 0.12);
        }
      }
      if (dist > 1.25 || !sees) {
        stepChaser(en, Math.floor(player.x), Math.floor(player.y), 1.9, dt);
      }
    } else {
      var wp = en.wps[en.wpi];
      if (Math.hypot(wp[0] + 0.5 - en.x, wp[1] + 0.5 - en.y) < 0.35) {
        en.wpi = (en.wpi + 1) % en.wps.length;
        wp = en.wps[en.wpi];
      }
      stepChaser(en, wp[0], wp[1], 1.05, dt);
    }

    /* never overlap the player */
    var pd = Math.hypot(player.x - en.x, player.y - en.y);
    if (pd < 0.7 && pd > 0.001) {
      var nnx = en.x - (player.x - en.x) / pd * (0.7 - pd);
      var nny = en.y - (player.y - en.y) / pd * (0.7 - pd);
      if (openCell(Math.floor(nnx), Math.floor(nny))) { en.x = nnx; en.y = nny; }
    }

    en.tex = now < en.flashUntil ? TEX_SOLDIER_HIT : (now < en.muzzleUntil ? TEX_SOLDIER_FIRE : ((((now / 220) | 0) % 2) ? TEX_SOLDIER_A : TEX_SOLDIER_B));
  }
}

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
  lookKick = Math.max(-1, Math.min(1, lookKick + angle * 6));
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
  faceGrimaceUntil = performance.now() + 200;
  gunRecoil = 1; gunFlashUntil = performance.now() + 60;
  for (var gi = 0; gi < enemies.length; gi++) {
    var ge = enemies[gi];
    if (ge.state !== "dead" && Math.hypot(ge.x - player.x, ge.y - player.y) < 7) { ge.state = "chase"; ge.lastSeen = performance.now(); }
  }
  muzzle.classList.add("on");
  setTimeout(function () { muzzle.classList.remove("on"); }, 70);
  if (centerDist < 4.5) {
    hitmarker.classList.add("on");
    setTimeout(function () { hitmarker.classList.remove("on"); }, 160);
    score += 5; hudScore.textContent = score;
  }
  var hitE = null, hitED = 1e9;
  for (var ei = 0; ei < enemies.length; ei++) {
    var en2 = enemies[ei];
    if (en2.state === "dead") continue;
    var edx = en2.x - player.x, edy = en2.y - player.y;
    var edist = Math.hypot(edx, edy);
    if (edist > 3.6 || edist >= hitED) continue;
    var ediff = Math.abs(Math.atan2(edy, edx) - Math.atan2(player.dirY, player.dirX));
    while (ediff > Math.PI) ediff = Math.abs(ediff - Math.PI * 2);
    if (ediff < 0.34) { hitE = en2; hitED = edist; }
  }
  if (hitE) {
    hitE.hp--;
    hitE.flashUntil = performance.now() + 110;
    hitE.state = "chase"; hitE.lastSeen = performance.now();
    hitmarker.classList.add("on");
    setTimeout(function () { hitmarker.classList.remove("on"); }, 160);
    score += 50; hudScore.textContent = score;
    blip(500, 200, 0.1);
    if (hitE.hp <= 0) {
      hitE.state = "dead";
      hitE.respawnAt = performance.now() + 18000;
      hitE.tex = TEX_SOLDIER_DEAD; hitE.hScale = 0.8;
      score += 200; hudScore.textContent = score;
      showToast("💀 GUARD DOWN +250");
      blip(700, 900, 0.15);
    }
  }
  if (!hitE) for (var i = 0; i < barrels.length; i++) {
    var s = barrels[i];
    if (!s.alive) continue;
    var dx = s.x - player.x, dy = s.y - player.y;
    if (Math.sqrt(dx * dx + dy * dy) > 3) continue;
    var diff = Math.abs(Math.atan2(dy, dx) - Math.atan2(player.dirY, player.dirX));
    while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
    if (diff < 0.3) {
      s.alive = false;
      score += 100; hudScore.textContent = score;
      if (Math.sqrt(dx * dx + dy * dy) < 2) damagePlayer(10);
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
  { x: 4.5, y: 2.5, dirX: -1, dirY: 0, color: "#e02020" },
  { x: 9.5, y: 11.5, dirX: 1, dirY: 0, color: "#3b82f6" },
  { x: 5.5, y: 6.5, dirX: 0, dirY: -1, color: "#ff9f1c" }
];
function resetPacPositions() {
  pac.x = 8.5; pac.y = 13.5; pac.dirX = 0; pac.dirY = -1; pac.face = -Math.PI / 2;
  pacWantX = 0; pacWantY = -1;
  ghosts[0].x = 4.5; ghosts[0].y = 2.5; ghosts[0].dirX = -1; ghosts[0].dirY = 0;
  ghosts[1].x = 9.5; ghosts[1].y = 11.5; ghosts[1].dirX = 1; ghosts[1].dirY = 0;
  ghosts[2].x = 5.5; ghosts[2].y = 6.5; ghosts[2].dirX = 0; ghosts[2].dirY = -1;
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
  enemies.forEach(function (en) { drawList.push(en); });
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
    if (!s.tex) return;
    var screenX = Math.floor((W / 2) * (1 + tX / tY));
    var size = H / tY;
    var tw = s.tex.width, th = s.tex.height;
    var dh = size * (th / tw) * (s.hScale || 1);
    var drawStartY = (H / 2 + size / 2) - dh;
    var startX = Math.floor(screenX - size / 2), endX = Math.floor(screenX + size / 2);
    for (var stripe = Math.max(0, startX); stripe < Math.min(W, endX); stripe++) {
      if (tY >= zBuffer[stripe]) continue;
      var texCol = Math.floor((stripe - startX) / size * tw);
      if (texCol < 0 || texCol >= tw) continue;
      ctx.drawImage(s.tex, texCol, 0, 1, th, stripe, drawStartY, 1, dh);
    }
  });

  drawWeapon(performance.now());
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

function drawMinimapHero(mx, my) {
  mctx.fillStyle = "#20242a";
  mctx.fillRect(mx - 3, my + 3, 2, 3); mctx.fillRect(mx + 1, my + 3, 2, 3);
  mctx.fillStyle = "#3d5a2e";
  mctx.fillRect(mx - 3, my - 1, 6, 5);
  mctx.fillStyle = "#9B0000";
  mctx.fillRect(mx - 3, my - 1, 6, 1);
  mctx.fillStyle = "#d8a878";
  mctx.fillRect(mx - 2, my - 5, 4, 4);
  mctx.fillStyle = "#c9a227";
  mctx.fillRect(mx - 2, my - 5, 4, 1);
  mctx.fillStyle = "#14100c";
  mctx.fillRect(mx - 1, my - 3, 1, 1); mctx.fillRect(mx + 1, my - 3, 1, 1);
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
  enemies.forEach(function (en) {
    if (en.state === "dead") return;
    mctx.fillStyle = "#e02020";
    mctx.fillRect(en.x * s - 2, en.y * s - 2, 4, 4);
    mctx.fillStyle = "#5c0d0d";
    mctx.fillRect(en.x * s - 1, en.y * s - 1, 2, 2);
  });
  drawMinimapHero(player.x * s, player.y * s);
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
        bobPhase += dt * 6.5;
      }
      if (keys["Space"] || touch.fire) shoot();
      checkPickups();
      updateEnemies(dt, now);
      updatePanelFor(player.x, player.y);
    }
  }

  lookKick *= 0.86;
  faceLookX += (lookKick - faceLookX) * 0.3;
  var lyT = (keys["KeyW"] || keys["ArrowUp"] || touch.forward) ? -1 : (keys["KeyS"] || keys["ArrowDown"]) ? 1 : 0;
  faceLookY += (lyT - faceLookY) * 0.12;
  gunRecoil = Math.max(0, gunRecoil - dt * 3.2);
  drawFace(now || 0);
  if (gameMode === "pacman") renderPacman(now);
  else renderWolf();
}
try { setMode("heat"); } catch (e) { console.error(e); }
try { setYear(2026); } catch (e) { console.error(e); }
try { updatePanelFor(player.x, player.y); } catch (e) { console.error(e); }
requestAnimationFrame(loop);
