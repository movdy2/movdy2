"use strict";

/* ============ footer-less fullscreen game ============ */
document.getElementById("year") && (document.getElementById("year").textContent = new Date().getFullYear());

var canvas = document.getElementById("game");
var ctx = canvas.getContext("2d");
var shell = document.getElementById("gameShell");
var W = canvas.width, H = canvas.height;
var zBuffer = new Float32Array(W);

var mini = document.getElementById("minimap");
var mctx = mini.getContext("2d");
mctx.imageSmoothingEnabled = false;

var hudAmmo = document.getElementById("hudAmmo");
var hudScore = document.getElementById("hudScore");
var hudFiles = document.getElementById("hudFiles");
var hudSector = document.getElementById("hudSector");
var muzzle = document.getElementById("muzzle");
var hitmarker = document.getElementById("hitmarker");
var toast = document.getElementById("toast");
var overlay = document.getElementById("startOverlay");
var panelTitle = document.getElementById("panelTitle");
var panelBody = document.getElementById("panelBody");
var inventory = document.getElementById("inventory");

/* Resize backing store to window aspect (chunky pixels via CSS upscale) */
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

/* ============ map (1=brick 2=tech 3=lab hazard 4=server) ============ */
var MAP = [
  "1111111111111111",
  "1000000110000001",
  "1011100101110101",
  "1000100000100001",
  "1000102220100001",
  "1000002000001001",
  "1110110000111001",
  "1000100003300001",
  "1000100003300001",
  "1000004000001101",
  "1011104011100001",
  "1000100000100001",
  "1000110000111001",
  "1000000000100001",
  "1000000000000001",
  "1111111111111111"
];
var MW = MAP[0].length, MH = MAP.length;
var HEAT = {"2026":{"total":614,"weeks":["0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000100","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000040","0000103","4443444","0123000","302442"]},"2027":{"total":4,"weeks":["0000020","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000","0000000"]}};
function cellAt(x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 1;
  var c = MAP[y].charAt(x);
  return c === "0" ? 0 : parseInt(c, 10);
}

/* ============ procedural 8-bit textures ============ */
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
    g.font = "bold 34px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(letter, 32, 34);
    g.fillStyle = "#d8b25c";
    g.fillRect(14, 14, 4, 4); g.fillRect(46, 14, 4, 4); g.fillRect(14, 46, 4, 4); g.fillRect(46, 46, 4, 4);
  });
}

/* ============ player / state ============ */
var player = { x: 8.5, y: 13.5, dirX: 0, dirY: -1, planeX: 0.66, planeY: 0 };
var keys = {}, touch = {};
var started = false, invOpen = false;
var ammo = 30, score = 0, filesFound = 0, centerDist = 99, lastShot = 0;

var barrels = [
  { x: 3.5, y: 3.5, alive: true, tex: BARREL },
  { x: 12.5, y: 4.5, alive: true, tex: BARREL },
  { x: 2.5, y: 11.5, alive: true, tex: BARREL },
  { x: 8.5, y: 12.5, alive: true, tex: BARREL },
  { x: 13.5, y: 12.5, alive: true, tex: BARREL }
];

var pickups = [
  { x: 2.5, y: 5.5, name: "ROBLOX FILE", tex: makePickupTex("R", "#9B0000"), taken: false },
  { x: 6.5, y: 1.5, name: "UNREAL FILE", tex: makePickupTex("U", "#33415c"), taken: false },
  { x: 12.5, y: 2.5, name: "SIGMOS FILE", tex: makePickupTex("S", "#8a6d00"), taken: false },
  { x: 9.5, y: 5.5, name: "OPTICAL FILE", tex: makePickupTex("O", "#1d5c4d"), taken: false },
  { x: 2.5, y: 9.5, name: "BAKERY FILE", tex: makePickupTex("B", "#8a4d1f"), taken: false },
  { x: 2.5, y: 12.5, name: "SAP-1 FILE", tex: makePickupTex("8", "#5c2a72"), taken: false },
  { x: 14.5, y: 9.5, name: "SCRIPTS FILE", tex: makePickupTex(">", "#1d5c2a"), taken: false }
];

/* ============ sector panels (the rooms ARE the portfolio) ============ */
var PANELS = {
  HQ: {
    title: "🐧 ARCH LINUX HQ",
    body: "<p>📍 Egypt 🇪🇬 · UAE 🇦🇪 — game dev &amp; CS student. Walk into the other rooms to load their files.</p>" +
      "<p><b>Languages:</b> Lua · C++ · C for Embedded · HTML · CSS · JS · Python · 8086 Assembly</p>" +
      "<p><b>Tools:</b> ESP32 · Arduino · Obsidian · Flask · Git · Qt</p>" +
      "<p>🐧 <b>IT, Linux, Networks &amp; Bash Scripting</b> — Arch sysadmin, Cisco/Wireshark networking, Bash automation: " +
      "<a href=\"https://github.com/movdy2/movdy2/tree/main/scripts\" target=\"_blank\" rel=\"noopener\">scripts toolkit ↗</a></p>"
  },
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
  EMBEDDED: {
    title: "🔌 EMBEDDED BAY",
    body: "<p>🥖 <b><a href=\"https://github.com/movdy2/Bakery-Oven-Temperature-Controller\" target=\"_blank\" rel=\"noopener\">Bakery Oven Temperature Controller ↗</a></b> — sensor feedback, control logic, dashboard.</p>" +
      "<p>🖥️ <b>SAP-1 Computer</b> — 8-bit computer built from scratch · ⚙️ <b>8086 Emulator</b> (8086 Assembly) · 🔌 ESP32 / Arduino in C for Embedded</p>"
  }
};
var lastSectorKey = "";
function sectorKey() {
  var west = player.x < MW / 2, north = player.y < MH / 2;
  if (north && west) return "GAME";
  if (north) return "PHYSICS";
  if (west) return "EMBEDDED";
  return "HQ";
}
function updatePanel() {
  var k = sectorKey();
  if (k === lastSectorKey) return;
  lastSectorKey = k;
  panelTitle.textContent = PANELS[k].title;
  panelBody.innerHTML = PANELS[k].body;
  hudSector.textContent = PANELS[k].title;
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
  if (!started || invOpen || now - lastShot < 180) return;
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

/* ============ input ============ */
function startGame() {
  if (started) return;
  started = true;
  overlay.classList.add("hidden");
  canvas.focus();
  /* fullscreen first, then pointer lock (both best-effort) */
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
  if (e.code === "KeyR") reload();
});
window.addEventListener("keyup", function (e) { keys[e.code] = false; });

document.addEventListener("mousemove", function (e) {
  if (started && !invOpen && document.pointerLockElement === canvas) rotatePlayer(e.movementX * 0.0022);
});

var dragging = false, dragLastX = 0, dragMoved = 0;
canvas.addEventListener("pointerdown", function (e) {
  canvas.focus();
  if (!started || invOpen) return;
  dragging = true; dragMoved = 0; dragLastX = e.clientX;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener("pointermove", function (e) {
  if (!dragging || !started || invOpen || document.pointerLockElement === canvas) return;
  var dx = e.clientX - dragLastX;
  dragLastX = e.clientX;
  dragMoved += Math.abs(dx);
  rotatePlayer(dx * 0.0035);
});
canvas.addEventListener("pointerup", function () {
  if (dragging && dragMoved < 6) shoot();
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

/* ============ rendering ============ */
function render() {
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

    ctx.drawImage(TEX[hitCell - 1], texX, 0, 1, 64, x, drawStart, 1, lineH);
    if (side === 1) {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillRect(x, drawStart, 1, lineH);
    }
    if (x === (W >> 1)) centerDist = perp;
  }

  /* sprites: barrels + pickups, far to near */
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
      ctx.drawImage(s.tex, texCol, 0, 1, 64, stripe, drawStartY, 1, size);
    }
  });

  renderMinimap();
}

var miniColors = ["#26262b", "#8a2a22", "#2e4a66", "#3d5a2e", "#8a6d1f"];
var HEAT_COLORS = ["#17171c", "#4a0d0d", "#7a1010", "#b80000", "#ff3b30"];
var MONTHS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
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

/* ============ main loop ============ */
var lastTime = performance.now();
function loop(now) {
  var dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (started && !invOpen) {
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
    updatePanel();
  }

  render();
  requestAnimationFrame(loop);
}
setMode("heat");
setYear(2026);
updatePanel();
requestAnimationFrame(loop);
