"use strict";

/* ============ footer year ============ */
document.getElementById("year").textContent = new Date().getFullYear();

/* ============ Wolfenstein-style raycaster ============ */
var canvas = document.getElementById("game");
var ctx = canvas.getContext("2d");
var W = canvas.width, H = canvas.height;
ctx.imageSmoothingEnabled = false;

var mini = document.getElementById("minimap");
var mctx = mini.getContext("2d");
mctx.imageSmoothingEnabled = false;

var hudAmmo = document.getElementById("hudAmmo");
var hudScore = document.getElementById("hudScore");
var hudSector = document.getElementById("hudSector");
var muzzle = document.getElementById("muzzle");
var hitmarker = document.getElementById("hitmarker");
var overlay = document.getElementById("startOverlay");

/* Map: 1=brick, 2=tech screens, 3=lab hazard, 4=server gold. Rooms/sector walls differ per area. */
var MAP = [
  "1111111111111111",
  "1000000000000001",
  "1011100111000101",
  "1000100000100001",
  "1000102210100001",
  "1000002200001001",
  "1110110000111001",
  "1000103300100001",
  "1000103300100001",
  "1000004000001101",
  "1011104011100001",
  "1000100000100001",
  "1000110000111001",
  "1000000000100001",
  "1000000000000001",
  "1111111111111111"
];
var MW = MAP[0].length, MH = MAP.length;

function cellAt(x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 1;
  var c = MAP[y].charAt(x);
  return c === "0" ? 0 : parseInt(c, 10);
}

/* ---- procedural 8-bit textures (64x64) ---- */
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
  /* 1 brick */
  makeTex(function (g) {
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
  /* 2 tech screens */
  makeTex(function (g) {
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
  /* 3 lab hazard stripes */
  makeTex(function (g) {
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
  /* 4 server / gold vents */
  makeTex(function (g) {
    g.fillStyle = "#241d16"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#171207";
    for (var y = 8; y < 56; y += 12) g.fillRect(8, y, 48, 5);
    g.fillStyle = "#9B0000"; g.fillRect(8, 4, 48, 3);
    for (var i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? "#57ff8a" : "#ffb300";
      g.fillRect(10 + i * 11, 58, 5, 3);
    }
    g.strokeStyle = "#4a3a20"; g.lineWidth = 2; g.strokeRect(2, 2, 60, 60);
  })
];

/* barrel sprite */
var BARREL = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#6e3a16"; g.fillRect(16, 8, 32, 48);
  g.fillStyle = "#8a4d1f"; g.fillRect(16, 8, 8, 48);
  g.fillStyle = "#9B0000"; g.fillRect(16, 18, 32, 6); g.fillRect(16, 40, 32, 6);
  g.fillStyle = "#d8b25c"; g.fillRect(16, 8, 32, 3); g.fillRect(16, 53, 32, 3);
  g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(40, 8, 8, 48);
});

/* ---- player & state ---- */
var player = { x: 8.5, y: 13.5, dirX: 0, dirY: -1, planeX: 0.66, planeY: 0 };
var keys = {};
var touch = {};
var started = false;
var ammo = 30, score = 0, centerDist = 99, lastShot = 0, lastSector = "";

var sprites = [
  { x: 3.5, y: 3.5, alive: true },
  { x: 12.5, y: 4.5, alive: true },
  { x: 2.5, y: 11.5, alive: true },
  { x: 8.5, y: 12.5, alive: true },
  { x: 13.5, y: 12.5, alive: true }
];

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

function sectorName() {
  var west = player.x < MW / 2, north = player.y < MH / 2;
  if (north && west) return "GAME DEV LAB";
  if (north) return "PHYSICS LAB";
  if (west) return "EMBEDDED BAY";
  return "ARCH LINUX HQ";
}

/* ---- audio blip (created on first shot) ---- */
var audioCtx = null;
function blip(freqFrom, freqTo, dur) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(freqFrom, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}

function shoot() {
  var now = performance.now();
  if (!started || now - lastShot < 180) return;
  lastShot = now;
  if (ammo <= 0) { reload(); return; }
  ammo--; hudAmmo.textContent = ammo;
  blip(220, 40, 0.09);

  muzzle.classList.add("on");
  setTimeout(function () { muzzle.classList.remove("on"); }, 70);

  var hit = centerDist < 4.5;
  if (hit) {
    hitmarker.classList.add("on");
    setTimeout(function () { hitmarker.classList.remove("on"); }, 160);
    score += 5; hudScore.textContent = score;
  }
  /* kill a barrel in front of the crosshair */
  for (var i = 0; i < sprites.length; i++) {
    var s = sprites[i];
    if (!s.alive) continue;
    var dx = s.x - player.x, dy = s.y - player.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 3) continue;
    var ang = Math.atan2(dy, dx), pAng = Math.atan2(player.dirY, player.dirX);
    var diff = Math.abs(ang - pAng);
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

function reload() {
  ammo = 30; hudAmmo.textContent = ammo;
  blip(330, 660, 0.1);
}

/* ---- input ---- */
function startGame() {
  if (started) return;
  started = true;
  overlay.classList.add("hidden");
  canvas.focus();
  try {
    var p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(function () { /* drag-look fallback */ });
  } catch (e) { /* drag-look fallback */ }
}
document.getElementById("startBtn").addEventListener("click", startGame);
overlay.addEventListener("click", startGame);

window.addEventListener("keydown", function (e) {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0 && started) e.preventDefault();
  keys[e.code] = true;
  if (e.code === "KeyR") reload();
});
window.addEventListener("keyup", function (e) { keys[e.code] = false; });

document.addEventListener("mousemove", function (e) {
  if (started && document.pointerLockElement === canvas) rotatePlayer(e.movementX * 0.0022);
});

/* drag to look; a clean click shoots */
var dragging = false, dragLastX = 0, dragMoved = 0;
canvas.addEventListener("pointerdown", function (e) {
  canvas.focus();
  if (!started) return;
  dragging = true; dragMoved = 0; dragLastX = e.clientX;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", function (e) {
  if (!dragging || !started || document.pointerLockElement === canvas) return;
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

/* touch buttons */
Array.prototype.forEach.call(document.querySelectorAll("[data-touch]"), function (btn) {
  var name = btn.getAttribute("data-touch");
  function on(e) { e.preventDefault(); touch[name] = true; btn.classList.add("held"); canvas.focus(); }
  function off(e) { e.preventDefault(); touch[name] = false; btn.classList.remove("held"); }
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointercancel", off);
  btn.addEventListener("pointerleave", off);
});

/* ---- rendering ---- */
var zBuffer = new Float32Array(W);

function render() {
  /* ceiling + floor */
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
    var perp = side === 0
      ? (sideDistX - deltaX)
      : (sideDistY - deltaY);
    if (perp <= 0) perp = 0.001;
    zBuffer[x] = perp;

    var lineH = H / perp;
    var drawStart = -lineH / 2 + H / 2;

    var wallX = side === 0
      ? player.y + perp * rayDirY
      : player.x + perp * rayDirX;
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

  /* sprites (barrels), far to near */
  var visible = sprites.filter(function (s) { return s.alive; });
  visible.sort(function (a, b) {
    var da = (a.x - player.x) ** 2 + (a.y - player.y) ** 2;
    var db = (b.x - player.x) ** 2 + (b.y - player.y) ** 2;
    return db - da;
  });
  var invDet = 1.0 / (player.planeX * player.dirY - player.dirX * player.planeY);
  visible.forEach(function (s) {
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
      ctx.drawImage(BARREL, texCol, 0, 1, 64, stripe, drawStartY, 1, size);
    }
  });

  renderMinimap();
}

var miniColors = ["#26262b", "#8a2a22", "#2e4a66", "#3d5a2e", "#8a6d1f"];
function renderMinimap() {
  var s = 128 / MW;
  for (var y = 0; y < MH; y++) {
    for (var x = 0; x < MW; x++) {
      mctx.fillStyle = miniColors[cellAt(x, y)];
      mctx.fillRect(x * s, y * s, s - 1, s - 1);
    }
  }
  mctx.fillStyle = "#ffffff";
  mctx.fillRect(player.x * s - 2, player.y * s - 2, 4, 4);
  mctx.strokeStyle = "#57ff8a";
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(player.x * s, player.y * s);
  mctx.lineTo((player.x + player.dirX) * s, (player.y + player.dirY) * s);
  mctx.stroke();
}

/* ---- main loop ---- */
var lastTime = performance.now();
function loop(now) {
  var dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (started) {
    var speed = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 3.4 : 2.1;
    var turn = 2.4 * dt;
    if (keys["ArrowLeft"]) rotatePlayer(-turn);
    if (keys["ArrowRight"]) rotatePlayer(turn);
    if (touch.left) rotatePlayer(-turn);
    if (touch.right) rotatePlayer(turn);

    /* right-vector = plane direction (already perpendicular, length .66 -> normalize) */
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

    var sector = sectorName();
    if (sector !== lastSector) { lastSector = sector; hudSector.textContent = sector; }
  }

  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
