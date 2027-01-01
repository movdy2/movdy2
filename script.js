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
var hudKills = document.getElementById("hudKills");
var objectiveEl = document.getElementById("objective");
var crosshairEl = document.getElementById("crosshair");
var kills = 0;
var reloadUntil = 0;
var deathScreen = document.getElementById("deathScreen");
var winScreen = document.getElementById("winScreen");
var winScore = document.getElementById("winScore");
var winKills = document.getElementById("winKills");
var winFiles = document.getElementById("winFiles");
var deathScore = document.getElementById("deathScore");
var deathKills = document.getElementById("deathKills");
var deathFiles = document.getElementById("deathFiles");
var muteBtn = document.getElementById("muteBtn");
var muteIcon = document.getElementById("muteIcon");
var muteLabel = document.getElementById("muteLabel");
var gameOver = false;
var gameWon = false; /* true only on the win screen: leaving goes to the portfolio, not back into the game */
var dodoPowers = false; /* Dodo Room powers — once earned, they continue in the normal game for the whole session */
var currentDiff = "normal";
var DIFFS = { easy: { hp: 0.7, dmg: 0.7 }, normal: { hp: 1, dmg: 1 }, hard: { hp: 1.4, dmg: 1.4 } };
var masterVol = 1;
var hudHpEl = document.getElementById("hudHp");
var damageFlash = document.getElementById("damageFlash");
var faceCanvasEl = document.getElementById("faceCanvas");
var fctx = faceCanvasEl ? faceCanvasEl.getContext("2d") : null;
var playerHp = 100;
var faceLookX = 0, faceLookY = 0, lookKick = 0;
var faceGrimaceUntil = 0, faceHurtUntil = 0;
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

/* ============ 6-room map (1=stone 2=wood 3=dungeon 4=prison) ============ */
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
var SECRET_MAP = ["55555", "50005", "50005", "50005", "55555"]; /* blue secret room east of the maze: cells x 20..24, y 0..4 (walls = cell 5) */
var IVAN_MAP = ["66666666", "60000006", "60000006", "60600606", "60000006", "60600606", "60000006", "66666666"]; /* Ivan's chamber pocket (BIG, with cover pillars at x22/x25, y9/y11): cells x 20..27, y 6..13 (walls = cell 6) */
function cellAt(x, y) {
  if (x >= 20 && x < 25 && y >= 0 && y < 5) { var sc = SECRET_MAP[y].charAt(x - 20); return sc === "0" ? 0 : parseInt(sc, 10); }
  if (x >= 20 && x < 28 && y >= 6 && y < 14) { var ic = IVAN_MAP[y - 6].charAt(x - 20); return ic === "0" ? 0 : parseInt(ic, 10); }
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
  makeTex(function (g) { /* gray stone bricks (MovdyStein Ep.1 dungeon wall) */
    g.fillStyle = "#2b2b2e"; g.fillRect(0, 0, 64, 64);
    var shades = ["#8a8d90", "#7d8083", "#96999c", "#84878a"];
    for (var row = 0; row < 4; row++) {
      var off = (row % 2) * -16;
      for (var col = -1; col < 3; col++) {
        g.fillStyle = shades[(row * 3 + col + 8) % 4];
        g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 14);
        g.fillStyle = "#b9bcbe"; g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 2);
        g.fillStyle = "#55585b"; g.fillRect(off + col * 32 + 1, row * 16 + 13, 30, 2);
      }
    }
    rndDots(g, "#3a3a3d", 70);
    rndDots(g, "#c4c7c9", 30);
  }),
  makeTex(function (g) { /* brown wood panels with cross beam + bolts */
    g.fillStyle = "#2e1c0e"; g.fillRect(0, 0, 64, 64);
    var woods = ["#6e4520", "#7a4e24", "#65401d", "#73501f"];
    for (var pp = 0; pp < 4; pp++) {
      g.fillStyle = woods[pp];
      g.fillRect(pp * 16 + 1, 0, 14, 64);
      g.fillStyle = "#8a5f30"; g.fillRect(pp * 16 + 1, 0, 3, 64);
      g.fillStyle = "#3a2410";
      for (var s2 = 0; s2 < 4; s2++) g.fillRect(pp * 16 + 4 + ((pp * 7 + s2 * 5) % 9), 8 + s2 * 15, 2, 5);
    }
    g.fillStyle = "#241708"; g.fillRect(0, 30, 64, 4);
    g.fillStyle = "#5a3a1a"; g.fillRect(0, 30, 64, 1);
    g.fillStyle = "#14100a";
    for (var bb = 0; bb < 4; bb++) { g.fillRect(bb * 16 + 7, 32, 3, 3); g.fillRect(bb * 16 + 7, 3, 3, 3); g.fillRect(bb * 16 + 7, 58, 3, 3); }
  }),
  makeTex(function (g) { /* mossy dungeon stone with blood drips */
    g.fillStyle = "#1a1e18"; g.fillRect(0, 0, 64, 64);
    var stones = ["#4a5248", "#414a3e", "#525c4c", "#3b443a"];
    for (var row2 = 0; row2 < 4; row2++) {
      var off2 = (row2 % 2) * -16;
      for (var col2 = -1; col2 < 3; col2++) {
        g.fillStyle = stones[(row2 * 2 + col2 + 8) % 4];
        g.fillRect(off2 + col2 * 32 + 1, row2 * 16 + 1, 30, 14);
        g.fillStyle = "#68745f"; g.fillRect(off2 + col2 * 32 + 1, row2 * 16 + 1, 30, 2);
        g.fillStyle = "#262b24"; g.fillRect(off2 + col2 * 32 + 1, row2 * 16 + 13, 30, 2);
      }
    }
    rndDots(g, "#2e4a22", 120);
    rndDots(g, "#101210", 80);
    g.fillStyle = "#6e0d0d";
    g.fillRect(10, 0, 3, 18); g.fillRect(11, 18, 2, 4);
    g.fillRect(47, 0, 3, 26); g.fillRect(48, 26, 2, 5);
    g.fillRect(30, 0, 2, 10);
  }),
  makeTex(function (g) { /* prison bars — something waits in the dark */
    g.fillStyle = "#0b0b0d"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#17181a";
    for (var by = 0; by < 4; by++) g.fillRect(0, by * 16, 64, 1);
    g.fillStyle = "#ff2a1e"; g.fillRect(27, 26, 3, 2); g.fillRect(35, 26, 3, 2);
    for (var bx = 2; bx < 64; bx += 9) {
      g.fillStyle = "#3c3f43"; g.fillRect(bx + 3, 0, 4, 64);
      g.fillStyle = "#767b81"; g.fillRect(bx, 0, 3, 64);
      g.fillStyle = "#a6abb1"; g.fillRect(bx, 0, 1, 64);
    }
    g.fillStyle = "#4c5054"; g.fillRect(0, 30, 64, 4);
    g.fillStyle = "#8a9096"; g.fillRect(0, 30, 64, 1);
    g.fillStyle = "#5c0a0a"; g.fillRect(6, 58, 18, 4); g.fillRect(40, 60, 12, 3);
  }),
  makeTex(function (g) { /* secret room: deep-blue starry stone */
    g.fillStyle = "#0a1a3a"; g.fillRect(0, 0, 64, 64);
    var shades = ["#1b3a6e", "#24477f", "#17325e", "#1e4076"];
    for (var row = 0; row < 4; row++) {
      var off = (row % 2) * -16;
      for (var col = -1; col < 3; col++) {
        g.fillStyle = shades[(row * 3 + col + 8) % 4];
        g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 14);
        g.fillStyle = "#4a7fc9"; g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 2);
        g.fillStyle = "#0d2145"; g.fillRect(off + col * 32 + 1, row * 16 + 13, 30, 2);
      }
    }
    rndDots(g, "#cfe6ff", 40);
    g.fillStyle = "#ffffff";
    g.fillRect(10, 12, 2, 6); g.fillRect(8, 14, 6, 2);
    g.fillRect(48, 34, 2, 6); g.fillRect(46, 36, 6, 2);
    g.fillRect(28, 52, 2, 6); g.fillRect(26, 54, 6, 2);
  }),
  makeTex(function (g) { /* Ivan's chamber: blood-red diamond wallpaper (Repin) over dark wood */
    g.fillStyle = "#191014"; g.fillRect(0, 0, 64, 64);
    for (var dr = 0; dr < 4; dr++) {
      for (var dc = -1; dc < 5; dc++) {
        var cx2 = dc * 16 + (dr % 2 ? 8 : 0), cy2 = 4 + dr * 12;
        g.fillStyle = (dr + dc) % 2 === 0 ? "#6d1626" : "#3d0d18";
        g.beginPath(); g.moveTo(cx2 + 8, cy2); g.lineTo(cx2 + 16, cy2 + 6); g.lineTo(cx2 + 8, cy2 + 12); g.lineTo(cx2, cy2 + 6); g.closePath(); g.fill();
        g.fillStyle = "#c9a44a"; g.fillRect(cx2 + 7, cy2 + 5, 2, 2);
      }
    }
    g.fillStyle = "#241610"; g.fillRect(0, 52, 64, 12);
    g.fillStyle = "#3a2418"; for (var pw = 0; pw < 64; pw += 16) g.fillRect(pw, 52, 1, 12);
    g.fillStyle = "#0d0806"; g.fillRect(0, 52, 64, 2);
  })
];

/* every department room has its own wall texture — all walls take the texture of the room you are in (default walls = cell 1) */
var TEX_ROOM = {
  GAME: makeTex(function (g) { /* dark pixel bricks with neon blocks */
    g.fillStyle = "#241d33"; g.fillRect(0, 0, 64, 64);
    var shades = ["#4a3f66", "#42375c", "#524670", "#3d3358"];
    for (var row = 0; row < 4; row++) {
      var off = (row % 2) * -16;
      for (var col = -1; col < 3; col++) {
        g.fillStyle = shades[(row * 3 + col + 8) % 4];
        g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 14);
        g.fillStyle = "#6a5c94"; g.fillRect(off + col * 32 + 1, row * 16 + 1, 30, 2);
        g.fillStyle = "#2c2440"; g.fillRect(off + col * 32 + 1, row * 16 + 13, 30, 2);
      }
    }
    var px = [[6, 4, "#ff5252"], [40, 10, "#57e6ff"], [22, 26, "#ffe135"], [52, 34, "#57ff8a"], [12, 48, "#ff8a1c"], [44, 54, "#57e6ff"], [30, 44, "#ff5252"]];
    for (var pi = 0; pi < px.length; pi++) { g.fillStyle = px[pi][2]; g.fillRect(px[pi][0], px[pi][1], 5, 5); }
  }),
  PHYSICS: makeTex(function (g) { /* graph-paper lab tiles with formulas */
    g.fillStyle = "#c3c9cf"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#9fb0ba";
    for (var gi = 0; gi < 64; gi += 8) { g.fillRect(gi, 0, 1, 64); g.fillRect(0, gi, 64, 1); }
    g.fillStyle = "#74828e";
    for (var gj = 0; gj < 64; gj += 16) { g.fillRect(gj, 0, 2, 64); g.fillRect(0, gj, 64, 2); }
    g.fillStyle = "#274b73"; g.font = "bold 8px monospace"; g.textAlign = "left";
    g.fillText("E=mc2", 3, 13); g.fillText("F=ma", 35, 29); g.fillText("a=b/c", 19, 45); g.fillText("v=d/t", 42, 61);
    g.strokeStyle = "#b01010"; g.lineWidth = 2;
    g.beginPath(); g.arc(52, 11, 5, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(11, 53, 5, 0, Math.PI * 2); g.stroke();
  }),
  LANG: makeTex(function (g) { /* terminal code wall */
    g.fillStyle = "#0a1a0f"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#1e5c34"; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62);
    var cols = ["#57ff8a", "#2ea85c", "#c8ffd8", "#ffe135"];
    for (var row2 = 0; row2 < 7; row2++) {
      var y2 = 6 + row2 * 8, x2 = 6, n2 = 3 + ((row2 * 7) % 4);
      for (var seg = 0; seg < n2; seg++) {
        var w2 = 4 + ((row2 * 13 + seg * 7) % 9);
        g.fillStyle = cols[(row2 + seg) % 4];
        g.fillRect(x2, y2, w2, 3);
        x2 += w2 + 3;
        if (x2 > 54) break;
      }
    }
    g.fillStyle = "#57ff8a"; g.fillRect(6, 58, 6, 3);
  }),
  EMBEDDED: makeTex(function (g) { /* circuit board */
    g.fillStyle = "#14532d"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#1e7d46";
    g.fillRect(0, 10, 40, 3); g.fillRect(24, 26, 40, 3); g.fillRect(8, 42, 34, 3); g.fillRect(30, 58, 34, 3);
    g.fillRect(38, 10, 3, 34); g.fillRect(8, 26, 3, 32); g.fillRect(54, 42, 3, 19);
    g.fillStyle = "#0d3018";
    g.fillRect(20, 16, 9, 6); g.fillRect(44, 34, 9, 6); g.fillRect(14, 50, 9, 6);
    g.fillStyle = "#d8b25c";
    g.fillRect(38, 8, 5, 5); g.fillRect(38, 42, 5, 5); g.fillRect(6, 24, 5, 5);
    g.fillRect(6, 56, 5, 5); g.fillRect(52, 40, 5, 5); g.fillRect(52, 57, 5, 5);
    g.strokeStyle = "#e8f5e9"; g.lineWidth = 1;
    g.strokeRect(14, 35, 10, 10); g.strokeRect(42, 6, 12, 8);
  }),
  HQ: makeTex(function (g) { /* Arch-blue steel panels with rivets */
    g.fillStyle = "#22384c"; g.fillRect(0, 0, 64, 64);
    var shades = ["#33506b", "#2c465e", "#385672", "#2f4a63"];
    for (var pp = 0; pp < 4; pp++) {
      g.fillStyle = shades[pp]; g.fillRect(pp * 16 + 1, 0, 14, 64);
      g.fillStyle = "#4a7196"; g.fillRect(pp * 16 + 1, 0, 2, 64);
      g.fillStyle = "#9fc7e8";
      g.fillRect(pp * 16 + 4, 10, 2, 2); g.fillRect(pp * 16 + 11, 10, 2, 2);
      g.fillRect(pp * 16 + 4, 52, 2, 2); g.fillRect(pp * 16 + 11, 52, 2, 2);
      g.fillRect(pp * 16 + 4, 31, 2, 2); g.fillRect(pp * 16 + 11, 31, 2, 2);
    }
    g.fillStyle = "#1793D1"; g.fillRect(0, 0, 64, 5);
    g.fillStyle = "#0d4a6e"; g.fillRect(0, 5, 64, 2);
  }),
  TOOLS: makeTex(function (g) { /* workshop pegboard with hanging tools */
    g.fillStyle = "#5a3a1a"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#2e1c0e";
    for (var hx = 4; hx < 64; hx += 8) for (var hy = 4; hy < 64; hy += 8) g.fillRect(hx, hy, 2, 2);
    g.fillStyle = "#c8a878"; g.fillRect(10, 18, 4, 24);
    g.fillStyle = "#9aa0a6"; g.fillRect(6, 12, 12, 7);
    g.fillStyle = "#b8bcc0";
    g.beginPath(); g.arc(33, 13, 6, 0, Math.PI * 2); g.fill();
    g.fillRect(31, 16, 4, 26);
    g.fillStyle = "#5a3a1a"; g.fillRect(31, 6, 4, 5);
    g.fillStyle = "#c8ccd0"; g.fillRect(52, 10, 2, 16);
    g.fillStyle = "#b01010"; g.fillRect(49, 26, 8, 16);
  })
};
TEX_ROOM.IVAN = TEX[5]; /* renderer picks TEX[cell-1]: cell 6 (Ivan) -> TEX[5] */
TEX_ROOM.SECRET = TEX[4]; /* cell 5 (secret) -> TEX[4] */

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
/* pixel-art UI icons: every emoji in the UI is hand-drawn pixel art in code (no AI images) */
var ICON_PAL = { K: "#14181d", W: "#ffffff", R: "#e2231a", D: "#8a0d0d", G: "#57ff8a", g: "#2ea85c", B: "#2f6df6", b: "#1793D1", Y: "#ffe135", O: "#ff8a1c", P: "#b388ff", p: "#7a3ea8", S: "#d8a878", s: "#a8bfa0", T: "#9aa0a6", t: "#c8ccd0", N: "#6e4520", n: "#c98a5a", M: "#5c6066", A: "#e3d3a8", a: "#e3d3a8", I: "#9fd8ff", d: "#8d99ae", w: "#6e7b8f", E: "#14100c" };
var ICONS = {
  backpack: ["..OOOOOO..", ".ONNNNNNO.", ".ONNNNNNO.", "ONNNNNNNNO", "ONKNNNNKNO", "ONNNNNNNNO", ".ONRRRRNO.", ".ONRRRRNO.", ".ONNNNNNO.", "..ONNNNO..", "...OOOO..."],
  person: ["...SSSS...", "...SSSS...", "...SSSS...", "..SSSSSS..", ".BBBBBBBB.", "BBBBBBBBBB", "BBB.BB.BBB", "BBB.BB.BBB", "BBB....BBB"],
  people: ["..SSSS..SSSS..", "..SSSS..SSSS..", "..SSSS..SSSS..", ".BBBBBBBBBBBB.", "BBBBBBBBBBBBBB", "BBBBBBBBBBBBBB"],
  gamepad: ["..pppppppp..", ".pppppppppp.", "pppppppppppp", "ppWWppppRRpp", "ppWWppppGGpp", "ppppppppBBpp", ".pppppppppp.", "..pp....pp.."],
  penguin: ["...KKKK...", "..KKKKKK..", "..KWKKWK..", "...KOOOK..", "..KKKKKK..", ".KKWWWWKK.", ".KWWWWWWK.", ".KWWWWWWK.", ".KKWWWWKK.", "..KKKKKK..", "..OOOOOO.."],
  plug: ["..tt..tt..", "..tt..tt..", "..OOOOOO..", ".OOOOOOOO.", ".OOOOOOOO.", "..OOOOOO..", "...OOOO...", "....OO....", "....MM...."],
  bolt: [".....YYY.", "....YYY..", "...YYY...", "..YYYYYY.", "....YYY..", "...YYY...", "...YY....", "..YY.....", "..Y......"],
  flask: ["...tttt...", "...t..t...", "...t..t...", "..tBBBBt..", "..tBBBBt..", ".tBBWWBBt.", ".tBBBBBBt.", ".tBBBBBBt.", "..tBBBBt..", "...tttt..."],
  toolbox: ["...TTTTTT...", "..T......T..", "..TTTTTTTT..", ".RRRRRRRRRR.", "RRRRRRRRRRRR", "RRRRYYYYRRRR", "RRRRRRRRRRRR", ".RRRRRRRRRR."],
  fire: [".....R....", "....RR....", "....ROR...", "...ROOR...", "...ROOOR..", "..ROOOOR..", "..ROYOYOR.", ".ROYOOYOR.", ".ROOOOOOR.", "..ROOOOR..", "...OOOO..."],
  close: ["RR.....RR", "RRR...RRR", ".RRR.RRR.", "..RRRRR..", "...RRR...", "..RRRRR..", ".RRR.RRR.", "RRR...RRR", "RR.....RR"],
  skull: ["...WWWWW...", "..WWWWWWW..", ".WWWWWWWWW.", ".WKWWKWKWW.", ".WWWWWWWWW.", "..WWKWWKWW.", "..WWWWWWW..", "...W.W.W...", "...W.W.W..."],
  gear: ["..T.T.T..", ".TTTTTTT.", "T.TTT.T.T", "TTTKKKTTT", "TTKKKKKTT", "TTTKKKTTT", "T.TTT.T.T", ".TTTTTTT.", "..T.T.T.."],
  heart: [".RR....RR.", "RRRR..RRRR", "RRRRRRRRRR", "RRRRRRRRRR", ".RRRRRRRR.", "..RRRRRR..", "...RRRR...", "....RR...."],
  target: ["....RRR....", "..RRRRRRR..", ".RRWWWWRRR.", "RRWWBBBWWRR", "RWWBBBBBWWR", "RRWWBBBWWRR", ".RRWWWWRRR.", "..RRRRRRR..", "....RRR...."],
  music: [".....BBBB..", ".....B..B..", ".....B..B..", ".....B..B..", ".....B..B..", ".BBBBBBBB..", "BBBBBBBBB.."],
  trophy: [".YYYYYYYYY.", "YYKYYYYYKYY", "YYYYYYYYYYY", ".YYYYYYYYY.", "..YYYYYYY..", "...YYYYY...", "....YYY....", "....YYY....", "...YYYYY..."],
  boss: ["...EEEEEE..", "..EEEEEEEE.", "..EEssssEE.", ".ssssssssss", ".sKKssssKKs", ".sRRssssRRs", ".sssssssss.", ".sssKKKKsss", "..sssssss..", "...sssss..."],
  folder: ["YYYY.......", "YYYYYYYYYY.", "YYYYYYYYYYY", "YYKKKKKKKYY", "YYYYYYYYYYY", "YYYYYYYYYYY", ".YYYYYYYYY."],
  chart: [".Y...G...B.", ".Y...G...B.", ".Y...G.G.B.", ".Y.Y.G.G.B.", ".Y.Y.G.G.B.", ".Y.Y.G.G.B.", ".YYYYYYYYYY", ".KKKKKKKKKK"],
  telescope: ["..........BB", ".........BBB", "........BBB.", ".....TTTT...", "...TTTT.....", ".TTTT.......", "TTTT........", ".TT...T.....", ".T....T....."],
  bluecircle: ["..BBBB...", ".BBBBBB..", "BBBBBBBB.", "BBBBBBBB.", "BBBBBBBB.", "BBBBBBBB.", ".BBBBBB..", "..BBBB..."],
  joystick: ["....RRRR...", "...RRRRRR..", "...RRRRRR..", "....KKKK...", "....KKKK...", "....KKKK...", "..TTTTTT...", ".TTTTTTTT..", "TTTTTTTTTT.", ".TTTTTTTT.."],
  desktop: [".TTTTTTTTTT.", "TTTTTTTTTTTT", "TTGGGGGGGGTT", "TTGTTGGTTGTT", "TTGGGGGGGGTT", ".TTTTTTTTTT.", ".....TT.....", "....TTTT....", "..TTTTTTTT.."],
  painting: ["MMMMMMMMMMMM", "MbbbbbbbbbbM", "MbYbbbbbbbbM", "MbbbbbbbbbbM", "MbbbbbbbbbbM", "MaaaaaaaaaaM", "MaaaaaaaaaaM", "MaaaaaaaaaaM", "MMMMMMMMMMMM"],
  lock: ["...tttt...", "..t....t..", "..t....t..", ".tttttttt.", "tttttttttt", "tttKKKKttt", "ttttKKtttt", "ttttKKtttt"],
  door: [".MMMMMMMM.", ".MMMMMMMM.", ".MMKMMMMM.", ".MMMMMMMM.", ".MMMMMYMM.", ".MMMMMMMM.", ".MMMMMMMM.", ".MMMMMMMM.", ".MMMMMMMM.", ".MMMMMMMM.", ".MMMMMMMM.", ".MMMMMMMM."],
  bread: ["....NNNN...", "..NNNNNNN..", ".NNNNNNNNN.", "NNNNNNKNNN.", "NNNNNNNNN..", ".NNNNNNK...", "..NNNN....."],
  dodo: ["....BBBB....", "...BBBBBB...", "..ddddddddBB", "..ddKdddOOO.", "..ddddddddd.", ".dddddddddd.", ".wwdddddddd.", ".dddddddddd.", "..dd..dd....", "..OO..OO...."],
  cube: ["..IIIIII..", ".IIIIIIII.", ".IWIIIIIIW", ".IIIIIIII.", ".IIIIIIII.", ".IIIIIIWII", "..IIIIII.."],
  zombie: ["..KKKKKKK..", ".KsssssssK.", ".sssssssss.", ".sRRsssRRs.", ".sssssssss.", "..ssKKKss..", "..sRRRRRs..", "..sssssss..", "...KKKKK..."],
  sound: ["..SS.......",".SSSS..S...","SSSSSSSS.S.","SSSSSSSS..S","SSSSSSSS.S.",".SSSS..S...","..SS......."],
  mute: ["..SS.......",".SSSS...R..","SSSSSSSS.R.","SSSSSSSSRRR","SSSSSSSS.R.",".SSSS...R..","..SS......."],
  play: [".GGGG....", ".GGGGG...", ".GGGGGG..", ".GGGGGGG.", ".GGGGGG..", ".GGGGG...", ".GGGG...."],
};
function drawIcon(cv) {
  var rows = ICONS[cv.getAttribute("data-icon")];
  if (!rows) return;
  cv.width = rows[0].length; cv.height = rows.length;
  var g = cv.getContext("2d");
  for (var r = 0; r < rows.length; r++) for (var c = 0; c < rows[r].length; c++) {
    var col = ICON_PAL[rows[r].charAt(c)];
    if (!col) continue;
    g.fillStyle = col;
    g.fillRect(c, r, 1, 1);
  }
}
function hydrateIcons(root) {
  if (!root || !root.querySelectorAll) return;
  var list = root.querySelectorAll("canvas.pxico");
  for (var i = 0; i < list.length; i++) drawIcon(list[i]);
}
hydrateIcons(document);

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
/* Nazi zombie soldiers: dead skin, glowing red eyes, RED shirts, armband insignia, torn uniform, blood. Drawn in code (original art, Wolf3D sprite style). */
var ZOMBIE_PAL = { H: "#3a4034", F: "#9aa887", E: "#ff2a1e", U: "#8f1111", D: "#33362e", B: "#241d16", G: "#3a2c22", S: "#9aa887", R: "#5c0808", T: "#c98a6a", M: "#1c0f0c", W: "#e8e6df", N: "#14100c" };
var ZOMBIE_BODY = [
    "................",
    ".....HHHHHHH....",
    "....HHHHHHHHHH..",
    "....HHHDHHHHHH..",
    "....HHHHHHHHHH..",
    "....FFFFFFFF....",
    "....FEFFFFEF....",
    "....FDFMMDF.....",
    ".....FFRRFFF....",
    ".....FFFFFF.....",
    "...UUUUUUUUUU...",
    "..WNNWUUUUUUUU..",
    "..WWNUUTURUUUU..",
    "..WNNNUUUUUGUGS.",
    "....DDDDDDDD....",
    "....DDDDDDDD....",
];
var ZOMBIE_LEGS_A = [
    "....DDD..DDD....",
    "....DDD..DDD....",
    "...DDD....DDD...",
    "...DDD.....DDD..",
    "..BBB.......BBB.",
    ".BBBB.......BBBB",
];
var ZOMBIE_LEGS_B = [
    "....DDD..DDD....",
    "...DDD...DDD....",
    "....DDD.DDD.....",
    "....DDD..DDD....",
    "...BBBB..BBB....",
    "..BBBB.....BBBB.",
];
function makeZombieTex(legs, pal) { return makeSpriteTex(ZOMBIE_BODY.concat(legs), pal || ZOMBIE_PAL); }
/* normal enemy (Wolf3D guard homage): steel helmet, green-grey tunic, diagonal strap, belt, pistol in the right hand */
var SOLDIER_PAL = { H: "#46525b", L: "#93a3ad", F: "#dfb48c", E: "#ff2a1e", M: "#1c0f0c", U: "#4c6248", D: "#3c463a", B: "#1d1f24", K: "#14161a", W: "#cfd3d9", G: "#23262b", S: "#dfb48c", R: "#b01e14", N: "#14100c", T: "#c98a6a" };
var SOLDIER_HIT_PAL = { H: "#7d8b96", L: "#d6e2ea", F: "#ffe0b8", E: "#ffdd55", M: "#3a0d08", U: "#8ab084", D: "#6e7d68", B: "#5a4638", K: "#3a3428", W: "#fff6e8", G: "#5a5e6a", S: "#ffe0b8", R: "#ff2a1e", N: "#3a0d08", T: "#ff9a7a" };
var SOLDIER_BODY = [
    "................",
    ".....HHHHHH.....",
    "....HHLLHHHH....",
    "...LLLLLLLLLL...",
    "....FFFFFFFF....",
    "....FMMFFMMF....",
    "....FEFFFFEF....",
    "....FFTTFFFF....",
    "....FFFMMFFF....",
    ".....FFFFFF.....",
    "...UUUUUUUUUU...",
    "..UUUKKUUUUUU...",
    "..UUUUKKUUUUUU..",
    "..SUUUUKKUUUSGG.",
    "...UKKKWWKKKUUGG",
    "....DDDDDDDD.G..",
];
function makeSoldierTex(legs, pal) { return makeSpriteTex(SOLDIER_BODY.concat(legs), pal || SOLDIER_PAL); }
var TEX_SOLDIER_A = makeSoldierTex(ZOMBIE_LEGS_A);
var TEX_SOLDIER_B = makeSoldierTex(ZOMBIE_LEGS_B);
var TEX_SOLDIER_HIT = makeSoldierTex(ZOMBIE_LEGS_A, SOLDIER_HIT_PAL);
var TEX_SOLDIER_DEAD = makeSpriteTex([
    "................",
    "................",
    "....HHHHHHH.....",
    "...HHHHHHHHH....",
    "..UUUUUUUUUU....",
    ".UUUTUUURUUUU...",
    ".SUUUUUUUUUUGGS.",
    "..DDDDDDDDDD....",
    ".BBB..RR..BBB...",
    "...RRRRRRRR.....",
], SOLDIER_PAL);
/* runner zombie: fast melee hunter in a purple shirt (Tools room) */
var RUNNER_PAL = { H: "#2e2438", F: "#c2cf9f", E: "#ffdd55", U: "#6a2a9e", D: "#2c2434", B: "#1c1410", G: "#3a2c22", S: "#c2cf9f", R: "#5c0808", T: "#c98a6a", M: "#1c0f0c", W: "#e8e6df", N: "#14100c" };
var RUNNER_HIT_PAL = { H: "#5a4a6e", F: "#e8e4c8", E: "#ffffff", U: "#b48ad9", D: "#6e5a7a", B: "#5a4638", G: "#6e5138", S: "#e8e4c8", R: "#ff2a1e", T: "#ff9a7a", M: "#5a1610", W: "#fff6e8", N: "#3a0d08" };
var TEX_RUNNER_A = makeZombieTex(ZOMBIE_LEGS_A, RUNNER_PAL);
var TEX_RUNNER_B = makeZombieTex(ZOMBIE_LEGS_B, RUNNER_PAL);
var TEX_RUNNER_HIT = makeZombieTex(ZOMBIE_LEGS_A, RUNNER_HIT_PAL);

/* the Fuhrer Zombie boss: WW2 dictator villain, undead — side-part hair, toothbrush mustache, black tunic, medal, armband */
var BOSS_BODY = [
    "................",
    "....NNNNNNNN....",
    "...NNNNNNNNNN...",
    "...NNNNNFFFFF...",
    "...NNFFFFFFNN...",
    "....FMMFFMMF....",
    "....FEFFFFEF....",
    "....FFFTTFFF....",
    "....FFMMMMFF....",
    "....FMMMMMMF....",
    "......FFFF......",
    "...NNUUUUUUNN...",
    "..RRRNNUUUUUU...",
    ".CCCUUNNUUUUCCC.",
    ".COCUUUNNUUUCOC.",
    ".CCCUUUUNNUUCCC.",
    "..S.NNNNWWNN.S..",
];
var BOSS_LEGS_A = [
    "....UUU..UUU....",
    "....UUU..UUU....",
    "...UUU....UUU...",
    "...UUU.....UUU..",
    "..BBB.......BBB.",
    ".BBBB.......BBBB",
];
var BOSS_LEGS_B = [
    "....UUU..UUU....",
    "...UUU...UUU....",
    "....UUU.UUU.....",
    "....UUU..UUU....",
    "...BBBB..BBB....",
    "..BBBB.....BBBB.",
];
var BOSS_PAL = { N: "#14100c", F: "#ecc39b", E: "#ff2a1e", M: "#14100c", D: "#33362e", B: "#241d16", K: "#1d1f24", W: "#e8e6df", G: "#3a2c22", S: "#ecc39b", T: "#d9a878", R: "#b01e14", U: "#7a5230", C: "#35b6c9", O: "#10151a" };
var BOSS_HIT_PAL = { N: "#3a3428", F: "#e8e4c8", E: "#ffdd55", M: "#3a0d08", D: "#6e6a58", B: "#5a4638", K: "#5a5e6a", W: "#fff6e8", G: "#6e5138", S: "#e8e4c8", T: "#ff9a7a", R: "#ff2a1e", U: "#c79a63", C: "#8ef2ff", O: "#3a0d08" };
function makeBossTex(legs, pal) { return makeSpriteTex(BOSS_BODY.concat(legs), pal || BOSS_PAL); }
var TEX_BOSS_A = makeBossTex(BOSS_LEGS_A);
var TEX_BOSS_B = makeBossTex(BOSS_LEGS_B);
var TEX_BOSS_HIT = makeBossTex(BOSS_LEGS_A, BOSS_HIT_PAL);
var TEX_BOSS_DEAD = makeSpriteTex([
    "................",
    "................",
    "....NNNNNNNN....",
    "...NNNNNFFFFF...",
    "..UUUUUUUUUU....",
    ".UUUTUUURUUUU...",
    ".SUUUUUUUUUUGGS.",
    "..UUUUUUUUUU....",
    ".BBB..RR..BBB...",
    "...RRRRRRRR.....",
], BOSS_PAL);
var IVAN_PAL = { H: "#a8a8ae", h: "#8f8f96", F: "#caa27e", E: "#7a1a12", M: "#4a2018", K: "#14141c", D: "#23232e", R: "#c98a7a", r: "#e0b49c", B: "#a32733", G: "#cfd3d9" };
var IVAN_HIT_PAL = { H: "#d8d8e0", h: "#c0c0c8", F: "#ffe8c8", E: "#ffdd55", M: "#7a1a08", K: "#3a3a4a", D: "#4a4a66", R: "#ffb09a", r: "#ffe0c8", B: "#ff2a1e", G: "#ffffff" };
/* Ivan as in Repin's painting: gaunt grey hair, long grey beard, black robe, clutching his son in a pale satin robe (blood spot) */
var IVAN_BODY = [
    "................",
    ".....HHHHHH.....",
    "....HHHHHHHH....",
    "....HHFFFFHH....",
    "....HFEFFEFH....",
    "....FFFFFFFF....",
    "....FFMMMMFF....",
    "...FFFhhhhFFF...",
    "...FFhhhhhhFF...",
    "....FhhhhhhF....",
    "....hhhhhhhh....",
    "..KKKhhhhhhKKK..",
    "..KKKKKKKKKKKK..",
    ".RRRRRRRRRRRRRR.",
    ".FFBRRRRRRRRRRR.",
    "RRRRRRRRRRRRRRRR",
];
for (var ib = 0; ib < IVAN_BODY.length; ib++) { if (IVAN_BODY[ib].length !== 16) throw new Error("IVAN_BODY row " + ib + " width " + IVAN_BODY[ib].length); }
function makeIvanTex(legs, pal) { return makeSpriteTex(IVAN_BODY.concat(legs), pal || IVAN_PAL); }
var TEX_IVAN_A = makeIvanTex(ZOMBIE_LEGS_A);
var TEX_IVAN_B = makeIvanTex(ZOMBIE_LEGS_B);
var TEX_IVAN_HIT = makeIvanTex(ZOMBIE_LEGS_A, IVAN_HIT_PAL);
var TEX_IVAN_DEAD = makeSpriteTex([
    "................",
    "................",
    "....HHHHHH......",
    "...HHHHHHHH.....",
    "..KKKKKKKKKK....",
    ".KKKFFKKKHKKK...",
    ".hhKKKKKKKKKKGG.",
    "..DDDDDDDDDD....",
    ".RRR..BB..RRR...",
    "...BBBBBBBB.....",
], IVAN_PAL);
var TEX_IVAN_FIRE = (function () {
  var c = document.createElement("canvas");
  c.width = 64; c.height = 88;
  var g = c.getContext("2d");
  g.drawImage(TEX_IVAN_A, 0, 0);
  function F2(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  F2(48, 36, 4, 12, "#ff8a1c"); F2(48, 32, 4, 4, "#ffe135");
  F2(48, 56, 4, 8, "#ff8a1c");
  F2(34, 50, 12, 4, "#ffe135"); F2(54, 50, 6, 4, "#ffe135");
  F2(38, 42, 4, 4, "#ff8a1c"); F2(56, 42, 4, 4, "#ff8a1c");
  F2(38, 60, 4, 4, "#ff8a1c"); F2(56, 60, 4, 4, "#ff8a1c");
  F2(44, 46, 12, 12, "#fff3b0"); F2(48, 50, 4, 4, "#ffffff");
  return c;
})();
var TEX_BOSS_FIRE = (function () {
  var c = document.createElement("canvas");
  c.width = 64; c.height = 88;
  var g = c.getContext("2d");
  g.drawImage(TEX_BOSS_A, 0, 0);
  function F2(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  F2(48, 36, 4, 12, "#ff8a1c"); F2(48, 32, 4, 4, "#ffe135");
  F2(48, 56, 4, 8, "#ff8a1c");
  F2(34, 50, 12, 4, "#ffe135"); F2(54, 50, 6, 4, "#ffe135");
  F2(38, 42, 4, 4, "#ff8a1c"); F2(56, 42, 4, 4, "#ff8a1c");
  F2(38, 60, 4, 4, "#ff8a1c"); F2(56, 60, 4, 4, "#ff8a1c");
  F2(8, 36, 4, 12, "#ff8a1c"); F2(8, 32, 4, 4, "#ffe135");
  F2(8, 56, 4, 8, "#ff8a1c");
  F2(44, 46, 12, 12, "#fff3b0"); F2(48, 50, 4, 4, "#ffffff");
  return c;
})();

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
var GUN_PAL = { K: "#23262b", L: "#6a7280", M: "#3d434b", S: "#d8a878", G: "#9B0000" };
var gunTex = makeSpriteTex(GUN_ROWS, GUN_PAL);
var gunRecoil = 0, gunFlashUntil = 0, bobPhase = 0;
var pxParts = [], flashSpawnedFor = 0; /* pixel-art gun particles: sparks, brass shell, smoke */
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
function pixelFlash(g2, cx, cy, u) {
  /* pixel-art muzzle burst: blocky spikes + diagonal sparks, drawn square by square */
  function F(x, y, w, h, c) { g2.fillStyle = c; g2.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  var O = "#ff8a1c", Y = "#ffe135", R = "#ff5722";
  F(cx - u * 0.5, cy - u * 4.5, u, 3.5 * u, O);          /* top spike */
  F(cx - u * 0.5, cy - u * 5.5, u, u, Y);
  F(cx - u * 0.5, cy + u * 1.5, u, 2 * u, O);             /* bottom spike */
  F(cx - u * 0.5, cy + u * 3.5, u, u, Y);
  F(cx - u * 4.5, cy - u * 0.5, 3.5 * u, u, Y);           /* left spike */
  F(cx + u * 1.5, cy - u * 0.5, 3 * u, u, O);             /* right spike */
  F(cx + u * 4.5, cy - u * 0.5, u, u, Y);
  F(cx - u * 3.5, cy - u * 3.5, u, u, R);                 /* diagonal pixel sparks */
  F(cx + u * 2.5, cy - u * 3.5, u, u, O);
  F(cx - u * 3.5, cy + u * 2.5, u, u, O);
  F(cx + u * 2.5, cy + u * 2.5, u, u, R);
  F(cx - u * 1.5, cy - u * 1.5, 3 * u, 3 * u, O);         /* orange body */
  F(cx - u, cy - u, 2 * u, 2 * u, "#fff3b0");             /* hot core */
  F(cx - u * 0.5, cy - u * 0.5, u, u, "#ffffff");
  for (var i2 = 0; i2 < 6; i2++) {                        /* stray spark pixels */
    var a2 = Math.random() * Math.PI * 2, d2 = u * (2.5 + Math.random() * 3.5);
    F(cx + Math.cos(a2) * d2 - u * 0.35, cy + Math.sin(a2) * d2 - u * 0.35, u * 0.7, u * 0.7, Math.random() < 0.5 ? Y : "#ffffff");
  }
}
function spawnPxParts(fx, fy, u, now) {
  var cols = ["#ff8a1c", "#ffe135", "#ffffff", "#ff5722"];
  for (var i = 0; i < 14; i++) {
    var a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    pxParts.push({ x: fx, y: fy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, born: now, life: 130 + Math.random() * 90, sz: Math.max(2, u * (0.3 + Math.random() * 0.5)), col: cols[(Math.random() * cols.length) | 0], shell: false, smoke: false });
  }
  pxParts.push({ x: fx - u * 3, y: fy + u * 2, vx: 90 + Math.random() * 40, vy: -170, born: now, life: 430, sz: Math.max(2, u * 0.55), col: "#e8c33a", shell: true, smoke: false }); /* ejected brass shell */
  for (var j2 = 0; j2 < 4; j2++) pxParts.push({ x: fx + (Math.random() - 0.5) * u * 2, y: fy - u, vx: (Math.random() - 0.5) * 18, vy: -26 - Math.random() * 16, born: now + j2 * 35, life: 520, sz: Math.max(3, u * (0.7 + Math.random() * 0.7)), col: "#9a9da2", shell: false, smoke: true }); /* smoke puff pixels */
}
function drawPxParts(g2, now) {
  for (var i = pxParts.length - 1; i >= 0; i--) {
    var p = pxParts[i], age = now - p.born;
    if (age < 0) continue;
    if (age > p.life) { pxParts.splice(i, 1); continue; }
    var t = age / 1000;
    var px2 = p.x + p.vx * t;
    var py2 = p.y + p.vy * t + (p.shell ? 260 * t * t : 0);
    g2.globalAlpha = p.smoke ? 0.5 * (1 - age / p.life) : 1 - age / p.life;
    g2.fillStyle = p.col;
    g2.fillRect(Math.round(px2), Math.round(py2), Math.round(p.sz), Math.round(p.shell ? p.sz * 0.6 : p.sz));
  }
  g2.globalAlpha = 1;
}
var TEX_SOLDIER_FIRE = (function () {
  var c = document.createElement("canvas");
  c.width = 64; c.height = 88;
  var g = c.getContext("2d");
  g.drawImage(TEX_SOLDIER_A, 0, 0);
  function F2(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  F2(52, 54, 4, 10, "#ff8a1c"); F2(52, 50, 4, 4, "#ffe135");
  F2(56, 52, 4, 12, "#ff8a1c"); F2(56, 48, 4, 4, "#ffe135");
  F2(48, 58, 12, 4, "#ffe135"); F2(50, 62, 10, 4, "#ff5722");
  F2(52, 56, 4, 4, "#fff3b0"); F2(56, 56, 4, 4, "#ffffff");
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
  if (now < reloadUntil) { var rp = 1 - (reloadUntil - now) / 450; gy += Math.round(Math.sin(rp * Math.PI) * gh * 0.22); } /* gun dips while reloading */
  ctx.drawImage(gunTex, gx, gy, gw, gh);
  if (now < gunFlashUntil) {
    var fx = gx + gw / 2, fy = gy + gh * 0.1;
    var fu = Math.max(3, gw * 0.032) * (0.85 + Math.random() * 0.3);
    pixelFlash(ctx, fx, fy, fu);
    if (flashSpawnedFor !== gunFlashUntil) { flashSpawnedFor = gunFlashUntil; spawnPxParts(fx, fy, fu, now); }
  }
  drawPxParts(ctx, now);
}

/* ============ per-department props (physics lab gear, computers, chip, gamepad...) ============ */
var TEX_PROP_ATOM = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = "#57e6ff"; g.lineWidth = 3;
  for (var o = 0; o < 3; o++) { g.beginPath(); g.ellipse(32, 32, 26, 10, o * Math.PI / 3, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = "#ffe135"; g.fillRect(28, 28, 8, 8);
  g.fillStyle = "#ff5252"; g.fillRect(30, 26, 4, 4); g.fillRect(26, 32, 4, 4); g.fillRect(34, 34, 4, 4);
  g.fillStyle = "#ffffff"; g.fillRect(55, 29, 4, 4); g.fillRect(16, 18, 4, 4); g.fillRect(20, 48, 4, 4);
});
var TEX_PROP_BOARD = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#4a3220"; g.fillRect(4, 8, 56, 38);
  g.fillStyle = "#14532d"; g.fillRect(7, 11, 50, 32);
  g.fillStyle = "#e8f5e9"; g.font = "bold 10px monospace"; g.textAlign = "left";
  g.fillText("E=mc2", 11, 22); g.fillText("F=ma", 11, 33); g.fillText("v=fL", 36, 22);
  g.fillStyle = "#ffd54f"; g.fillRect(36, 34, 14, 3); g.fillRect(40, 30, 3, 6);
  g.fillStyle = "#4a3220"; g.fillRect(10, 46, 5, 12); g.fillRect(49, 46, 5, 12);
});
var TEX_PROP_PC = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#9a9da2"; g.fillRect(8, 6, 48, 34);
  g.fillStyle = "#5c6066"; g.fillRect(8, 6, 48, 4);
  g.fillStyle = "#0d2818"; g.fillRect(12, 12, 40, 24);
  g.fillStyle = "#57ff8a";
  g.fillRect(15, 15, 24, 3); g.fillRect(15, 20, 32, 3); g.fillRect(15, 25, 18, 3); g.fillRect(15, 30, 27, 3);
  g.fillStyle = "#ffe135"; g.fillRect(46, 30, 4, 3);
  g.fillStyle = "#9a9da2"; g.fillRect(26, 40, 12, 5);
  g.fillStyle = "#6a6e73"; g.fillRect(10, 47, 44, 9);
  g.fillStyle = "#c8ccd0";
  for (var kk = 0; kk < 6; kk++) g.fillRect(14 + kk * 7, 50, 4, 3);
});
var TEX_PROP_CHIP = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#c8ccd0";
  for (var pp2 = 0; pp2 < 4; pp2++) { g.fillRect(16 + pp2 * 10, 6, 4, 10); g.fillRect(16 + pp2 * 10, 48, 4, 10); g.fillRect(6, 16 + pp2 * 10, 10, 4); g.fillRect(48, 16 + pp2 * 10, 10, 4); }
  g.fillStyle = "#1c1c22"; g.fillRect(16, 16, 32, 32);
  g.fillStyle = "#2e7d46"; g.fillRect(23, 23, 18, 18);
  g.fillStyle = "#d8ffd8"; g.font = "bold 9px monospace"; g.textAlign = "center"; g.fillText("8086", 32, 36);
});
var TEX_PROP_PAD = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#7a3ea8"; g.fillRect(8, 22, 48, 20);
  g.beginPath(); g.arc(12, 42, 8, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(52, 42, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e8e8ff"; g.fillRect(15, 29, 12, 4); g.fillRect(19, 25, 4, 12);
  var btns = ["#ff5252", "#ffe135", "#57ff8a", "#57e6ff"];
  for (var bb2 = 0; bb2 < 4; bb2++) { g.fillStyle = btns[bb2]; g.beginPath(); g.arc(40 + (bb2 % 2) * 10, 28 + ((bb2 / 2) | 0) * 10, 3.5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#4a2566"; g.fillRect(29, 36, 6, 3);
});
var TEX_PROP_ROCKET = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#e8e8e8"; g.fillRect(26, 14, 12, 34);
  g.fillStyle = "#9B0000"; g.beginPath(); g.moveTo(26, 15); g.lineTo(38, 15); g.lineTo(32, 4); g.closePath(); g.fill();
  g.fillRect(18, 40, 8, 12); g.fillRect(38, 40, 8, 12);
  g.fillStyle = "#57e6ff"; g.beginPath(); g.arc(32, 26, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff8a1c"; g.fillRect(29, 48, 6, 8);
  g.fillStyle = "#ffe135"; g.fillRect(30, 48, 4, 5);
});
var TEX_PROP_FLAG = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#6e4520"; g.fillRect(12, 6, 4, 50);
  g.fillStyle = "#c9a227"; g.beginPath(); g.arc(14, 7, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#9B0000"; g.fillRect(16, 10, 36, 20);
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(34, 20, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#9B0000"; g.beginPath(); g.arc(34, 20, 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3a2410"; g.fillRect(6, 56, 16, 4);
});
var TEX_PROP_TOOLS = makeTex(function (g) {
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = "#c8ccd0"; g.lineWidth = 4; g.strokeRect(20, 10, 24, 12);
  g.fillStyle = "#b01010"; g.fillRect(10, 24, 44, 24);
  g.fillStyle = "#7a0d0d"; g.fillRect(10, 32, 44, 4);
  g.fillStyle = "#ffe135"; g.fillRect(28, 36, 8, 6);
  g.fillStyle = "#e8e8e8"; g.fillRect(16, 40, 10, 3); g.fillRect(40, 40, 8, 3);
});
var TEX_PROP_ROBLOX = makeSpriteTex([
    "....KKKKKKKK....",
    "...KKKKKKKKKK...",
    "..KKKKKKKKKKKK..",
    "..KKKK..KKKKKK..",
    ".KKKK....KKKKK..",
    ".KKK......KKKK..",
    "KKKK......KKKK..",
    "KKKK......KKKK..",
    ".KKK......KKKK..",
    ".KKKK....KKKK...",
    "..KKKKKKKKKKK...",
    "...KKKKKKKKK....",
    "....KKKKKKKK...."
], { K: "#c9c9d4" }); /* the normal Roblox logo (tilted square with hole) as pixel art, no white background */
var TEX_PROP_SAP1 = makeSpriteTex([
    ".WWWWWWWWWWWWWWWWWWWWWWWWWW.",
    "WWKKKKKKKWWYWBWWKGGKKKKKKKKW",
    "WWKkkkkkKWWYWBWWRKRKRKRKKKKW",
    "WWKKKKKKKWWYWBWWKKKKKKKKKKKW",
    "WKWKWKWKWWYWBWKKffffffKFFFFW",
    "WWKKKKKKKWWYWBWWKKKKKKKKKKKW",
    "WWRRRRRRKWWYWBWWKFFKRRKKKKKW",
    "WKWKWKWKWWYWBWKKffffffKFFFFW",
    "WWKKKKKKKWWYWBWWKKKKKKKKKKKW",
    "WWKGGKKKKWWYWBWWKBBBBBBBBBKW",
    "WKKKKKKKKYYYBWWKBBBBBBBBBKWW",
    "WKWKWKWKWWYBWWWWWWWWWWDDWWWW",
    "WWKKKKKKKWWYBWWWWDDDDDDDDDDW",
    "WWKRRKKKKWWYBWWDRRRRRRRRRDDW",
    "WKKKKKKKWPPYBWWDR.R..RR.RDDW",
    "WWKKKKKKKWWYBWWDR.RRRRR.RDDW",
    "WWKkkkkkKWWYBWWDR.RR..R.RDDW",
    "WWKKKKKKKWWYBWWDRRRRRRRRRDDW",
    "WWKKKKKKKWWYBWWDDDDDDDDDDDDW",
    "WWWWYYWWWWWWKBBKBBKBBKBBKWWW"
], { W: "#e8e4da", K: "#14181d", k: "#9aa0a6", f: "#cfd3d9", R: "#ff3b30", G: "#57ff8a", Y: "#f5cd30", B: "#2f6df6", P: "#b388ff", D: "#160709" }); /* Ben Eater SAP-1 breadboard computer as pixel art: registers, flags, bus wires, red 020 output display */
var TEX_PROP_NOUR = makeSpriteTex([
    "GSSSSSSSSSSSSSGGGGSSSSSSGGSSSSSSVVVVVVVVVVVVSSSSSVSSVVVVVVVVVVVVSVVVSVVVVVVVSVVVVVVVVVVSSSSSSSSGGDDDBDDDDDDDDDDDDDDDDDDBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSWLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "GSSSSSGGSSSSGGGGGGSSGGGSSSSSSSSSSVVVVVVVVVVVVSVVVVVVVVVVVVVVVVVVVVVVVVVVVVSSVVVVVVVVVVVVSSSSSSSSGDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBVVVVVSLSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLLLSLLLLLLLLLLLLLLLLLLLSLLW",
    "GSSSSSGGSSSSGGGGGGSSGGGSSSSSSSSSSVVVVVVVVVVVVSVVVVVVVVVVVVVVVVVVVVVVVVVVVVSSVVVVVVVVVVVVSSSSSSSSGDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBVVVVVSLSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLLLSLLLLLLLLLLLLLLLLLLLSLLW",
    "GGGGGSSSSSSSGGGSSGSGVVVVSSSSSSSSSVVVVVVVVVVVVVVVVGVVVVVVVVVVVVVVVVVVVVVVVVVVVVVGGVVGGGGVVVSSSSSSSGGDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBVVVVVVBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "GGGGGSSSSSSSSGSSSSSSVVVVSSSSSSSSSSSSSVVVVVVVVVVSSGGVVVVVVVVVVVVVVVVVVVVVVVVVVVGGGGGGGGGDDDGGGSSSSGGVVBBBBDDDDDDDDDDDDDDDDDDVBBBBBBBVVVVVVVVVVVVVVVVVVVVVBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVBBSWSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "SGGGGSSSSSSSGSSSSSSSSSVVSSSSSSSSSSSSVVVVVVVVVVSSSGGVVVVVVVVVVVVVVVVGGGSSSGGGGSGGGGDDDDDDDDDGGGGSSSSVVVVVBDBBDDDDDDDDDDDDDDDDDDDDDBBBBVVVVVVVVVVVVVVVVVVVBBBBVVVVVVVVVVVVBBBBBBVBBBBBBBBBBBVBBBBSLSSLLLLLLLLLLLLLLSSSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "SSSGGSSSSSGGGGGGGSSSSSVVSSSSGVVSSSSSVVVVVBVVSDGLLGGSSSSVVVVVVDDGGGGGGSSSSDGGSSGGGDDDDDDDDDDDGGGSSGGVVVSSVBBBBDDDDDDGGGDDDDDDDDDDDDDDDBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBVVVBBSLSSSSLSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "SSSGGSSSSSGGGGGGGSSSSSVVSSSSGVVSSSSSVVVVVBVVSDGLLGGSSSSVVVVVVDDGGGGGGSSSSDGGSSGGGDDDDDDDDDDDGGGSSGGVVVSSVBBBBDDDDDDGGGDDDDDDDDDDDDDDDBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBVVVBBSLSSSSLSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "SGGGGSSSSSGGGGGGGGSSSSVVGGSGGGGGSSSSSSVVVVSSSDGSSGGSSSSVVVVVGDDGGSSGGSGGDDGGSSGDDGDDDDDDDDDDGGGSSGGGDVVVVBDDBBDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSWSSSSLSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLW",
    "VVVGGGGGSSSSSGGGGVVVVVGGGGGGGSSVVVVSSVVVVVSSSDGSSGGSSSVVVVVVGGGSSSSGGSGGGGGGGSDGGSDDDDDDDDDDDGGSSGGGDDVVVVBBDBDDDDDDDDDDDDDDDDDGVDDDDDDDDDBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSSSSSSSSLLLLLLLLLLLLLLSLLW",
    "VVVGGGSSSSSSGSSGGVGVVVSGGGGGGSSSVVVVVVVVVVSSSGGSSSGSSSVVSSSGDSSGGSSDSGGGGGSSWDDGGSGGDDDDDDDDDGGGGGGGGDDDGVVVDDDDDDDDDDDDDDDDDDDGGDDDDDDDDBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBBBVVVBBBBBVVVVSLSSLLLLLSSSSSLSSSLLSSSLLSSLLLLLLLLLSSSSSLLLLSLLLLLSSLLLLLLLLSLLW",
    "VVVGGGSSSSSSGSSGGVGVVVSGGGGGGSSSVVVVVVVVVVSSSGGSSSGSSSVVSSSGDSSGGSSDSGGGGGSSWDDGGSGGDDDDDDDDDGGGGGGGGDDDGVVVDDDDDDDDDDDDDDDDDDDGGDDDDDDDDBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBBBVVVBBBBBVVVVSLSSLLLLLSSSSSLSSSLLSSSLLSSLLLLLLLLLSSSSSLLLLSLLLLLSSLLLLLLLLSLLW",
    "DVVVGGSSSSSSSGGSSSGSGGGGGGGGSSSGVSSVVGGGGGGGSSDSSGGGVVSVSSLGGSSSSSSDSSSSSLSSDDGGGVGGGGGDDDDDDDDGGGGGGGDDGGVVDDDDDDDDDDDDDDDDDDDGGDDDDDDDBBVVVVVVVVVVVVBBBBBVVBBBBVVVVVVVVVVVVVVBBBBBBBBBBBBBBBBSLSSSLLLLSSLLLSLLLLSLLLSLLLSSLSSSLSSSSSLLLSSSLLSSSLLLSSLLLLLLSLLW",
    "GVVGGGGGSSGGGGGSSSSSSSSSSSGSSSSGVGGGSSGGSGDDSSDGGLGGVVGGVVWDDSSGGSSLSLGGGDDDDGGVVGGGDDDDDDDDDDDGGGGGGGGGGGDDDDDDDDDDDDDDDDDDDGGGGDDDDDDDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBBBBBBBBBBSLSSLLLLLSSLLLSSSSSLLLLLLLLLLLLLSSLLLSSSSSLLLSSLLLLSSLLLLLLLLSLLW",
    "GSSSGGGGGGGGGSGGGSSSVVVVGGSGGGGGGGGSSGGGLDDDGSDGGSDGVVGGGGSDGGGDSGGDDDDDDDGGSGGGGGGDDDDDDDDDDDDGGSSSSSGGGDDDDDDDDDDDDDDDDDDDDDDGDDDDDDBBVVVVVVVVVVVVVVVVVVVSSSSVVVVVVVVVVVVVVVVVVVVVVVVVBBBVVBBSLSSLLLLLLSSSSSSSSLLLLLWWLLLLSSSLSSSLLLLLLLLLWLSSSLLSLLLLLLLLSLLW",
    "SSSSSSGGGGGGSSSGGSSSSSGGGGSGGSSSGGGSSGGGGDDDDWDVVSDVSSGGLLGDGDDSLDDDVSSSSSSSVGGDDDDGDDDGSSDDDDDGGGGSSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVVVVVVVVVSVVVVVVVBBBBBBVVVVBVVVVVVVVVVBBBVVBBSLSSLLLLLLLLLLLWWWSSSSSSSSSLWLSSLLLLLSSSSSSSSSWWSSLLLSSLLLLLLSLLW",
    "SSSSSSGGGGGGSSSGGSSSSSGGGGSGGSSSGGGSSGGGGDDDDWDVVSDVSSGGLLGDGDDSLDDDVSSSSSSSVGGDDDDGDDDGSSDDDDDGGGGSSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVVVVVVVVVSVVVVVVVBBBBBBVVVVBVVVVVVVVVVBBBVVBBSLSSLLLLLLLLLLLWWWSSSSSSSSSLWLSSLLLLLSSSSSSSSSWWSSLLLSSLLLLLLSLLW",
    "GGGSSSGGGGGGGGSSSGGSSSGSSSSGGGGGGGGGDGSSGGSSLGDSSVVSVVGLSSDSSLLLDDDSSSVVVVVVGGDGGGGGDDDGLLDDGSSGGGGSSSSSSGDDDDDDDDDDDDDDDDDDDGGGDDDDDBBBVVVVVVVVVVVVVVVVVVVVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBVBBBSLSSSSSLLLLLLLLSGGGBBBBBBVVVSWLLSLLLSVVBBBBBBVSSWWLSSLLLLLLLLSLLW",
    "DDDGSSGGGGSSGSSSSGSSSSGSSSSGSGGVVGGGGSGGGGGGDDSVVVSSSSWGDDGSGGGDDGGGGGSSVGGGGGSGGDDDDDDGSSDDSGGDDGGGGSSSSGDDDDDDDDDDDDDDDDDDDGGGDDDDDBBBVVVVVVVVVVVVVVVVVVVVBBBBBBBBVVVVVVBBBBBBBVVVBBBVVVVVVBBSLSSSSSSSSLLLLSVBBBVVVVVVBBBVSWWWSVVBBBVVVVVVBBVSSWLSLLLLLLLLSLLW",
    "GGGGGSGGGGGGSSDSSGSSGGSSGGGSSGGGGGGSWDDDDDDDDVVVVVSSVVDDGGVGDDDDGGGGGGGGGGDDGLDDDDDDDDGGGGGDDDDDSGGGSSSSGDDDDDDDDDDDDDDDDDDDDGGGDDDDDBBBVVVVVVVVVVVVVVVVVVVVVVVBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSLLLLLSSLLSBBVVVVVVVVVBBVVDSSLVBBVVVVVVVVVVVBVVSWLSSLLLLLLSLLW",
    "GGGGGGSSVGSSSDGSSSGSSSDDGGSGSLLLSSSGDDVVVVVVVVVVVVVDDDDGVVDVVGGVSGGGGVVVVVDDSGDBBBBBDDSDSSGDDDDGGGGGGGGGGDDDDDDDDDDDDDDDDDDDDGGDDDDDDBBBVVVVBVVVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSLSSLLSLLLVBVVVVBVVVBVVVVVBBBBVVVBVVBBVVVVVVVVVVSLLLSLLLLLSLLW",
    "GGGGGGSSVGSSSDGSSSGSSSDDGGSGSLLLSSSGDDVVVVVVVVVVVVVDDDDGVVDVVGGVSGGGGVVVVVDDSGDBBBBBDDSDSSGDDDDGGGGGGGGGGDDDDDDDDDDDDDDDDDDDDGGDDDDDDBBBVVVVBVVVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSLSSLLSLLLVBVVVVBVVVBVVVVVBBBBVVVBVVBBVVVVVVVVVVSLLLSLLLLLSLLW",
    "GGGDDGSSSGLLDDLGGDDLSSDGGGSDDDDDGDDDDVVVVBVVVVVVVVVVVVVGVVVBGSSGGSSGGGGGVBDDGSDBBBBDVVGDLLDDGSSGDGGSGDGGSDDDDDDDDDDDDDDDDDDDGGGDDDDDDBBBVVVVVVVVVVVVVVVVVVVBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVSLLLLSSLLSLSSVBVVVVVVVVVVVVVVVBBBVVVVVVVVVVVVVVVVVVDGWWLLLLLLSLLW",
    "DDDDDGGGSSGGGGDGGDDSGGDSGGGGDDDDDGGSVBVVVVVVVVVVVVVVVVGSSSSGGSSGGSSGGGGGVDDDDSGBBBBBSSGGGGGDGGGGDGGGGDGGSDDDDDDDDDDDDDDDDDDDGGGDDDDDDBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSSLLLSLSSVBVVVVVDDDDDDDDVVVVBVVVVBDDDDBBBVVVBBVDDWWLLLLLLSLLW",
    "DDDDGGGGGSGGSGGGGGSSDDGGSSSSSVVVVVVVVVVVVVVVVVVVVVVVSSSDDDDGGGGGGGGGGGGGDDDDDGVBBBDVSSDDSSGDGSSGGGGSGDDDSGDDDDDDDDDDDDDDDDDDGGGDDDDDDBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLLLSSLLLSLSSVBVVVDDDDDDDDDDDBVVVVVVDDDDDDDDDDDVVVVDDLLLLLLLLSLLW",
    "DDDDGGGGGSGGSGGGGGSSDDGGSSSSSVVVVVVVVVVVVVVVVVVVVVVVSSSDDDDGGGGGGGGGGGGGDDDDDGVBBBDVSSDDSSGDGSSGGGGSGDDDSGDDDDDDDDDDDDDDDDDDGGGDDDDDDBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLLLSSLLLSLSSVBVVVDDDDDDDDDDDBVVVVVVDDDDDDDDDDDVVVVDDLLLLLLLLSLLW",
    "DDDDDDGGGGSSGSSLLSSDGGSSSSSSDDDVVVVVVBBBVVVVVVVVVVVSSSDGBBVVGSSGGVVVVVGGDDBBBBVBBBVSDDDDSSGDGGGGGSSGLDDDSDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSSSSSSLSSVVVBBDDGLLWLWWWSVBBVVDDDDGLLLSLLSVBBBVBDLLLLLLLLSLLW",
    "DDDDDDGGGGSSGGGGGDDGSSSSDDDVDVVVVVVVVVVVVVVVVVVVVVBSGGDVVVVVGSSSDVVVVVDDDDBBBBBVVBVSDDGGSSGDSGGSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBVBBBVVVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSLSSSSSLSSBBVBBDSWLLSLLLLWSVVVVDDDWWLLLLLLWSBVVVDDLLLLLLLLSLLW",
    "DDDDDDDDGDGGGDDDDDGSGGSGDDSGVVVBBBBVVVVVVVVVVVVVVVDLGGDGDDVSGGGSDBBVVVDDDBBBBBBBBVSDDDDGGGSSGGGSDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVLLLLSSSSSSLSSBBVDDDWLSSLSSSSWVBBBVDDGWSSSLLSSSLVVVVDDSSLLSSLLSLLW",
    "DDDDDDDDDDDDGGGSSGGGVVVVSSSVVBBBBBBVVVVVVVVVVVVVVVGSGGGSSSSGDGGLDDDVVBDDVVBBVBBBBSVDVVGGGGGDDLLSGSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSSSLLSLSSBBVDDDWWWWLLLLWWVBBVVDDGWLWWLLLLWSVVVVDDLLLLSSLLSLLW",
    "DDDDDDDDDDDDGGGSSGGGVVVVSSSVVBBBBBBVVVVVVVVVVVVVVVGSGGGSSSSGDGGLDDDVVBDDVVBBVBBBBSVDVVGGGGGDDLLSGSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSLSSSSSLLSLSSBBVDDDWWWWLLLLWWVBBVVDDGWLWWLLLLWSVVVVDDLLLLSSLLSLLW",
    "BDDDDDDDDDDDDDVSSVGVVVVVSSVVVVVVBBBBVVVVVVVVVVVVVVVSSSGDDDDDDGGSDDDGDDDDVGDDDDGSSGDGGGGGGGGGSSSSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVVBVVVVBBBVVVVVVVVVLLSSSLLSSSLSSBBVBBDVSGGVVVVSVVVVVVDDGSSSSSSSSSSVVVVDDLLLLLLLLSLLW",
    "BDDDDDDDDDDDDDDDDVVSGGGSDDVVBVVVVBBBBVVVVVVVBVBVVVBGGGDDDDVGGDDLGDDDDDDDGSGGGSSGGDDGGGGGGGGGGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBBBBVVVVVVVVVVVBBBBBBBBBBBBBBBBBBBBBBBBBBBVVBVVLLSSSSSLLSLSSVVVVVVBBBBBBBBBBBBBVVVVVVBBBBBBBBBBVVVDDLLLLLLLLSLLW",
    "BDDDDDDDDDDDGVVDDDVDGGSDDDVBBBBBVBBVBBVVVVGGVVBVVBBVLLDDVVDDSGGGGDDGDDDDDGSSSGDDDGGDGGGGGGGGGGGDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDBBVVVVVVVBBBBBVVVVVVVBBBBBBBBBVVBBBBBBBBBBBBBBBBBVBBBBBBBSLSSLSSLLSSSSBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDDSSLLLLLLSLLW",
    "BDDDDDDDDDDDGVVDDDVDGGSDDDVBBBBBVBBVBBVVVVGGVVBVVBBVLLDDVVDDSGGGGDDGDDDDDGSSSGDDDGGDGGGGGGGGGGGDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDBBVVVVVVVBBBBBVVVVVVVBBBBBBBBBVVBBBBBBBBBBBBBBBBBVBBBBBBBSLSSLSSLLSSSSBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDDSSLLLLLLSLLW",
    "VBBDDDDDGGGGDDVSSDDDDDSDDDVVBDDBBBBVVVBBGVSSSDDVVVBDLLGDDDDDSGGVSGGDDBBBDDDDDDDVVGDDGGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBVVVGDDDDDDBBVVVVVVVVVVVVBBBBBBBBBBBVVVVVVVVVBBBBBBBBBBBBBBBBVVVVVVVSLSSSSSLLSLSSBVVBBVBVVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVDDLLLLLLLLSLLW",
    "VDDBDDSSGDDDDDDSSSDDDDGGDDDDVBBDVSSBGSGGDVSSDDBBBBBDGGSGDDGSVDDVVDDDBBBBDDDDDBVVVVVGDDGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVGGGGDDDDDBBVVVVVVVVVVBBBBBBBBBBBVBBBVVVVVVVVVVVBBBBBBBBBBBBVVVVVSLSSSSSSSSLSSDVVVVVVVVVBVVVVVVVVVVVVBBVVVVVVVVVBVVVDDLLLLLLLLSLLW",
    "BBBDDSGGDDDDDDDGGSGDDDGGDDDDVVVDGLLDDSGGDGSSDBVVVBBBDDSSSSGDDDDBDDDVBBDDBDDDBBBBBVVGDDGGGGSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVVVGDDDDDDBBVVVVVVVVVVVVVVVBBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVSSSSSLSSSSSSSDVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSDDWWLSLLLLSLLW",
    "DDDDGSDDDDDDDDDGGDGGDDGGDDDSDGGGDSSDDSGGDGSSDDBBBBVBDDDDDDDDDVVBDDDBDBDDDDDDDBBVVVVSSSSGGGGGDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDVVVVVVVVVGDDDDDDDDBVVVVVVVVVVVVVBVVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVLLSSSSSSSLLLLSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSLSLLLLSLLW",
    "DDDDGSDDDDDDDDDGGDGGDDGGDDDSDGGGDSSDDSGGDGSSDDBBBBVBDDDDDDDDDVVBDDDBDBDDDDDDDBBVVVVSSSSGGGGGDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDVVVVVVVVVGDDDDDDDDBVVVVVVVVVVVVVBVVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVLLSSSSSSSLLLLSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSLSLLLLSLLW",
    "GDDDDSDDDDDDDDDSSDDSDDDSDDGGDGGSDSSGDGSSDDSSDDBBBVBBBBDDDDDBBBBBDDDDBDDDDDDDBBBBBDDDDDDGSSGDDDDDDDDDGGGGDDDDDDDDDDDDDDDDDDDBVVVVVGGGGGDDDDDDDBBVVVVVVVVVVVBVVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVBVVVVSLSSSLSSSSSLLWSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSLSLLLLSLLW",
    "GGGDDSVVDDDDDDDSSDDGSSDGDDSGDDDSDGGGDGSSVBVVDDVBBVBBBBBBBBBBBBBBBDDBDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDDDGGGGGDDDDDDDDDDDDDDDDDDDBVVVVVVVVBVVBDDDDDDDDBVVVVVVVVVVVVVVVVVVVVVVBVVVVVVVVVVVVVVVVVVVVVVLLSSLSSSSSSSSSWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWSSLLLLLLSLLW",
    "DDDDDDVVDDDDDDDSSDDDGGGGDDGGDGGLDGGSDVVVDBVVBBBBBBBBBBBBBBBBBBBDBBBDDDDDDDDDDDDDDDDDDDDDDDDDGGGDDDDDGGGGGGGGDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVBBBDDDDDDDBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVLSSSSLLSSSSLLLSSSSLLSSSSLLLLLLLLLSLLLLLLLLLLLLLLLLLSSLLLLLLLLSLLW",
    "DDDDDDVVDDDDDDDSSDDDGGGGDDGGDGGLDGGSDVVVDBVVBBBBBBBBBBBBBBBBBBBDBBBDDDDDDDDDDDDDDDDDDDDDDDDDGGGDDDDDGGGGGGGGDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVBBBDDDDDDDBBBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVLSSSSLLSSSSLLLSSSSLLSSSSLLLLLLLLLSLLLLLLLLLLLLLLLLLSSLLLLLLLLSLLW",
    "DDDDGDDDDDDDDDDSSDDDDDSSDDGLDGGGDGGGDBDDDBVVVBBBBBBBBBBBBBDDBDDDDBBDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDDDDGGGSGGDDDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVVBBDDDDDDDDDBBBBBVVVVVVVVVVVVVVVVBBBBVVVVVVVVVVVVVVLSSSSLLSSSSSSLSSSSSSSLLLLLLLLLLLLLSSSSLLLSLLLSLSSSLLLLLLLLLLLSLLW",
    "DDDDGDDDDDDDDDDSSDDDDDDLDDDGDDDDDDDDDBBBVBBBVBBVVBBBBBBBBBBDDDDBDBBBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGDDGGVDDDDDDDDDDDDDBBVVVVVVVVVVVVVVDDDDDDDDDBVVVVVVBBBVVVVBBBBBBBBBVVVVVVVVVVVVVVSSSSSLSSSSSSSSSLWWLLWWWLLLLLLLLLLLLLWWWWWWWWWWLWWWLLSLLLLLLLLSLLW",
    "DDDGDDDDDDDDDDDSSDDDDDDGDDDDDDDDDDDBBBBBBBBBBBBBBVBBBBBBBBBBDDDBBBBBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSGGGGGGSGDDDDDDDDDDDDDDDDBBVVVVVVVVBBBDVVDDDDDDBBVVVVVVVVVVVVVVBBBBBBBBBVVVVVVVVVVVVLSSSLSSSSSSSSLWSSSVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSVVGLWSSLLLLLLSLLW",
    "DDDDDDDDDDDDDDGGGDDDDDDDDDDDDDDBDDDDDBBBDBBBBBBBBVBBBBBBBBBBBDDBBBBDBDDDGSSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGSGGGGGDDDDDDDDDDDDDDDDDDBBBVVVVVBBBDVVVVGDDDDDDBBBVVVVVVVVVVVVVVVVVVBBBBBBBBVVVVVLSSSLSSLLSSLLWSVBBBBBVVVBBBBBBBBBBBBBBBBBBBBBBBVBBVSLLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDGGGDDDDDDDDDDDDDDBDDDDDBBBDBBBBBBBBVBBBBBBBBBBBDDBBBBDBDDDGSSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGSGGGGGDDDDDDDDDDDDDDDDDDBBBVVVVVBBBDVVVVGDDDDDDBBBVVVVVVVVVVVVVVVVVVBBBBBBBBVVVVVLSSSLSSLLSSLLWSVBBBBBVVVBBBBBBBBBBBBBBBBBBBBBBBVBBVSLLLLLLLLLSLLW",
    "DDDDDDDDDGSSGGGDDDDDDDDDDDDDDDDDDBBDDBDDBBDDDBBBBBBBBBBBBBBBBDDBDBBBDDSSWSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGDDDDDDDGGGGDDDDDDDDDDGDDDDDGGGGGGGGDDDDDBBBBBBBBVVVVVVVVVVVVVVVVVVVVVVVLSSSLSLLLSLLLSVBBBVVVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVDDLLLLLLLLSLLW",
    "DDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBDDDDDDDDDDDWWSSSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGDDDGGGGDDDDDDDDDDDDDDDDDDDDGGGGGGVVVVBBBBBBBBBBBVVVVVVVVVVVVVVVVVVVLSSSLSSSSSLLLVBVVVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBDDDDDDDDDDDDLLSSWWSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGDDDDDDDDDDDDDDDDDDGGGGGDDDDDBBVVVBBBBBBBBVVVVVVVVVVVVVVVVVLSSSSLSSSSLSSBVBVVVVVVVVVBBVVVVVVVVVVVVVVVVBBVVVVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSWLLSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGDGGGGGGGGGGGVGDDDDVVVGDDDDDDDDGGDGGGGVVVBVVVBVVVVVVVVVVVVVVVVVBVBVVLSSSSLSSSSLSSBVVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSWLLSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGDGGGGGGGGGGGVGDDDDVVVGDDDDDDDDGGDGGGGVVVBVVVBVVVVVVVVVVVVVVVVVBVBVVLSSSSLSSSSLSSBVVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSLLLSGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGVVVVVVVVVVVVVGGGGDDDDDDDDGGDDDDDVVVVVVVVVVVVVVVVVVVVVVBVVLSSSSLSSSSLSSBBVVVBDDDDDDDDDDDVVVVDDDDDDDDDDDDDDDDDDDLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVVVVVVVVGGGGGDDGGGVDDDDDVVVVVVVBBVVVVVVVVBVVVVVVVLSSSSLSSSSLSSBVVVVDDDDDGGGGGGBBBVVDDDDDDDDDDDDDDDDDDDLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGVVVVVVVVVDGVVVVVVVVBVVVVVVVVVBBBVVVVLSSSSSSSSSWSSBBVDDDGWWWWWWWWWVBBVVDDSWWWWWWWWWWWWWWWLLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGVVVVVVVVVDGVVVVVVVVBVVVVVVVVVBBBVVVVLSSSSSSSSSWSSBBVDDDGWWWWWWWWWVBBVVDDSWWWWWWWWWWWWWWWLLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGVVVGVVVVVVVVVGVVVVVVVVVVVVVVGGWSSSSSSSSSWSSBVVDDDWLSSSLSSSWVBBVBDDGWSSSSLLLLLSLLLLSSSLLLLLLSLLW",
    "GDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGDDDDGGVVVVVGGGGVVVVVGGWSSSSSSSSSWSSBBVDDBWLSSLSSSSWVBBVVDDSLSSSSSSSSLLLLSSLLLLLLLLLSLLW",
    "GDDDDDDDDVVVDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVVVVVGGLSSSSSSSSSWSSBVBVVVSWLLLLWWSLVBBVVDDSWLWWWWWWWWLWWLLLSSLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSGGGGSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVGGLSSSSSLSSSLSSBBVBBBVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVLWLLLSLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSGGGGSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVGGLSSSSSLSSSLSSBBVBBBVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVLWLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGSSSGGSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBDDDBDGGLSSSSSSSSSLSSDVBVVVBVVVBBBBVVVVVVVBBVVBBBBBBBBVVBBVSSLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGSLLSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBDDDDDDDDDDDDDDLSSSSSSSSSLSSVBVVVBVVBBBVVVVVVVVVVVVVVVBBBVVVVVVVVVDDLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBDGGWSSSSSLSSSSLLSVBBBVBBVVVVVVVBBVVVVVVVVVBBVVVVVVBVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBDGGWSSSSSLSSSSLLSVBBBVBBVVVVVVVBBVVVVVVVVVBBVVVVVVBVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDGGWSSSSSLSSSSLLLSVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSSGDDDDDDDDDDDDDDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWSSSSSSSSSSSSSWSDDDDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDDWWLLLLLLSLLW",
    "DDDDDDDDDDDDDVVGGDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGGDDDDDDDDDDDDDDDDDDDDDGSSSGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWLSSSSSSSLLSSSLLLLGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLLLLLLLLSLLW",
    "DDDDDDDDDDDDDDDDDDDGDDDDGGGDDDDGGGGGGSSSSSGGGGGGGGGGGGGGDDDDDDDDDDDDDDDDDDSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSLSSSSSSSSSSLLWLSGGSGGGGGGGGGGGGGGGGGGGGGDDDDDDDGLLLSSSLLSLLW",
    "DDDDDDDDDDDDDDDDDDDGDDDDGGGDDDDGGGGGGSSSSSGGGGGGGGGGGGGGDDDDDDDDDDDDDDDDDDSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSLSSSSSSSSSSLLWLSGGSGGGGGGGGGGGGGGGGGGGGGDDDDDDDGLLLSSSLLSLLW",
    "DDDGVDDDDGGGDDDDDDGGDDDGDDDDDDDSGDDDDGSSSGGGGGSSSGGGGGGGDDDDDGGGDDDDGGDDDDGGSGGSSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWLSSSSSSSLSSSSSSSSLLLWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWLLLSLLLLLSLLW",
    "VVVVSSSSSSSSSGGGGGSGDDGGGGSGDDDGGDDDDGSSGGGGGGSSSSSSGGGGGGGGSGGSGGGGSGDDDDDDSGGSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDDDWSSSSSLSSSSLLLLSSSSSSLLLSSSSSSSSSSSSSSLLLLLLLLSSLLLSLLLLLLLLLSLLW",
    "VDDVSSSSSSSSSSSSSSGGGGGGSSSGGGGGGDDDDDDDDDDDDDGGGGGGGGSSSSGGGGGGGGGGGDDDDDLLSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSLSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSLLLSSSSSLLLLLLSLLW",
    "VDDVSSSSSSSSSSSSSSGGGGGGSSSGGGGGGDDDDDDDDDDDDDGGGGGGGGSSSSGGGGGGGGGGGDDDDDLLSGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSLSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSLLLSSSSSLLLLLLSLLW",
    "GDDVVSSSSSSSSLLLLSGGGGGSSSGGGSSSGDDDDDDDDGGGGGDDDDDDGGGDDDGGGDDDGGGDDDDDDGWWSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLSSSLSSSSLSSSSSSSSSSSSSSSSSSSSSSSSLLLSSLLSSSSLLLSSSLLSSLLLLLLSLLW",
    "DDDGVGDDGSSSSSSSSSSSSSGGGGGGSWWSGDDDGGGGGGSSSGDDDDGGGGDDDDDDDDDDDDDDDDDDGWLLGGSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWSSSLSSLLSSLLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLLLLLLLSLLW",
    "DDDDGGDDDGSSSGGSSSLLSSSGGGGGGSSSGGGGGSSSGGSSSGDDDDDGGGGGDDDDDDDDDDDDDGLLLSWWSDGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWSSSSSSLLSSLLWWWWWWWWWWWLLLLLWWWWWLLLLLLLLLLLLLLWWLSSLLLLSSLLSLLW",
    "VVVVVVGGDGGGGGDGGVVVGGGSSSSSSGGGGGGGGGGGGGGGDDDDDGGGGGGGGGDDGDDDDDDGWSGGSSLLWDDGGGGGDDDDDDDDDDDDDDDLGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGDGGWSLLSLSLLSLSSGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSSSLLLLLLSLLW",
    "VVVVVVGGDGGGGGDGGVVVGGGSSSSSSGGGGGGGGGGGGGGGDDDDDGGGGGGGGGDDGDDDDDDGWSGGSSLLWDDGGGGGDDDDDDDDDDDDDDDLGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGDGGWSLLSLSLLSLSSGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSSSLLLLLLSLLW",
    "SSSSGGGGDGGGGGGDDGDDVVVSSSSSSGGSSGGGVGDDDDDDDDDDDGGGGGGGGGGGGDDDGWWWWGDDSSWWLSDDDGGGDDDDDDDDDDDDDDDLDDDDDDDDDDDDDDDDDDDDGGGGDDDDGDDDDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGDGGWSSSSLSSSLLGGDBBBBBBBBBBBBBBBBBBVVBBBVVVVVVVVVVVDDVSWSSLLLLLLSLLW",
    "VGGGSSSSSGGGGGGGGGDGGGVVSSSGGSSSSGGGVVVVDDDDDDDDDDDDDDGSGGGGDDDSWLLLLSGGSSLLLWGDDDDDDDDDDDDDDDDDDDDSDDDDDDDDDDDDDDDDDDDDDDDGGDDGGGGGDDDDDDDDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSLLLSWVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBBVGSLLSLSSSLSLLW",
    "DGGVSSSSSSSSSSSSSVDDDDDDDDDDDVVVVGGDGGSSGGGGGVVBBVVVGGDDGGGGSSSLSSSSWGDDGWLLLWGGGDDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGDGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSSSSSWVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVVVDDWWSLSSSLSLLW",
    "BBBBVVVVVVVVVSSSSSVVVVSSSSVVDBBDDDDDDVVVVSGGSSVBBVVVDDDDDDGLWSSSSSSLWSDDGLLLWLDDDGDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGGGDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSSLLLWVVBBVVVVVBVVVVVVVVVVVVVVVVVVVVVVBBBVVVVVDDWWSLSSLLSLLW",
    "BBBBVVVVVVVVVSSSSSVVVVSSSSVVDBBDDDDDDVVVVSGGSSVBBVVVDDDDDDGLWSSSSSSLWSDDGLLLWLDDDGDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGGGDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSSLLLWVVBBVVVVVBVVVVVVVVVVVVVVVVVVVVVVBBBVVVVVDDWWSLSSLLSLLW",
    "VBBBDDDDDDBBBBVVVVVVSSSSSSVVBVVBBBBBDBBBDGGGVVVBBBBDDDDDGGLLLSSSSGGSLGGGGSLLWSDDDDDGSSDDDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSSSSLLLLVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDGWWSLSSLLSLLW",
    "BBBBBBBBBBBBBBBDDDDBVVVVBBBBBBBBBBBBBBBBDDDDDDBBBBDDDDGSWWWSSSSSSGGSWGDDGWLLWGDDDDDLWWDDDDDDGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGDDGGGDDDGGGGGGGGGGDDGGGGGGGDDDDDDDDDDDDDDDDDDWSSSSSSSSSLSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBVVGDDWWSLSSLLSLLW",
    "BBBBDBBBBBDDDDDDDDBDDDDBBBBBBBBBBBBBBBBBBBBBDBBBBDDDDDSWLLLLSSSSSSSLWGDDGLWWSDDWWLDDLLSDDDDDGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGDDDDDDGGGGGGGGGGGGGGDDGGGGGGGGGGGGGGGGGGGGGDDDDDDDDDDDDDDGGWSSSSSSSSSLLLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGWWSLSSLLSLLW",
    "BBBBDBBBBBDDDDDDDDBDDDDBBBBBBBBBBBBBBBBBBBBBDBBBBDDDDDSWLLLLSSSSSSSLWGDDGLWWSDDWWLDDLLSDDDDDGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGDDDDDDGGGGGGGGGGGGGGDDGGGGGGGGGGGGGGGGGGGGGDDDDDDDDDDDDDDGGWSSSSSSSSSLLLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGWWSLSSLLSLLW",
    "VVVVBBDDDVDDDDDGGSSGDDDDBBDDBBBBBBBBDBBBBBDDDBBDDBGDGGWWLLWLGSSSSGGSSGDDGWGGDGSLLWSDDDLDDDDDGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGGGGGGGGGGGGDDDGGGGGGGGGGGGGGGDDDDDGGGGDDDDDDGGWSLLSSSSSLLLLLWLLLLLLLLLLLLLSSSSSSSSSSSSSSSSSSSSSSSGSLLSLLLLLSLLW",
    "SSSSVVDDVSSSVGSSSSSGDDDDDDDDBDDBDBBDDDBBDBDDDBBBBBDDLLWSSSWSSGGSSSSWWGDDSSGGSSSSSLSSGGSGDDDDDDDDSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGSGGGGGGGGGGGGGGDGGGGGGGGGGGGGDGGGDGGGGGSSGDDGGWSSSSSSSSSSLLLLLLLLLLLLLLLLLLLLLLWLLLLLLLLWWWWWWWWWWWSSSLLLLLSLLW",
    "GGGGSSVVVSVVGSSSSGGGGGGDDDDVVSSVBDDVVVBBDBDDDBBBBDDSWWWLSSWLSGGGSSSLSGDDSSSSSSSSSWLSGGGGDDDDDDDGSSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGSGDDDGGGGGGGGGGSGGGSGGGGGGGGGGGGGGGGSGGGGGGDGGGGGGGGGGGLLSSSSLLLLSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLSSLLSLLW",
    "GGGGVSSSSSSSSSSSSGSSSSSGDDDDVVVDDDDVSSVVVVBBBBDGGGGWWWWSGGLWSGGGSSSWSGGGSSSSSSSSSLLSDDDDDDDDGDDGSLLSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGSSSSSSGGSSSGGSSSSGGGGGGGGGSGGGGGGGGGGGGGGGGGGLSLLLSSSSSSSSLSLLLLLLLLLLSSSSSSSSLSSSSLLLLLLLLSSLLLLSLLSLSSLLSLLW",
    "GGGGVSSSSSSSSSSSSGSSSSSGDDDDVVVDDDDVSSVVVVBBBBDGGGGWWWWSGGLWSGGGSSSWSGGGSSSSSSSSSLLSDDDDDDDDGDDGSLLSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGSSSSSSGGSSSGGSSSSGGGGGGGGGSGGGGGGGGGGGGGGGGGGLSLLLSSSSSSSSLSLLLLLLLLLLSSSSSSSSLSSSSLLLLLLLLSSLLLLSLLSLSSLLSLLW",
    "DDDDVVVVVVSSSSSSSSSSSSSSGGVGDDDDDDDVVSSSSSSSVVVGGGLWLLWSDDGWLGGGGSSLSGGGSSSSSSSSSSLSDDDDDDDDDDDGSLLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDGSSGGGGGGGGGGGGGGGGGGGSGGGSSSSSSSSSGGSGGSSSSSGGSSGGGSSLSSSLSSSSSSSSLLSSSSSLSSSLLLSSSSSSSSSSSSSSSSSSLLLSSSSLLLSLSSLLSLLW",
    "DDDDDDDDBVVVVVVVVVGGGGVSSSSSVVVDDDDDDVVVSSSSSVVGGGWLLLWWGGDWLSSGGSSLSSGGSSSSSSSSSSSSGGGGDDDDDGGSSLLSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGDDDGSSGGDDDDDDDDDGGGGGGGGGGGGSSSSSSSSSSSSSSSSSSSSGGGGGGSSLSSSSSSLLLLSSSSSSSLLLLLLLLLLLLLLSSLLSSLLLLSSSSSSLLLLSSSSLSSLLSLLW",
    "BDDDDDDDDBBBBBBBBDDDDDDDGGVVVVVBBDDDDDVVVVVVVVGGGGWLWWWWSSDSWLLGGSSWSSGGSSSSSGSSSSSSGGDGDDDGDGGSSWWGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGDDDDDDDDGGGGGGGGGGSSSGGGGGGGGGGSSSSGGGGGGGSSSSSSSLSLLSSLLLLLSSSLLWWWLLLLWWWWWWWWWWWLLWWWLLLWWWWSSSSLSSSSLLSSLLSLLW",
    "BDDDDDDDDBBBBBBBBDDDDDDDGGVVVVVBBDDDDDVVVVVVVVGGGGWLWWWWSSDSWLLGGSSWSSGGSSSSSGSSSSSSGGDGDDDGDGGSSWWGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGDDDDDDDDGGGGGGGGGGSSSGGGGGGGGGGSSSSGGGGGGGSSSSSSSLSLLSSLLLLLSSSLLWWWLLLLWWWWWWWWWWWLLWWWLLLWWWWSSSSLSSSSLLSSLLSLLW",
    "DDDDDDDDDDBBDDDDDDBBBBDDDDDDDDDDDDDDDDDDDDDDDDDDDSWWLLLLWWDDLWWSGGGSWSSSSSSSSGSSSSSSGGGDDDDGGGGSSWWGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGGGGGGGGGGGSSGGGGGGGGGGGSGGGGGGGGGGGGGGGGGGSSSSGSSLSSSSLLSSSSLLLWSSSGVVVVVVVVVVVVVVVSSSSSSSSSSSSLLSSSSLLLLLSSLLSLLW",
    "DDDDDDDDDDDDDDDDDDBBDDDBBBBDDDDBBBBBBBBBDDDDDDDDDSWWLLLLWWGDSWWLSGGGSLSSSSSSSGSSSSSSGGGGDDDGGSSSSLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGGSSSSGGGGGGSSSGGGGGGGGDGGSSSSGGGDGGGGGGGGGVGGVGGSSLSSSSLSSSSSLLLSVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBVSLLLLLSSSLLSSLLSLLW",
    "DDDDDDDDDDDDDBBDDDDBBBDDDDBBBDDBBBBBBDDDBDDDBDDDDWWWWWLLLLSGGWWSSSSDGLWWWSSSSGSSSSSGDDDGDDDGGSSSSLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGGSSGGGGGSSSSSGGGGGGGSSSGGGGGSGGGSGGGGDGGSGGGGGGGGVGGSSLSLLSSSSSLLSSSBBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVBVSSWSSLLLLSSLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDDDBBBBBDDDBDDDDDBBBDBDDDDDGGWWWLLLLSSLLWLLLLLLSGGGGGDGGSGSSSSSGDDDGDDDGGSSSWGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSSSGGSSGGGGGSSSSGDDGGSSSGGSSGSGGGSSSSSGGSSSSGSSSGDDGGGSSLSSSSLSSSSLSSVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVSWSSSSLSSLLSLLW",
    "DDDDDDDDDDDDDDDDDDDDDBBBBBBBDDDBDDDDDBBBDBDDDDDGGWWWLLLLSSLLWLLLLLLSGGGGGDGGSGSSSSSGDDDGDDDGGSSSWGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSSSGGSSGGGGGSSSSGDDGGSSSGGSSGSGGGSSSSSGGSSSSGSSSGDDGGGSSLSSSSLSSSSLSSVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVSWSSSSLSSLLSLLW",
    "BDDDDDDDDBBBBDDDDDDDBBBBBBBBBBBDDDDDDDDDDBBBDDDGGWWWWWWWGGGLWWWLSLLWSGDDDDDDSSSSSSSGDDDGDDDGSSSSWDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSSSSSSSSGGGGSSSSSSSSSSGGGGSSSSSSSGSLLSSSSSSSSSSSGGGGGGGGSSLLSLSSSSLSSBBVVVBBVVVVVVVVVVVVVVBBVVVVVVVVVVVVVVVSWSSSSSSSLSLLW",
    "BBBBBBBBBBDDDDBBBBBBBBBDDDDDDDDBBDDDDDDDBBDDDDDGGWWWWWLWGGGWWLLWWWWLSGGGDDGGSSSGGSGGDDDDDDDGSSSSLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSSSSSSSGGSSSSSSSSSSGGSSSSSSGGGGSSSSSSGGGSGGGSSSSSSSSSLSSSSSSSSSLVVBVVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVVVDDLSSSSSSSLSLLW",
    "BDDDBBBBBBBBBBDDDDDDDDDDDDBBBBBBBDDBDDDDBDBBDDDGGWWWLLLWSSGLLLLWLLLSSGGGDGSSSSGSSSGGDDDDDDDDSSSLGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSGGSSGGSLSGGGGSSSSLLLSSSSSLSSSSSSSSLLVVBBVVVBDDDDDDDDDDDDDDDDDDDDDDDDDDVVBVVVDSWWSSSSLLSLLW",
    "BDDDBBBBBBBBBBDDDDDDDDDDDDBBBBBBBDDBDDDDBDBBDDDGGWWWLLLWSSGLLLLWLLLSSGGGDGSSSSGSSSGGDDDDDDDDSSSLGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSGGSSGGSLSGGGGSSSSLLLSSSSSLSSSSSSSSLLVVBBVVVBDDDDDDDDDDDDDDDDDDDDDDDDDDVVBVVVDSWWSSSSLLSLLW",
    "BDDDDDDDBDBBBDDDDBVBDDDDDDDDBBBDBDDBBBDDBDDDDDDGGWWWLLLLWWSSWWWWLLLLSGGGGGGGGSGGGSGGDDDDDDDDGSSWDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGSSSSSSSSSSSGSSSSSSSSSSSSSSSSSSSSSLSSSSSSSSSSSSSSSSSLSSSSSLSSLLVVBVVDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBVVVVDGWWSLSSLLSLLW",
    "BDDDBDBBBDDDBDDVVVSSVVVBBBBDDDDDBDDDDDDDDDDDDDDGGWWWLLLLWWLSWLLWWLLSSSGGGGGGGSGGGGGGDDDDDDDDGSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSGGGGSSSSGGSSSSSLLLSSSLSSSSSSSSSSSSSSSSSSSSSSSLSSSLSSSSSSSSLLVVBVVDDDGWWWWWWWWWWWWWWWWWWWWWWWWWSVBVVVDGWWSLSSLLSLLW",
    "BBBBBBBBBDBBBBBVVVVSVVVVVVVBBBBVSVVVVVVVBBBBDDDGGWWWWWWLLLLSWWWLLLLSSSGGGGGGGGGGGGSSDDDDDDDDGSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSSGDDDDGGGGGGGGSSSSSSSSSSSSSSSSSSSLSSSSLLSSSSSSSSSSSSSSSSSSSSLLVVBVVDDGWWSSSSSSSSSSSSSSSSSSSSSSSSWVBVVVDGWWSLSSLLSLLW",
    "BBBBBBBBBDDDDDBBBDDBDDDBBBVBBBBVSVVVVVVVVVVVVGDSSWWWWWLWLLWSLLLLLLLSSSGGGGGGGGGGGGGSGGDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSGDDDDDGGGGSSSSSGDDDDDGGSSSSSGGSSSSLLLSSSSSSSLLSLSSSLLSSSSSSSLLVVBVBDDSWLSSLSLLLLSSSSSSSSSSSSSSLLSVBVVVDGWWSSSSLLSLLW",
    "BBBBBBBBBDDDDDBBBDDBDDDBBBVBBBBVSVVVVVVVVVVVVGDSSWWWWWLWLLWSLLLLLLLSSSGGGGGGGGGGGGGSGGDDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGWSSSGDDDDDGGGGSSSSSGDDDDDGGSSSSSGGSSSSLLLSSSSSSSLLSLSSSLLSSSSSSSLLVVBVBDDSWLSSLSLLLLSSSSSSSSSSSSSSLLSVBVVVDGWWSSSSLLSLLW",
    "DDDDDDDDDDGGDDDDDDDDBBBDDDBBBBBBDDDBDDBBBBVVVVGSSWWWWWWLSSLSSWWLLLLLSSGGGGGGGGGGGGGSSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSGGGSSGGGGGSSSSSSSSSGGGDDDDDDGGGGGGGGGSSSSSLSSGSSSLSSLLSSSSSLSSSLWVVBVBDDSWLLLLLLLLLLWWWLLLWWLLLLWWWWVBVVVDGWWSLLLLLSLLW",
    "VVVVVDDDVVSSSVGGGDDDDDDDDDDDDDDDDDDDDDDDDBGGVGDSSWWLLLWSSSSSSWWLLLLLSSSSGGGGGGGGGGGGSSSDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGSGSSSSGGGGGGGGGSSSSGGGGGGGGGGSGGGGGGGGSSSSSSGGGDDSSSSLLSLSSSLLVVBVVDDVVVVVVVVVVVVVVVVVVVVVVVVVVVVVBVVVDGWWSLSSLLSLLW",
    "SSSSSSGGVVSSSSVVVDDDDDBVVVBBDDDDDDDDDBBBDDDDDDDSSWLWWWLSGGGSSLLLLLLLSSSSSGGGGGGGGGGSSSSGDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGDDDDDGGGGSSSSSGGGGSGGGDGGGGGGGGSSGGDGGSSLSSSSLSLLSSVVBVVVVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBVVVVDGWWSLSSLLSLLW",
    "VGGGVSVVVGSSSGVVVGVVVVVVVVSSVVVDDDDDDBBBDBDDDGDSSWLWWWLSGGDGSSSWLLLSLSSSSSGGGGGGGGGGGGSGDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVDDDVVVVVVGDDGGDDDGGGGGSSSSLLSSLSSSSLLVVBVBVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDGWWSLSSSLSLLW",
    "VGGGVSVVVGSSSGVVVGVVVVVVVVSSVVVDDDDDDBBBDBDDDGDSSWLWWWLSGGDGSSSWLLLSLSSSSSGGGGGGGGGGGGSGDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVDDDVVVVVVGDDGGDDDGGGGGSSSSLLSSLSSSSLLVVBVBVVBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDGWWSLSSSLSLLW",
    "DDDDDDDDGGVVGVSSSSSSVVVVVVVVVVVVVVVDDDDDDBDDDGDSSWWLLLLWSSGGGGGWLLLLLSSSSSSSGGGGGGGGGGSGGGGDDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGGDDDDGGGSSLLSLLLSSLSSLLBBVVBBBVVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVDGWWSLSSSLSLLW",
    "DDDDDDGGVSSSVVVVVVVVVVVVVVVVDVVVVVVVVVVVVDDDDDDGGWWLLLLSSSGDDGGSLLLLLLLLSSSSGGGGGGGGGGGSSSDDDDDDDGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGDDVVVVVVVVVVVVDDDDDDVVVVVVVVVVVVGSSSSSSSSSGGGGGSSWWSSSSSSLSSLSBBBVVVVVVVVVVVVVVVVVVVVBBBVVVVVVVVBVVVVVDGLLSLSSSLSLLW",
    "VVVDDGDDDDVVGDDDDDDVBBBDGGVVDDDGVVVVVVVVVBBBGGDSSWWWWWLSSSGDDDDSLSSLLLLLSSSSSGGGGGGGGGGSGGDDDDDDDGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGVVDDDGGGGGVVVVSSSVGGGGVVVVSSSSGGVVGGSSSLSSSSSLLLSGGSSSSLLSLSSSSSVVVVVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVGDGWWSLSSSSSLLW",
    "VVVDDGDDDDVVGDDDDDDVBBBDGGVVDDDGVVVVVVVVVBBBGGDSSWWWWWLSSSGDDDDSLSSLLLLLSSSSSGGGGGGGGGGSGGDDDDDDDGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGVVDDDGGGGGVVVVSSSVGGGGVVVVSSSSGGVVGGSSSLSSSSSLLLSGGSSSSLLSLSSSSSVVVVVBBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVGDGWWSLSSSSSLLW",
    "SVVVSSVVDDDDDDDVVGDDDDDDDDDDDDDDDDDDVBDDBVVVVVGSSWWLWWLWSSGDDDDSWSSWLLLLSSSSSGGGGGGGGGSSGGDDDDDDGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDGGDDDGSVVGGDDDGGGGVGGGGSSGGGGDSSLSSSSSSLLSSWWSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGLLSLSSSSSLLW",
    "GGGSSSGGDGSSGGVSSVVSVVSSVVDSSBBBDBBBBBBBVVSSSVVLLWWWWWWLWWGDDDDGWLLLLLSSSSSSSSGGGGGGSSSSGGDDDGGGGDDGSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDDDDBBBBDDDSSLSSSSSSSSSSLLLGGGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDGWWSLSSLLSLLW",
    "SGGSSSSSGSWWSVSSSSSSSSVVBBDVVVVVVBBBBBBBBVVVVDDSSWLLWWWLWWSDDDDDWWWLLLLLSSSSSSGDDGGGSSSSDDDDDGGGDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBDDSSLSSSSSSSSSSSSSWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWLSSSLSSLLSLLW",
    "GGGVSVVVVVVVVVVVVVVVVVBDDDBBDBBBBBBDDBBBBDDDDDDGGWWWLLWWWWSDDDDDSWWLLSLLSSSSSSGGGGGSSSGSDDDDGSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSVVDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBDDDSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLSSSLSSLLSLLW",
    "GGGVSVVVVVVVVVVVVVVVVVBDDDBBDBBBBBBDDBBBBDDDDDDGGWWWLLWWWWSDDDDDSWWLLSLLSSSSSSGGGGGSSSGSDDDDGSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSVVDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBDDDSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLSSSLSSLLSLLW",
    "DDDDGDDDBDDDBBDDDBBBDDDBBBBBBDDDBBBBBBBBBDDDDDDGGWWWLLLWLLGDDDDDDWWLLSSSSSSSSSGGGGSSSSGSDDDDGSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLLLSSSLLSLSSLLSLLW",
    "VDDDDDDDBDDDBBBBBDBBBBBVBBDDBDDBBDDBVVVVBVVVVGGSSWLWLLLWWWGDDDDDDLLLSSSSSSSSSSSGGDSSSSSSDDDDGSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLLSSSSSSSSSSSSSLLSSSSLSSLLSLLW",
    "GDDDDGVVVVVVBDVVVBVVVVVVVVSVVVVSVVVVVVSSSSSSSSSLLWWLWWWWWWGDDDDDDSSWSSSSSSSSSSSGGGSSSSSGDDDDSGGDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDDDDDSSLLLLSSSSSSSSSSSSSSSSSLLLSSSSSSSSSSSSSSSSSSSSSLSSSSSSLLLSLSSSLSLLW",
    "GDDDDGVVVVVVBDVVVBVVVVVVVVSVVVVSVVVVVVSSSSSSSSSLLWWLWWWWWWGDDDDDDSSWSSSSSSSSSSSGGGSSSSSGDDDDSGGDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVBDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDDDDDSSLLLLSSSSSSSSSSSSSSSSSLLLSSSSSSSSSSSSSSSSSSSSSLSSSSSSLLLSLSSSLSLLW",
    "GVVVVSSSSSSSVVGVVVSSSSSVSSSSSSSLSSSSGGSSSSSSSSSSSWWWWWWWWWGDDDDDDGGWSSSSSSSSSSSGGGSLSSSDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVVVVVVVBBBBBBDDBBBBBBBBBBBBBBBBBBBBBDDDDDDDDDDDDDDSSLSSSSSSSSSSSSSSSSSSSSSSSSLLLSSSSSSSSSSSSSSSSSSLLLLSSSSSSLSSSLSLLW",
    "VGGGVGSSVSSSSSVVVSSVSSSVVVDVSSSSSSSSGGSSSGSSSSSSSWWWLLWLWWSGGGGDDDDSLSSSSSSSSSSGGGSLSSSGDDDDDSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBBVVVVVVVVVVVVBBBBBBBDDBBBBBBBBBBBBBBBBBBBBBBBBBDDDSSLSSSSSSSSSSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLSSSLSSSLSLLW",
    "GGGVVVVVVDVVVVVVVVVGVVVVGGDVVVVGGGGWWSGGGVGGDGGGGWWLWWWWLLLGGGGDDDDGLSSSSSSSSSSSSGSLSSGGDDDDDSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBVVBDBBBDBBBBBDDBBBBBBBBBBBDBBBBBBBBBBBBDDSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLLLLSLLLLSLLW",
    "VVVVVVVVVVVVBBDDDBVVBBBVVVVVVDDDDGGVGDDDDGBBBVGSSWWWWWWWWWLGGDDDDDDDSWSSSSSSSSSSSSSLSSSGDDDDDSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDBDDBDDDDBBBBBBBBDDBDDDDBVVBDDDBDDSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSSSLLSLLW",
    "VVVVVVVVVVVVBBDDDBVVBBBVVVVVVDDDDGGVGDDDDGBBBVGSSWWWWWWWWWLGGDDDDDDDSWSSSSSSSSSSSSSLSSSGDDDDDSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDBDBDDBDDDDBBBBBBBBDDBDDDDBVVBDDDBDDSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSSSLLSLLW",
    "VVVVVVVVVVVVBBVBBBBBBBBBBBBVVBBBVVVBBBVVVBBBVVGGGWWLWWWWWWWGGGGDDDDDDLSSSSSSSSSLLSSLSSGGDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDVVBBDBBDDVVVVVBBBBDDDDDBBVDDSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "BBBBBVBBBBBBBVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBDGGWWLWWLWWWLGDDDDDDDDDGSSSSSSSSSLLLSSSSGGDDDDDSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDDDDDDDDDDDDDGGVVGDDDDDDGVGVVVSSSVSGGGGGVVVSSSSSVGGGGDGGVVGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "VBBBBBBBBBBBBBBBBBVBVVBBBBBBBBBBBBBBBBBBBBBBBBDGGWWWWWWWWWLGDDDDDDDDDDSSSSSSSLLLLLSSSSGGDDDDDSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGSGGSSSGGGSGGGSSSSGGSSSSSGGSSSSSSGSSLWWWWWGDDVSWSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "VBBBBBBBBBBBBBBBBBVBVVBBBBBBBBBBBBBBBBBBBBBBBBDGGWWWWWWWWWLGDDDDDDDDDDSSSSSSSLLLLLSSSSGGDDDDDSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGSGGSSSGGGSGGGSSSSGGSSSSSGGSSSSSSGSSLWWWWWGDDVSWSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "BBBBBBBBBVBBBBVBBBBBBBBBBBBBBVVBBBBBBBBBBBBBBBDGGWWWWWWWWWLGDDDDDDDDDDDDGSSSSLLLLLSSGGGGDDDDDSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSLSSSSGGGSSSSSSSLLSSGGGSSSSSLLLLSDGGSLLSSWSSSGGWLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "BBBVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBVVBVVVVBBBBVVDDDWWLWWLWWWLGDDDDDDDDDDDDDGSSSSSLLLLSGGGGDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSGGGGGGGGSSSSLLSSSSSLLSSGGGSSLLLLLLLSLSSSSSSSSLWWGGSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSLLW",
    "VVVVVVVVBBBBBVVVVVVVVVBBBBBVVBBBBVVVSSVVVVBBVVVGGWWWWWWWWWSGDDDDDDDDDDDDDGSSLLLLLLSSGGGDDDDDDDDGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSGGGGSSSSSLSSSSSSGDDGGGSSSSSSSSLSGGGGSSSGSSSSLSVVVGGSSLLSSSSSSSSSSSSSSLLLLLLLLLLLSSSSSLLLLLLLLLLLLLLLLLLLSSSSSSSSLLSLLW",
    "VGGVVBVVBBVVVVVVVBVSVVBBBBBBBBBBBVVVVVBBBDBBBBDGGWWWLLLWWWSGDDDDDDDDDDDDDDSSWLLLLLSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSGGGSLGGGSSGGGGSSSGGSSSSGGSSGSSGGGGGSSGGDDVVVVVDDDVGSSLSSSSSLSSSSSSLLLSSSSSSSSSWWLLSLLWSSSSSSSSSSSSSSLSSSLSLLSLSSLLSLLW",
    "VGGVVBVVBBVVVVVVVBVSVVBBBBBBBBBBBVVVVVBBBDBBBBDGGWWWLLLWWWSGDDDDDDDDDDDDDDSSWLLLLLSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSGGGSLGGGSSGGGGSSSGGSSSSGGSSGSSGGGGGSSGGDDVVVVVDDDVGSSLSSSSSLSSSSSSLLLSSSSSSSSSWWLLSLLWSSSSSSSSSSSSSSLSSSLSLLSLSSLLSLLW",
    "GDDGGDBBBVVVSVVVVBVVVVBBBBBVVBBBBBBBVVBBDBDDBBBDDLWWLLLWWWLGDDDGDDDDDDDDDDSSLSSLLLSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSSSSSGGGSSSSSSSSLLLSSSSGGSSGSSSGSSSLSVVVSVDDDVSSVVDSSLSSSSSSSSSSLLLSGBBBBBBBBDVVSLLSSVBBBBBBBBBBBBBDDDDSWLSSSSSSLLSLLW",
    "SGGGVVVVVBBBDDBBBBVBBBBBVVBBVVVVVVVVVVVVVVBBVVVDDLWLLLLWWWLGDDDDDDDDDDDDDDSSLLLLLLSGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGLLLLSSLSSGGGSSSSSSGGGSSGGGGGGGGGSSSGGGSSSSSGVVDDDVVVVDDSSLSSSSSSSSSSLLSDBBBVVBBBVVBBBVWVVBBVVBBBVVBBVVVVBVVGGSSSSSSSLLSLLW",
    "SSSWSVSSSSSSSVBBBBBBVVBBBBVBBVVVBBBBBBVVVBBBVVSVVLWWWWWLWWWGDDDDDDDDDDDDDDSSWLLLLSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDSWWSSSSSSGGGSSSSSLSSSGSLSSGGGGDDSSSSGGGGGGSSVDDDDDDVVVVGSSLSSSSSSSSSLSSVBVVVVBBVVVVVVBVVVVBVVVVVVVVVVVVVVVVVDDSWWSSSSSLSLLW",
    "SSSSGDDDGSSSWWSVVVDBBBVVBBBBBVVBBBBBBBBBBBVVBVVDDSWWWWWLWWWGDDDDDDDDDDDDDDLLWLLLLSGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGLSDDDGSLLSSSSSSSSSSGGGGSSSSGSWLLLLSSGDSSSSSGGGGGGGSSSVVGSSSSSGSSLSSSSSLSSSLVVDBVVVBVVBBBBVVVBBBBVBBBBBBBBVVBBBVVVVDDLWWSSSSSLSLLW",
    "SSSSGDDDGSSSWWSVVVDBBBVVBBBBBVVBBBBBBBBBBBVVBVVDDSWWWWWLWWWGDDDDDDDDDDDDDDLLWLLLLSGGGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGLSDDDGSLLSSSSSSSSSSGGGGSSSSGSWLLLLSSGDSSSSSGGGGGGGSSSVVGSSSSSGSSLSSSSSLSSSLVVDBVVVBVVBBBBVVVBBBBVBBBBBBBBVVBBBVVVVDDLWWSSSSSLSLLW",
    "SSSSGGDDDGGGVVDVVSVVVVSSVVVVBBBBVVVVBBVVBBVVBVVDDGWWWWWLWWWGDDDDDDDDDDDDDGWWLSLLLSGSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGDDDGGSSGSSSSSSSSSGGGGSSGGGSSSSSSLLLSSSSSSGGGSSGGSSVSSSSSSSVDSSLSSSSSLSSLSVVBVVVVVVVVVVVVVVVBBBVBVVVVVVVVVVVVVVVVDDSSSSSSSLLSLLW",
    "GGGWWLGGDGGGGGGGGSSSVVVGVVVVBBBVVVVVVSVVBBBBBVVDDGWWWWWWWWWGDDDDDDDDDDDDDSWWSLLLLSGSGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSGDDDWLSSGGGGSSSSSSSSLLSSSSSSSGGGGGGSSGDDGGGGGSGGGGGSSSSSSSSVGSSLSSSSSSLLLSBBVBVVVBDDDDDDBBVVBBBVBVVBDDDDDBBBBBBVVDDSLLSSSSLLSLLW",
    "GGGGLWSSGGSSGSSSSSSLSSSSSSVVVDDBVBBDVVVVBDDDVVVDDGWWWWWWWWLGDDDDDDDDDDDDDSLLSLSSSGGSGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGDGGGGDDDDLLLLSLSSGGSSSSSSSSSGDDGSSSSSSGGGSGGGGGGGGSSGGSSGGGGGGGGGGSSSSLLSLSSSLSBBBVVDDDDDDDDDDDDBVBBBVDDDDDDDDDDDDDDDDDDSSSSLSSLLSLLW",
    "GGGGLWSSGGSSGSSSSSSLSSSSSSVVVDDBVBBDVVVVBDDDVVVDDGWWWWWWWWLGDDDDDDDDDDDDDSLLSLSSSGGSGGGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGDGGGGDDDDLLLLSLSSGGSSSSSSSSSGDDGSSSSSSGGGSGGGGGGGGSSGGSSGGGGGGGGGGSSSSLLSLSSSLSBBBVVDDDDDDDDDDDDBVBBBVDDDDDDDDDDDDDDDDDDSSSSLSSLLSLLW",
    "GGGDGLLLSSSSSGDGGGSSLLWLGGGGGDDGVGGDVVDDDDDDVSBDDDWWLLWWWWSGDDDDDDDDDDDDDSLLSSSSSSSSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLSSGDDDDDDDDDSGGGGSSSSGDGGGDGGGGDDDGGGGGGGGGGSLSSSWSSGDGGGSSSSSGSSSSSSSSSSSSSSSSSLSBBBVVDDDGSWWLSSSSBBVVVDDDDGSSSGGSSSGGGGGGLSSSLSSSLSLLW",
    "GSSSGGSSGGSSGSSGGGGSSSSSGGGSSGGGGGGSSSGGGGGGSSVVVGWWWWLLWWSGDDDDDDDDDDDDDSWWSSSSSSSSSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDWLLGDDDDDDDDDDDDDDDGGGGGGGSGGGGGGVVDDVGGSGDDSSGGGGGGGGGGGGGGGGGGSSSSSSLLSSSSSSSSSLSBBBVDDDGWLSSSLWWWVBBBVDDDSWWSSWWLLLWWLLWLSSSSLLLLLSLLW",
    "GGGSGGSSSWWWLGDGGDDGSSSSSSSSLSSSSWWLLSGGGSSSSVVSSGLWWWLLWWSDDDDDDDDDDDDDDLLLSSSSSSSSSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSDDDDDDDDDGGSSGGGGGGGGGGDDGGSSVVGGVVVDGGGSVGDDGGDDDVSGGGGGGGGGSSGGSSSSLLLSSSSSLSBBBVDDDLLSSSLSSSWVBVVVDDDWSSSSSSSSSSSSSLLSSSLLLLLLSLLW",
    "DDDDGLWWGGSSGGDGGDDSWWSSSSSSGDDDGSSSWWLLGGLLSVDDDDGWWWLLWWSDDDDDDDDDDDDDDSSSSSSSSSSSSSSGDDDDDDDDDDDDDDDDDDDDDDDGGSDDDDDDDDDGDDDDDDDDSGSSGSGGDDDGGGGGGGSSSSDDDSSGDSSGGVSSGVGGDDGGGVDGSSSGGGGGGSSSLSSSSSSSLSBBVVDDDWWWSSWWLLWSBVVVDGGWSLLLLLLLWLSLLSSSSSSLSSSLSLLW",
    "DDDDGLWWGGSSGGDGGDDSWWSSSSSSGDDDGSSSWWLLGGLLSVDDDDGWWWLLWWSDDDDDDDDDDDDDDSSSSSSSSSSSSSSGDDDDDDDDDDDDDDDDDDDDDDDGGSDDDDDDDDDGDDDDDDDDSGSSGSGGDDDGGGGGGGSSSSDDDSSGDSSGGVSSGVGGDDGGGVDGSSSGGGGGGSSSLSSSSSSSLSBBVVDDDWWWSSWWLLWSBVVVDGGWSLLLLLLLWLSLLSSSSSSLSSSLSLLW",
    "SSSVGGSSSGDDGSWSSGGGGGGWWWSSSGGDDSSSLSSSGSWWLSVGGDGWWWWLWWSDDDDDDDDDDDDDDSSSSSSSSSSSSSGSGGDDDDDDDDDDDDDDDDDDDGSGGDDDDDDDDDDDDDDDDDDDDSSSSSSSSGGSSSSSSSSSGGGGGSSSGGGGGVSSGDSSWSSGGDDDGGVGGGDGSLLSSSSSSSSSLSBBVVBDDSSSSSSSSSSVBBBVDVVSSSSSSSSSSSSSSSSLLLSLSSSLSLLW",
    "VSSLSVVVSSVVGSSSSSSSGGGGSSGGSSSSVSSSSSSSSSSSSVSSSGDWWWWWWWSDDDDDDDDDDDDDDSSSSSSSSSSSSSSSSSDDDDDDDDDDDDDDDDGGSGDDDDDDDDDDDDDDDDDDDDDDDDGGDDDDGGSGGGSSGGGSGGDGGGGGSSSGVVVVGDVVSSDDDDDGVVGSGGGGSLLSSLLSSSSSLSBBVBVVVBDBBBBBBBBBBBBVBVVBBBBBBBBBBBBDDSWLSSSLLLLLSLLW",
    "DVVVSVDDGVDDVVSSSVVVGGVSSSSSSSSVDDDDGVVVGDGGVDVGGDDLWWWLWWSDDDDDDDDDDDDDDSLLSSSSSSSSSSSSGGDDDDDDSGGGGDDDSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGGGDDDGGGGGGGGGGSSGGVDDDDDDDDGDDVVSSSSSSSSSGSSSSLLSSSSSLSBBVVBBBVVVBBVVVVBBVVVBBBBBVVBBVVBBBVVBBDDSLLSLLLLLSLLW",
    "DVVVSVDDGVDDVVSSSVVVGGVSSSSSSSSVDDDDGVVVGDGGVDVGGDDLWWWLWWSDDDDDDDDDDDDDDSLLSSSSSSSSSSSSGGDDDDDDSGGGGDDDSSGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGSSGGGDDDGGGGGGGGGGSSGGVDDDDDDDDGDDVVSSSSSSSSSGSSSSLLSSSSSLSBBVVBBBVVVBBVVVVBBVVVBBBBBVVBBVVBBBVVBBDDSLLSLLLLLSLLW",
    "VGGVGGVVVGVVGVSSSVDDVVGVVVVVVSSVDGGDGDVVGGGGSSVVVGDSWWWLWWSDDDDDDDDDDDDDDSLLSSSSSLLSSSSSGGSDDDDDSSSSSGGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSGDGGGGGGGSLWWWGDDGDGDDDGSSSGSGGSSSSSDGGGGGGSSLSSSSSSSSLSBBBBBVVBBVVVBBVVBBBBBVVVVBBVBBVVVVVBVVVDDLSSSLSSSLSLLW",
    "GGGGGGGGVVVVVVVVVVDDVVVDDDDDGSSVVSSVSSSSVGDDVSGGGSGGWWWWWWLDDDDDDDDDDDDDDLLLLSSSSLLSSSSSGGGSDDDDDSSSGGGGGDDDDGDDDDDDGGDDDDDDDDDDDDDDDDDDDDDDDDDGGSSSSSGGGGGGSLLSSGGGSGGGGSSSGSSSSGGGSSGGVVSVDLLSSSSSSLSSLSDDVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBVVDDLLLSLLLLLSLLW",
    "GGGSGGSSSVVVVVGGGVVSVVDVSSVVGSSGSGGGSSSSSVVVSSSSSSGGLLWWWWWGDDDDDDDDDDDDDWLLLLLLLLLSGGSGGGGGSDDDDDDGGGGGGGGGGDDDDDDGGGDDDDDDDDDDDDDDDDDDDDDDDDDDDLSSSSLSSSSLSGGGGGGSSSGGSSSSGDSSSGGGGGSGVVVGGLLSSSSSSSSSWSDDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVDDLLLSLLLLLSLLW",
    "SSSSGSSSSGGGVSSSSSSWSSGVLLSGGGGSGGGDDGGGSSLLSSGGGGGGSSWLWWWGDDDDDDDDDDDDDWLLLLLSSSSSGGSGGGSDWGGDDDDDSGGGGGGGDDDDDDDWGGDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSLLSSSSSSGGGSGDDSSGSSLSSSSGGSSSSSSSSGSSGGGSSLLSSSSSLLSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDWLLSLLLLLSLLW",
    "SSSSGSSSSGGGVSSSSSSWSSGVLLSGGGGSGGGDDGGGSSLLSSGGGGGGSSWLWWWGDDDDDDDDDDDDDWLLLLLSSSSSGGSGGGSDWGGDDDDDSGGGGGGGDDDDDDDWGGDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSLLSSSSSSGGGSGDDSSGSSLSSSSGGSSSSSSSSGSSGGGSSLLSSSSSLLSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGDDWLLSLLLLLSLLW",
    "SSSSSSSSSSSSGGGSSSGGSSGGSSSGSSSLSSSLSGGGGGGGGGGGGGGSSSWWWWWGDDDDDDDDDDDDDWLLLLSSSSSSGGGGSSGDGWWDDDDDGSGGGGDDDDDDDDSLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGSSLLSSSSGGGSGGGGSGSSSSSSGGGGGGGGSSWWGGSSSLLSSSSLSSSSSLWWGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLLLSLLLLLSLLW",
    "GGGSSSSSSSGGDGGSSGGGGGSLSSGGGGGLWGGSWLGGGGDDGSSSSSLSSSWLWWWSDDDDDDDDDDDDGWLLLLSSSSSSGGSGSSGDDWWSDDDDDSSSDDDDDDDDDSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGGGGGGGSSGDDGGGSSSSSDGGSSSSSGGDDGGGSSLLLLSSLLLSLSSSSSSSLSLLSWWWWWWWLLLLLLLLLLLLLLLLLLSSSSSSSSSSSSSLSSSLLLLLSLLW",
    "DGGGGSSSSLGGGGGGGGGSSSSSSSSSGDDGLSSGSSWWWGDDGSGGGSWSSSWLWWLSDDDDDDDDDDDDGWLLSSSSSSSGGGSGSSGDDSSWDDDDDGGGDDDDDDGSSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDSSWSGGGSGDDDGSSSGGGGDDGGGSSGGSLWGGDSLGGGSSSSSLLLSSSSSSLSSSSSSLSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLWLLWWSSSSLLLLLSLLW",
    "DGGGGSSSSLGGGGGGGGGSSSSSSSSSGDDGLSSGSSWWWGDDGSGGGSWSSSWLWWLSDDDDDDDDDDDDGWLLSSSSSSSGGGSGSSGDDSSWDDDDDGGGDDDDDDGSSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDSSWSGGGSGDDDGSSSGGGGDDGGGSSGGSLWGGDSLGGGSSSSSLLLSSSSSSLSSSSSSLSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLWLLWWSSSSLLLLLSLLW",
    "GGGGSSSSLSLLLSGGGGSSSSGDSSLSLSSGGGGGSSSSWLSSSSSSSLSSSSWWWWSSGDDDDDDDDDDDDWWWSSSSSSSGGGSGSSGDDGGWSDDDDDDDDDDDDDSSSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDSSGDDDDSGDDDDSSSSSSSGDSSSSGDDSSSGGGSGDDDSGGLSGSSLSLLLSSSSSLLLSSSSSSSSSSSSSSSSSSSSSLLLLSSSSSSSSSSSSSSSLLSLLLLLSLLW",
    "SGGGSSGGSLGGLLSSSGSGGGGGLLLSSLLSSGGDGSGGSSLLSLWSSSGGSSWWWWSLGDDDDDDDDDDDDLLLSSSSSSGGGGGGGGGDDGGWLGGDDDDDDDDDDGSSSSSGDDDDDDDDDDDDDDDDDDDDDDDDDDSSSVGDDDDGSSGGSSSGGSSSGGSSSSSSSSGSSGDGGGVGDDGSLSSSSSSSLSLLLSLLWLLLLLLLLLLLLLLLLLLLLLLLLLLLLWWWWLLWWLSLSSSLLLLLSLLW",
    "SGGGSSGGSSGGGSSSSSSGGGSSLLLGGSSLLLLGGSSSGGSSSSSWWLSGGGWWWWSDGDDDDDDDDDDDDSWWLSSSSSGGGGGGGGDDDDDSLSSDDDDDDDDDDDGSSGSGDDDDDDDDDDDDDDDDDDDDDDDDDGSDDDGGSSGGSSSSGGGGGDDGGSWWSGGGGSSSSGDGVVVVGGSSSLLSSSSSSLSSLSGGGVVVVVVVVVVVVVVVVVVVVVVVVVVVSSSSSSSSSLLSSSSLSSLLSLLW",
    "SGGSSGSSSLSSGSSSSSLSSSGDDDGGGSSSSSSSLLSSSGGGGGGSSGGLLLWGDDDDGGGDDDDDDDDDDWSSSSSGGGGGGGGGGGDDDDDSSLLDDDDDDDDDDDGGGGSGDDDDDDDDDDDDDDDDDDDDDDDDDSGGGDDVGGSSSSSGDDDGGVVGDVSSVGGGGVVSSSSVGGDVVVSGGLLSSSSLSSSSLSDDBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBDDSLSLLSLSSLLSLLW",
    "SGGSSGSSSLSSGSSSSSLSSSGDDDGGGSSSSSSSLLSSSGGGGGGSSGGLLLWGDDDDGGGDDDDDDDDDDWSSSSSGGGGGGGGGGGDDDDDSSLLDDDDDDDDDDDGGGGSGDDDDDDDDDDDDDDDDDDDDDDDDDSGGGDDVGGSSSSSGDDDGGVVGDVSSVGGGGVVSSSSVGGDVVVSGGLLSSSSLSSSSLSDDBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBDDSLSLLSLSSLLSLLW",
    "GDDGSSLLSSSSSSSSSSLLSSLSGGSLSDDGGGGSLLSSSLSSGSSDDDGSSSGGGGLLSWWGDDDDDDDDDSLLLGDGGGGGGGGGGGDDDDDSSSSSDDDDDDDDDDGSSSSDDDDDDDDDDDDDDDDDDDDDDDDDGSGGGDGVDDDGGGGSGGGDDVVSSVDDDDGGDDVVVVVVVVGDVVVDDLLSSSSSSSSSWSDDBVVVVBBBBBVVVVVVVVVVBBBVVVVVBBBBBVVVVDDSLLSLSSLLSLLW",
    "GGGGSSSSSSSSSSSGGSSSSSSSSSSSSSSSSSSLSLSSGLSSGGGGGSSSLLSLWWWLLSSSDDDDDDDDDDLLSDDDDGGGGGGGGGDDDDDSSSSSGDDDDDDDDDDSSSSDDDDDDDDDDDDDDDDDDDDDDDGGGGGVVGGGDDDDDDGGGDDDDDDDVGDDDDGGDDDGGDDDGGVDBBBDDLLLSSSSSSSSLSVVDVBBBBBBVVVVBBBBBVVVVVVVVVVVVVVVBVBVVDDWSSSLSSLLSLLW",
    "SSSGSSSSSSSSSSSSSGGGGGSLLLSGGSSSSGGGGGSSSSSSSGSSSLLLLLGSWWWLSSSSGDDDDDDDDDGGSDDDDDDGGGGGGGDDGDDGSSSSGDDDDDDDDDGSSSGDDDDDDDDDDDDDDDDDDDDDDGGGGDGGGVGDVVGDDDDDDDDDDDDDDDDDDDGGGDDGGDGVGGGVVVGVGSSLSSSSSLSSSLSSVBBVVVVVVVVVVVVVVVVVBVVVVBBBBBBBVVVVVDDLSSSLSSLLSLLW",
    "SSSSGGSSSSSSSSSSSGGGSSLSLLSGGGGGGGGGGDGGGSSSSSWSSSSSSSGGWWWWWSSSGGGDDDDDDDDDGGDDDDDDDDGGDDDGGDDDSSSSSGDDDDDDDDGSSSGDDDDDDDDDDDDDDDDDDDGGSGDDGDDDDDDDDDGVGGGDGVVGVGGGGGGGDGGGGDVGGGGSGGDGVVGGSSSLSSSSSSSSSLLLSVBBBBVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVDDWLLSLSSLLSLLW",
    "SSSSGGSSSSSSSSSSSGGGSSLSLLSGGGGGGGGGGDGGGSSSSSWSSSSSSSGGWWWWWSSSGGGDDDDDDDDDGGDDDDDDDDGGDDDGGDDDSSSSSGDDDDDDDDGSSSGDDDDDDDDDDDDDDDDDDDGGSGDDGDDDDDDDDDGVGGGDGVVGVGGGGGGGDGGGGDVGGGGSGGDGVVGGSSSLSSSSSSSSSLLLSVBBBBVBBBVVVVVVVVVVVVVVVVVVVVVVVVVVVDDWLLSLSSLLSLLW",
    "SSSSGGSSSSSSSSLLLSSSWWSGSSWGGSSSGDDGDDVVGGSSSGSGGGGGGGGGWWWLWLLSGDDDDDDDDDDDDSGDDDDDDDDDDDGDDGGDSSSSSSDDDDGGGGGSSSDDDDDDDDDGGGGGGGGGGDGGGGGGSGGVVDDDGGVVGGGVGGGGGSSSGGGGSGGGGGGGGGGGGGGGGGGDGSSLSSSSLSSSSSSSLLVDDBVVBBVVBBDDDDDDDDDDDDDDDDDDDDDDDDDWSSSLSSLLSLLW",
    "SLLSSGSSLSSSSSSSSSGGGGGDGGSSSSSGGGGVVDVVDDDDGGGGGDDDDDGGWWWWWSSGDDDDDDDDDDDDDGSDDDDDDDDDDDDDDGGGGSSSSSGGDGDDGGGLLSDDDDDDDDDGGGGGGGGGGGGGGGGGVGSWWSDGGGGDGGSSGDDDGGGGGGGGGGGGSSGDDSSSSSGGSSSGSSSSSSSSLSSSLSSSSLSVVBBBVVBBVVBDDDDDDDDDDDDDDDDDDDDDDDDSLLSLSSLLSLLW",
    "SSSGSSSSSSGGGGSGGGGGGGVGDDGSSGGDDGGVVDDDBVGGDGDGGGGVGGGDWWLSSGGGDDDDDDDDDDDDDDSGGDDDDDDDDDDDDDDGGGGSSSSSGDDDGGGSSGDDDDDDDDVVVGGGSSSGGSGGGSGGSSSSSSSSSSGGSSSGSSSGGGGGSGGGGGGGSSSGGGLWSSGSGGGGSLLSSSSSSSSSSSSSSSLWWSDBVVBVBBVVSWWWWWWWWWWWWWWWWWLLLLSSLLSLLLLLSLLW",
    "SSSGSSSSSSGGGGSGGGGGGGVGDDGSSGGDDGGVVDDDBVGGDGDGGGGVGGGDWWLSSGGGDDDDDDDDDDDDDDSGGDDDDDDDDDDDDDDGGGGSSSSSGDDDGGGSSGDDDDDDDDVVVGGGSSSGGSGGGSGGSSSSSSSSSSGGSSSGSSSGGGGGSGGGGGGGSSSGGGLWSSGSGGGGSLLSSSSSSSSSSSSSSSLWWSDBVVBVBBVVSWWWWWWWWWWWWWWWWWLLLLSSLLSLLLLLSLLW",
    "GGGGGGGGGGGGGGGGGGGDGGDDGGVGGVVVDGGVVVVVVVDDDDGGGGGVDDDGSSSSSGGGGDDDDDDDDDDDDDGSSDDDDDDDDDGGDDDDGDDDGSWWSDGGGGGSSGDDDDDDVVBVSGGGSSSGGGSSLLSSGGSGGGSSSSSSGGGSLLLLLLLLSGDDDDDDGSLLLSGGSSSGGGGDGSSSSSSSSSSSSSSSSSSLLLSVBBVBVVVBBSSWSSSLLSLLSSLLLLLLLSSSSSSLLLLLSLLW",
    "VDDDDGGGGVVVVVVVVDDDGGGDDDDDDGGGGVVVVVVVVDGGVGGDDGGGDDDGSSSSSSSGGDDDDDDDDDDDDDDSSGDDDDDDDDGGDDDGGGGDSSLLLGGGGDSSSDDDDDDGVVBVVGGGSSSSSSSSSSSSDDSSSSGSSSGSWWLWLSSSGDDGSWSSGSGGGGGSSSGGSSSGSSSGGLLSSSSSSSSSSSSSSSSSSLLSBBBVVVBVBBBSLLLSSSSSSSSSSSSSSSSSSSSLLLLLSLLW",
    "DDDVVVBBBVVVVVBVVVBVVVGGGGGGGGGGGGGGGGGGGVVVGGGGGSGGGGGDGGLSSGGGGDDDGDDDDDDDDDDGGSDDDDDDDDDGDDDGDGGGSLLLWSDDDGSGGDDDDDGBBBVBVSSSLLLSSSSSSGGGGSGGGSSLLLSGGGSSSLLLGGGGSSSSLSGGGSGGGSWWSSGGDDGGGLLSSSSSSSSSSSSSSSSSSSSLSSGBBBVVVBBBVLLLLSSSSLSSSSSSSSSSSSSLSSLLSLLW",
    "DVVVVVVVVVDDDDDDDVVVSSGGGGGSSSSSSSSGGGDDGDGGGGGSSSGSSSSDGGSSGGGGGDDDSGDDDDDDDDDGGSDDDDDDDDDGDDDDDGGGGLWWLLDDGGSDDDDDDDDVBBVVVSSGGSSSSSGGSGGGSLSGGGSLSSSLWWGGSLLSSLLGGSLLSGDDDGSGGSLWSSSSGGSGGLLSSSSSSSSSSSSSSSSSSSSSLLSVBBVVBVVBBVVSWSSSSSSSLSSSSSLLSSSLSSSLSLLW",
    "DVVVVVVVVVDDDDDDDVVVSSGGGGGSSSSSSSSGGGDDGDGGGGGSSSGSSSSDGGSSGGGGGDDDSGDDDDDDDDDGGSDDDDDDDDDGDDDDDGGGGLWWLLDDGGSDDDDDDDDVBBVVVSSGGSSSSSGGSGGGSLSGGGSLSSSLWWGGSLLSSLLGGSLLSGDDDGSGGSLWSSSSGGSGGLLSSSSSSSSSSSSSSSSSSSSSLLSVBBVVBVVBBVVSWSSSSSSSLSSSSSLLSSSLSSSLSLLW",
    "GGGGGGGGSVGGGVVVVVVGGGGSSSSGSSSSSSSSSSGGDDDDGSSSSSSSSSLSGGSSGDDGGDDDGSDDDDDDDDDGGSDDDDDDDDDGGDDGGDDGDGWWWWGGDSGDDDDGDDDVBBVVVGGSSSSSLSGGSSSSSSSSSSLSGGGGSSSWLGGGLLLSSLLLSGDDDDDDDDDGGGSLLLSSSLLSLSSSSSSSSSSSSSSSSSSSSSWSVVDVVBBVBBBVSLLLSSLLSSSSSSLLLLLLSSSLSLLW",
    "GDDDGGGGSGSSSSGGGGGGSSSSGGDGSSSSSSSLLWSSGSGGGGSSSGGGGGSSGGSSGGGDGGGDDWDDDGGGDDDDDSGDDDDDDDGGGDDDGDDGGGSSWWGGDDDDDDWGGGBBVVBVVSSSSSSSSSSSLSLLLSSLLLSGSSLSGGGLSGGGSSSLWSSSWGGGGGGDDDDSSSSSSSSSSSSSSSSSSSSSSSSSSSLSSSSSSSSLLLGBVVVVBBBDVSLLSSSSSSSSSSLLLLLLSSSLSLLW",
    "GGGGSGGGSSGGDDDDDDGSLLSLSSSSSGGDGGGSSGGGLLGGDDGGGGSGSSSGGGSSGGGGDGGDDGLLDGGGDDDDDSGDDDDDSSSGGGGDGGGGGGGGWWWWDDDGGWDDDDBBBBVBSLLGGSSSSSSSSSGGGGSLLSSSGGGSSSSSSSSGGSSSLSDDGLWWSSSSSGSLGGDDGGSSSSSSSSSSSSSSSSSSSLSSSLSSLLSSLLWVBBBVVBBVBGSSWLSSSSLLLLSLLLLLSSSLSLLW",
    "GGGGSGGGSSGGDDDDDDGSLLSLSSSSSGGDGGGSSGGGLLGGDDGGGGSGSSSGGGSSGGGGDGGDDGLLDGGGDDDDDSGDDDDDSSSGGGGDGGGGGGGGWWWWDDDGGWDDDDBBBBVBSLLGGSSSSSSSSSGGGGSLLSSSGGGSSSSSSSSGGSSSLSDDGLWWSSSSSGSLGGDDGGSSSSSSSSSSSSSSSSSSSLSSSLSSLLSSLLWVBBBVVBBVBGSSWLSSSSLLLLSLLLLLSSSLSLLW",
    "GLLSSGGGSSSSGDGSSGSSLLSSSSLSSGGGLSSGGGSSGGSSSSGGGDGGGGSSLLSSGGGGDGGGDGWWWSWWGDDDDLGDDDDGSSSGGGGGGGGGGGGGSWWWSDDLLWWSDDBVBBVVSSSSSSSSSGSSGGGGGGSSSSSSSSGGSSGGGSSGSWWSGLSSDDLLWSSGGSLWSSGGSSSGGLLSSSSSSSSSSSSSSSSSSSSSSSSSLLLVBBBVBVVBVDGGSWLLSSLSSSLLSSSLSSLLSLLW",
    "GGGGGGDDSLLLLSSGGGSSLLSSSSSSSSSSGSSSSLSSDGGGGGGSSDGGDDDGSSGSSGGDDDDGDDGGSWSSWWLGGWSDDDDSLLSGGGGGGGGGGGGGGLWWWDGWWWSGDDBBBBVVDGGSLLLSSSSSSSGGGGGSSSSSLLSSSSGGGSSSSSSSSLSSDDDDGLGGGSSSGGDGGGSGGSSSSSSSSSSSSSSSSSSSSSSLSSSLSSVDVVVBVBBVVVDDDGLLSSSSSSLLSSSLSSLLSLLW",
    "GGGDDDGGLSSSSSSDDDGGSSGGSSSSGGGSSSSSSLSSGGGGSSSSSGSSGGDDDDDSSSSGGDDDDDDDDWWWSSWWWLSGDDDSLLSGGGGGGGGGGGGGGGWWWLLWWSSVVVBBBBVVGGGSSSSSSSSSSSSSSSSGGGDGSSGGGGGSGGGSDGGLSGGGSSGGGSSSSSGSSSSSGGSSSSSSLSSSSSSSSSSSSSLSSSSSSSWSVVBVVBBBVVVBVDDDDDWWSSSSSSSSSSSLSSLLSLLW",
    "SLLLSSSSWLGGGSLGGDDGGGDDGGGGGGGGLSSSSGGGGGGGGGSSSLLGDDDGGGGGGSSSGGGGDGGGSWWWLSGSSWSGDDGSSSSSGSSGGSSLLSGGGGLLWWWLLLSSVVBBVVBVVSSSSSSGDGSSWLSSSGSSSSGGGGGGGGDGSSSSGGGGGGGGSSSSSSSWWWGGDDGSSSSWLSSSSSSSSSSSSSSSSLSLLSSLLLSVBBVVVVVVBVVVDDDDGWSSSSSSSSSSSSSLSSLLSLLW",
    "SLLLSSSSWLGGGSLGGDDGGGDDGGGGGGGGLSSSSGGGGGGGGGSSSLLGDDDGGGGGGSSSGGGGDGGGSWWWLSGSSWSGDDGSSSSSGSSGGSSLLSGGGGLLWWWLLLSSVVBBVVBVVSSSSSSGDGSSWLSSSGSSSSGGGGGGGGDGSSSSGGGGGGGGSSSSSSSWWWGGDDGSSSSWLSSSSSSSSSSSSSSSSLSLLSSLLLSVBBVVVVVVBVVVDDDDGWSSSSSSSSSSSSSLSSLLSLLW",
    "SLLLLWLLSLWWSSWWWWGDGGGSSSSSSGGSGDDDGGDDDGGGGSGGGSGGSSSSSSGSGSSSSSSSSSSSGWWWLSSGGLWSGGSSSSSSSSSGDSSWWWLLSWWWWWWWWWWSDDDBVVVBVSSGGGGDDDGGLGDDGSSSSGGGSSSSSSGDGSSSGLLSGLLLGDDDGGGGGGLSDDGSSSSLSSSSSSSSSSSSSSSSSSLSSSLWSSDBVVVBVBBBVVVDDDSSLSLLSSSSSSSSLLSLSSLLSLLW",
    "SSSSSSSSSLSSSSSSSLLLSSLSSSSLLSSDGGGGGGDDGGGGSSGGGSSGSSSSGGDGSSSSGSSSSSGGSWWWWWLSSGSWWWSSSSSSSSSGGSSWWWWWWWWWWWWWWWLSVVBBBBVVVSSSGSSSSSGGGDDDVSGSSSGDGGGGGGSSLLLDDGGSLLWWWSDDDDDDDDGSGGSSSSGGSSSLSSSSSSSSSSSSSSLLLLLVDDBVVVVVVBBBGDDDDLWWSSSSSSSSSSSSLLLLSSLLSLLW",
    "SSSSGSLLSGSSSSLSSSSSLLWSSSSSGGGDGSSSSSDDDDGGLLLSSSGDGGSSSSSSGGGGDSSSSLGGGGWWWWSLLSGGLLLLSSLSSSSSGGGWWWWWWWWWWWWWWWSSSSVVBBBVVLLGDDDGSWGGDGDDDDDGGLLGGGGGGGDGGLLSDDDDGGGGSLWWSGGGGGGDDDGSSSGGGSSSSSSSSSSSSSSSSLSLLLVDVVVVVVVBBVVDDDDDWLSSLSSSSSSSSLSLLLSLSSLLSLLW",
    "SSSSGSLLSGSSSLLSSSSSLLWSSSSSGGGDGSSSSSDDDDGGLLLSSSGDGGSSSSSSGGGGDSSSSLGGGGWWWWSLLSGGLLLLSSLSSSSSGGGWWWWWWWWWWWWWWWSSSSVVBBBVVLLGDDDGSWGGDGDDDDDGGLLGGGGGGGDGGLLSDDDDGGGGSLWWSGGGGGGDDDGSSSGGGSSSSSSSSSSSSSSSSLSLLLVDVVVVVVVBBVVDDDDDWLSSLSSSSSSSSLSLLLSLSSLLSLLW",
    "SSSLGGSSSGSSSSSLLSSSSSLLSSLSGGGGLSSDDGGGGSWWGDDGGSGGGGSSLLSSSSSGSGGSSGSSGGWWWWWSSSSSSSSSLLLSSSSSGGGLWWWWWWWWWWLWWWWWLLVDBBVVVSSGGGGDDSWWSDDDSGGSSGGGSSSLGGSSGSSGGSSSGDDDDGSSSSSSSSLGGGGGSSSGSLLSSSSSSSSSSSSSSSWSSVBVVVVVBBBVVDDDDDDLLSSSSSSSSSSLLLSSLLSLSSLLSLLW",
    "SSSSLSGGGGGGSSLLLSSSSSSSSSSSGSSSSSSSLSSSSSGGDDGSSGGLSSGWGGGGDDDDDGGSSSSSSSWWWWWWWSLSSSSSSSLLLLLSGGGSWWWWWWWWWWWWWWWSGGDVVVVBVGGSSSSSSSSSGDGGGGGSSSGGDDDGGGGGSGGGSSSSSGGGDGSSGGGDDGGGSSSGSSSSSLLSSLLSSSSSSLSSSWSVVBVBBBVVBBVVDDDDGWWLSSSSSSSSLSLLLSSLSSSLSSLLSLLW",
    "SSSSSLSSGGGGGSGGGGSSLLSSGGGGGGGSLSSSSSSSSSGGGGSLLLWSSSSGDDGGSSSGGGGLWSSSSSLLWWWWWWLLSSSSSSSLLLLSGGGSWWWWWWWWWWWWWLGGGGSVBBVVVGGGGGGGLLSSGGGGDDDSSSGSSSGGGGGGGGGDGGGSSSSSSGGGGDDDDDGSGGGGWWGDGSSLSSSSLSSSSSLLWVVBBBVVBBBBVVBDDDDSWLLLLLLLLLLLLLLLLSLSSSSLSSLLSLLW",
    "SSSGGSWWSLSSSSGDDDGGSSLLSSSSSLLGGSSGGGGGSLSSSGSGGGDDDDGDSSSSSLLSSSSSLSSSSSSSWWWWWWLLLLLLSSSSLLLLSSSSLWWWWWWWWWWWWWWWSSVBBBBVVSSSGGGDDSSSSSGGGGGGGGGGSSGSSSGGSSSGGDDGSLSSGDDDGDGGGDGSSSGGGGDGSSSSSLLSSSSSSWWWGBBBBBVBBBBVBBDDDSSSSSSSSSSSSSSSSSSSSLSSSSSLSSLLSLLW",
    "SSSGGSWWSLSSSSGDDDGGSSLLSSSSSLLGGSSGGGGGSLSSSGSGGGDDDDGDSSSSSLLSSSSSLSSSSSSSWWWWWWLLLLLLSSSSLLLLSSSSLWWWWWWWWWWWWWWWSSVBBBBVVSSSGGGDDSSSSSGGGGGGGGGGSSGSSSGGSSSGGDDGSLSSGDDDGDGGGDGSSSGGGGDGSSSSSLLSSSSSSWWWGBBBBBVBBBBVBBDDDSSSSSSSSSSSSSSSSSSSSLSSSSSLSSLLSLLW",
    "SSSSSGGGGLWWSSLGGGGGSSSSSSGGSSSGGSSSSSGGGGGGSSLSSGGDGGGSLLLSLSSSGGGGSSLLSSGGWWWWWWWLLLLLLLLSLLLLSSSSSWWWWWWWWWWWWWWWSSDDVVVVVGGGGSSSGGSSGGSSSSSSSGGSGGGGGGGDGSSLGDDDGGGGGGDDVVGVVGSSSSSGDDDGSSSSSSSSSSSSLLGGDVVVVBBBBBBBBBVVVGGDDDDBBBDDBBDDDDDGGWLSLLSLSSLLSLLW",
    "SSSSSSGGGSGGSSLLLLSSSSSSSSSSSGGGSGGSSSSSGGSSSSSGGGGGSSGGGGGSSSSSGGGGSSGGSSGGLWWWWWWWLLLLLLLLLLLSSSSSSWWWWWWWWWWWWWWSDDDVVVVVVSSSGSSSSGDDDSSSSSSSSSGGGGGGSSSGDGGDGGGDWGDDGSGGGVDDDGGDGGGGGGGGGSSLSSSSSSSSLGDDGVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVGGLSSSSSSSLSLLW",
    "SSSSSSDDGSGGSSGSSGSLLLSSGGSSSGGSSSSSSSSSSGSSGGSSSGGGSSLGDDGSSSSSSSSGGGGGSSSSLWWWWWWWLLLLLLLLLLLSLSSSSWWWWWWWWWWWWWSGSSSVBBVVVSSSGGGSSGGGGDDDGSGSSSLSSSGGGGGSGDDDGGGGSSGGGSSSGGGGGGGGGGSLWWSGGSSSSLLSSSLLSSGGDDDDDDDDDDDDDDDDDDDDDBBBBBBBBBBBBVVGGDDWLLSSSSSLSLLW",
    "LLLSSSGGDDSSSSSSSGSLSSSSSSSSGGGGGSSSSLGGDGSSSSSSSSGGSSWSGGDGSSSSSSSGSSSSSSSSSWWWWWWWWWLLLLWLLLLLLSSSSLWWWWWWWWWWWWWWWWSBBBVVVSSLSGGSSGGGDGGGGDGSSSSSSSSSGGDSSDDGDDDGGSSSGGSSSSSGGGSSSSSSSSGGSSSSSSSSLSLLSLWWDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLSSSSSSSLSLLW",
    "LLLSSSGGDDSSSSSSSGSLSSSSSSSSGGGGGSSSSLGGDGSSSSSSSSGGSSWSGGDGSSSSSSSGSSSSSSSSSWWWWWWWWWLLLLWLLLLLLSSSSLWWWWWWWWWWWWWWWWSBBBVVVSSLSGGSSGGGDGGGGDGSSSSSSSSSGGDSSDDGDDDGGSSSGGSSSSSGGGSSSSSSSSGGSSSSSSSSLSLLSLWWDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDLSSSSSSSLSLLW",
    "GGGSSGSSGDGGSSSSSSSSGGSSSSSSSSSGGSSSSSSSGLSSGDDGGSSSSSSSSSGGGSSSSSSSSSLLGGSSSWWWWWWWWWWLLLWWWWWLWSSSSLWWWWWWWWWWWWWWSSVBVVVBVGGGGSSWWLGGGSSSSGDDDGGSGGGGSSDDDGGGGDDGSGGGSGSSLSSGGGSSSSSGGGGSLSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSGGGGGGGGGGGGGGGGGGGGGGLSSSSSSSLSLLW",
    "GSSSSSSSSGGGSGDSSSSSSSSGSSSSSSSSGSSSGSLLLSSSWSDGGSSSSSSSSSSSSSSGSLLSSSSSSSSSSWWWWWWWWWWLLLWLWWWLLSSSLGWWWWWWWWWWWWWWLLVBVVVBVGGGGLLWWWGGSGGGGDGGGGDDGGDGSSSGGGGGGGGGSGGGSSWWSDSLLSGSSSSSLLSLSSSLSSSSSSLLSSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLWWWWWLSLLSSSSSLSLLW",
    "SSSSSSSSSSGGDDGLLSSSSSSSSSSSSLLSSSSSSSSSSSGGGSSGGGSSSSSSSSSSSSSSSGGLSSSSLLLLSLWWWWWWWWWLLLWLLWWWWSSSLSLLWWWWWWWWWWWWWWSVVVVVVSSSLWWSLWGGSGDDSGDGGDDGSSSSGGGGGSSDDDDGSLGGDGGGDGDDDGDDDDSGGGSGGLLSSSSSSSSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSLLSSSSSSSLLW",
    "SSSSSSSSSSGGDDGLLSSSSSSSSSSSSLLSSSSSSSSSSSGGGSSGGGSSSSSSSSSSSSSSSGGLSSSSLLLLSLWWWWWWWWWLLLWLLWWWWSSSLSLLWWWWWWWWWWWWWWSVVVVVVSSSLWWSLWGGSGDDSGDGGDDGSSSSGGGGGSSDDDDGSLGGDGGGDGDDDGDDDDSGGGSGGLLSSSSSSSSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLSLLSSSSSSSLLW",
    "GSSSLSSSSSSSSSWGGSSSSSLSSSGGSLLSLLLSSLSSSGDDDSLSSSGGGGSSSSLSGSSSSSSLSLSSSSSSSWWWWWWWWWWWLLLWWWWWWSSSLLLLWWWWWWWWWWWWWWSVBBVVVSSSWLLLWSDDDGDDDDDDDDDGDDDDDDDDGGGDDDDDDDDDDDDDDDVDDDDDDDDGGGDGSLSSSSSSLSSSSSSSSSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSLLLSSLSSSSSSSSSLLW",
    "SSSSSSSSSLSSWSSGGSSSSSSSSSGGGSSSSSSSGLLLGDGGSSSWWSSGGGLSGGSGGGGSLWWLSSSSGSSSSLWWWWWWWWWWLLLWWWWWWLLSSSLLWWWWWWWWWWWWWWWVBBVBVSSLWWWSSGDDDGGGDGGSSSSGGGGGGGGGGGGDGGGGGSSSSGGGDDDVVSSVDDDDDDDDGLLSSSSSSSSSSSLLLLSSSGGGGGGGGGGGSSSSSSSSSSSSSSSSSSSSSLSSSSSSSSSSSLLW",
    "SSSSSSLLSSSSSSSLLSGSSSSSSSLSSSSGSSSSGSLLSDGGGGSSSGSLSSLSSSWSGSSLLLLSGDSSSLLLSSWWWWWWWWWWLLLLWWWWWLLSSGSSLWWWWWWWWWWWWWWSDDVVVSSSSSSSGSGGSSSSSSWSSSSWWWSGGGSSGSSGSGGSWGGGGGGGDDDDDDDVVVDGGGDGSSSSSSSSSSSSSSLLSVVBBBBBBBBBBBBBBBBBBBBBBBBBBBBBDVDGGLWSLLSSSSSSSLLW",
    "SLLLSSSSSSSSSSSSSGGSSSSSSSSLSSSSSSSLSSSSSLSSGGSGGGSSSSSSLLWWGGGDGLLSGDGGSSLLLSWWWWWWWWWWWWLLLWWWWLLLLSSSLWWWWWWWWWWWWWWSGGBBVVVGGSSSGSGGGSLLSSLSSGGGGGDGSSSGSGGDDGGSGGGGGDDDDDDDDDDSSSVWGGGSLSSLSSSSSLSSSLSSGBBBBBVBBBBBBBBBBBBBBBBVVBBBBBBBVVBGGDGSSSSSSSSSSLLW",
    "SLLLSSSSSSSSSSSSSGGSSSSSSSSLSSSSSSSLSSSSSLSSGGSGGGSSSSSSLLWWGGGDGLLSGDGGSSLLLSWWWWWWWWWWWWLLLWWWWLLLLSSSLWWWWWWWWWWWWWWSGGBBVVVGGSSSGSGGGSLLSSLSSGGGGGDGSSSGSGGDDGGSGGGGGDDDDDDDDDDSSSVWGGGSLSSLSSSSSLSSSLSSGBBBBBVBBBBBBBBBBBBBBBBVVBBBBBBBVVBGGDGSSSSSSSSSSLLW",
    "SSSSSSSSSSSSSSSSSSSLSSSSSSSSSSSGGGGSLLGGGSSSSLSSSLLSWWLSSSSLSSSGSLLLLWLLSSWWSGLWWWWWWWWWWWLLWWWWWLLLLWLLLWWWWWWWWWWWWWWLGGBVVBBGGSSSGLSSGGSSSSGSSSGGGGDDSSSGSLLSGGGGSWLLSSGGGSDDDDDDGGGGSSLDGLLSSSSSSLSSLSGGDVVVVVBBBBVVVVVVVVVVVBBBBBBBBBVVVBVVVDDWSSSSSSSSSLLW",
    "SLLSSSSSSLSSLSSLLSSLLLSSSSSSLLLSSSSLGSSSSSSSSSSLLSLLSSLSSSSGSSSSSLLSSLSSWSLLSGSWWWWWWWWWWWLLLLLWWWWLSSLLSWWWWWWWWWWWWWWWGGDBVVVDGGGSSSGGGDGGSSSSSGGSGGGGGGDSSSSSSSSSSSSSSGSSWLSDDDGDGGDDLLWGGLLSSSSSSSSSLSDDVVBBBBVVVVBVBBBBBBBBBBBBBBBBBBBBBBVVVDDLSSSLSSSSSLLW",
    "GSSSSSSSSLSSSSSLLLSLSSSSLLSSSSSSLSSSSSSSSLLLSSSSSSSLLLSLLLGGGSSLLWWLSSSSLSSSSGSWWWWWWWWWWWWLLWWWWWWLSWSSGSWWWWWWWWWWWWWWWWGDVBBBBVVSGDDDSSGGGSSSSSGGSSGDGGGSSGGGGLLSSSSSSGSSSLSDDDSGDDDGSSLLSSSSSSSSSSSSLVBBVVBBBVVVVVVVVVVVBBBBVVVVVVVVVVVVVVVVVDDWSSSSSSSSSLLW",
    "GSSSSSSSSLSSSSSLLLSLSSSSLLSSSSSSLSSSSSSSSLLLSSSSSSSLLLSLLLGGGSSLLWWLSSSSLSSSSGSWWWWWWWWWWWWLLWWWWWWLSWSSGSWWWWWWWWWWWWWWWWGDVBBBBVVSGDDDSSGGGSSSSSGGSSGDGGGSSGGGGLLSSSSSSGSSSLSDDDSGDDDGSSLLSSSSSSSSSSSSLVBBVVBBBVVVVVVVVVVVBBBBVVVVVVVVVVVVVVVVVDDWSSSSSSSSSLLW",
    "DGGLSSLLLSSSSSSSSLSSSSSSSSLSSSSSSLLLLSSSSLSSSSSSSLSSSSSSSSSSSSSLLLLSSSSSLLSSSSSWWWWWWWWWWWWWWWWWWWWSSSLLSSWWWWWLLWWWWWLLWWLGVVVBBVVLGDGGGSLLSGGGGSSSSSGDGGGDGGGGGSSLSSSSSSSSSSSGGDSSGGDDGGSLLSSSSSSSSSSSLVBBVBVBBDDDDDDDDDDBVVVBDDDDDDDDDDDDDDDDDDDWSSSSSSSSSLLW",
    "SGGSSLLLLSSSSSLSSLLGSSLLSSLSSLLLSLLSSSLLLSSSSSSSSSSSSSSSSSSSSSSSLSSGSSSSSLSSSLSLLWWWWWWWWWWWWWWWWWWSGSLLLLWWWLWWWWWWWWWWLLGVBVVVVBBSSSWWSSLLSSSGGSSGSSSSGGDDGSSGSSSGSSSSSGGGGGSLLGGDGGGGSSLLSSSSLLLSSSSSLVBBVVBDDDDDDDDDDDDBVVVDDDDDDDDDDDDDDDDDDDGLSSSSSSSSSLLW",
    "SSSSLGGGSLSSSSSSSLLSSSSSSSSSSSSSSSSSSSLLSSSSSSLSSSSSLLLSSSSSSSSSLSSSSSSSSLSSSSSLLWWWWWWWWWWWWWWWWWWSSSLLSSSSWWWWWWWWWWLGGGGDBVVVVBBVSGSSSLSSGGSLLSSSSSSSGGSGGGGGSSSGGGSSLSGGGGGGGSGGGGSLSSSLSSSSSSSSSSSSLVBBVVDDDDSLWWLWWWSVBVVDDLLLSSSSSSSSSSSSSSSLSSSSSSSSSLLW",
    "SGGSWDDDGSSSLSSSSSSSSSSLSSSSLWWSSSSSSLSSLSSSSLSSSSSLLLSSSSSSSSSSLLLSLSSSSLSSSSSWWWWWWWWWWWWWWWWWWWWLLLSSSGGGLWWLLWWWWWLGDDDGVVVBVBBVSGGGSSGGGGGSSSSGGGSSSSSLGDDGGSSSSSSSSGSSLSSGGGDGSSWSDDDSSSSSLSSSSSSSLVBBVVDDDSLSSSLSLLSVVVVDDLLLLLLLLLLLLSLLLLLSSSSSSSSSSLLW",
    "SGGSWDDDGSSSLSSSSSSSSSSLSSSSLWWSSSSSSLSSLSSSSLSSSSSLLLSSSSSSSSSSLLLSLSSSSLSSSSSWWWWWWWWWWWWWWWWWWWWLLLSSSGGGLWWLLWWWWWLGDDDGVVVBVBBVSGGGSSGGGGGSSSSGGGSSSSSLGDDGGSSSSSSSSGSSLSSGGGDGSSWSDDDSSSSSLSSSSSSSLVBBVVDDDSLSSSLSLLSVVVVDDLLLLLLLLLLLLSLLLLLSSSSSSSSSSLLW",
    "GGGGGGSSWGGGSSSLLSSSLLSSWWLSSSSSSLLSSSSSWLSSSSSSSSSLSSSSSSSSSSSSSSSSSSSSSSSSLSLWWWWWWWWWWWWWWWWWWWWLLLSSLLGGSWWWWWWWWWWLGGDVVVVVVBBVSGGGGGSSGSLGGDSSGGSWSSWWDDDGGGGSSSSSSSSSLSLLLSSSGGDGGGSLLLLSSSSSSSSSLVBBVVDGGWSSSSSSLLSBVVVDDLLSSSSSSSSSLSSSSSSSLLSSSSSSSLLW",
    "GDDDDGGGGGDDGGSSSSSSLLGDSSWLDDDGGSSLSSSSSLLLSSLLLSSSSSSSSSLLSSSLSSSSSSLLSSSSLSLWWWWWWWWWWWWWWWWWWWWLSSLLLLLLLWWWWWWWWWWWWWSGVVVVVVVDDSWWSGSSGSGGGSSLGGDDDDGGDSSWWSSSSSSSSSSSSSGSSSSLLLGGSSLSSSSSSSSSSSSSLVBBVVDGGLLWWWLLWWSBVVVDDWWLLLLLLLLLLLLLLLSSSSSSSSSSSLLW",
    "WGGGSLSSDGGGLLLLLLLSLLDDGGWLDGGLGGGGGLSSSWLLLSSWWWSSSSSSSSLLLLLLSGGSSSLLLSLLLLLLLWWWWWWWWWWWWWWLLWWWSSSSLSSSSLWWWWWWWWWWWWWWVVVVVVVGDGSSLWSSSLGDDSLSDDDGGGSSSLLLSSSSGSSSSSSSSSGSSSLSLLSLGGSSSSSSSLLSSSSSLGBBVVVVVGVVVVVGVVVBVBBBDGGGGGGGGGGGGGGSSSSLSSSSSSSSSLLW",
    "WGGGSLSSDGGGLLLLLLLSLLDDGGWLDGGLGGGGGLSSSWLLLSSWWWSSSSSSSSLLLLLLSGGSSSLLLSLLLLLLLWWWWWWWWWWWWWWLLWWWSSSSLSSSSLWWWWWWWWWWWWWWVVVVVVVGDGSSLWSSSLGDDSLSDDDGGGSSSLLLSSSSGSSSSSSSSSGSSSLSLLSLGGSSSSSSSLLSSSSSLGBBVVVVVGVVVVVGVVVBVBBBDGGGGGGGGGGGGGGSSSSLSSSSSSSSSLLW",
    "GDDGWLWWGGGGGLLLLLSSLLSGGGSSWWWLGGGGGSLLLGSSLLSSSGGSWWSSLLLSGSSLSSSLSLLLLLSSSLLLLWWWWWWWWWWWWLLLWWWWSSSSSSSSSSWWWWWWWWWWWWWWGDDDVVVGGDGGGGSSLLSGGGSLGGSLGGDGGGGGGGGSSGGGSSSSSSSSSSGSSSLLSSLLSSSLSSSSSSLLLGBBVVVVVBBBBBBBBBBBVVVVVBBBBBBBBBBBBBDVVLLSSSSSSSSSSLLW",
    "SGGGWLLLLLSSGGLWWLSSLLWLSSGDGSSLSLLWSWWWSDDDLWGDDDGSSSSSSSLLLLLLLLLLSSSSSLLLSSLLLWWWWWWWWWWWWLLLWWWWLSSSLLLLSSWWWWWWWWWWLLSGGGGSVGGSSGSSGDSSSSLSSSSGSSLLGGGGGSSSSSSGGGGGSSSSSSSGGGSSGGSSLLLSSLLLSSSSLSSSLSGGBVVVVVVVBBBVVVBBBBBBBVVVVVVVVVVVVVVBBDGLSSSSSSSSSLLW",
    "LGGDLLSSSLLLGGGSSLLLLLLSLLLSGDDGGLLWLLLLLDDDSWSGGWWGDDDDGGSLLLLSLLLLSSLLLLLLLLLWWWWWWWWWWWWWWLLWWWWWLSSSLSSSLSWWWWWWLLWWLLSLSGGWWGGGWSDDSSSSSSSSSLSGSSSSSSGGSLLLLGGSGGSSLSSSSSSSSDGLSSGGSSLGSSSSSLLSLSSSLLGGBBVVVBBVVVVBBBBBBVVVVVVBBBVVVVBBVVVVVDGWSSSSSSSSSLLW",
    "LGGGLSLLSSLLGSSDDGSSSSLLLLSLSWWGGSSLLLWWWSGGGGGLLWLGGGSSSSLSSSSSLWWLLSSSLSLLLSSLLWWWWWWWWWWWWWWWWWWWLSSSSGSSSSLWWWWWLLLLLLWWLLLWSDDGWLGGGSSSSSSLLLSSSSSSLLLSSGGGGDDGSGSSSSLLSSLGGGSGGGLGGGSSSLLSSSSSSSSSSLSSVDVVVVVBVVVVVVVBBBBVVVVVVVVVVVVVVVBVVDGLSSSSSSSSSLLW",
    "LGGGLSLLSSLLGSSDDGSSSSLLLLSLSWWGGSSLLLWWWSGGGGGLLWLGGGSSSSLSSSSSLWWLLSSSLSLLLSSLLWWWWWWWWWWWWWWWWWWWLSSSSGSSSSLWWWWWLLLLLLWWLLLWSDDGWLGGGSSSSSSLLLSSSSSSLLLSSGGGGDDGSGSSSSLLSSLGGGSGGGLGGGSSSLLSSSSSSSSSSLSSVDVVVVVBVVVVVVVBBBBVVVVVVVVVVVVVVVBVVDGLSSSSSSSSSLLW",
    "GGGSLLLLLSSSSWLGGSSSSSSSSSSLSSSGSLLSLLLLLWLLSGDDDGLLWWWWLLWLWSSSSLLSSLLLLLLLLSSLLWWWWWWWWWWWWWWWWWWWWSSSSSSSSSSWWWWWWWWLLLLLWWWSGDDGLLSSGGSSSSSSSGGSSSSGDDGSSSSSGDDGLSSSSSGGSSSGGSSGSSSSSSSGGLLSLLLSSLSSSLLLLGDDDVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVGGDGLSSSSSSSSSLLW",
    "DDDDGLLLLGDDGGSGGSSSSSLSSSSLSSSSSSSSLLLLLLLLLLLSSGDDSSLWLLLLWWWSGSSSLWSSWSGGSLLLLWWWWWWWWWWWWWWWWLLWWSSSSLSSSSSLLWWWWWWWWWLLLSSDVVVDSSSSSSSSSSGGGSSGSSGDDDDDDGGGSSSSSGSSSGGGGSGGGGGGGGDSSSSGGLLSSSSLSSSSSSSSLWGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGWSSSSSSSSSLLW",
    "WSSDDSSSWWLLDDLSSGGGDDGSLLSSSSSSGGGGSSSSLSSSLSLLLLGGSSSSSSSSGSSSSLLSSLLLLGGGGLLSSWWWWWWWWWWWWWWWWLLLWLSSSLLLSSSSSWWWWWWWWWSGGVVVVVVGDGSSSSGGGGGSSSSGGGGSSSSSSGGDGGGSSGGGGSLLSGSGGDDGGGDGSSSGGLLLLLLLSSSSSSSSSLLSSGDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDGLSSSSSSSSSLLW",
    "SLLGSLGGGGSSGDGLLSGSGGGGGGGSSSSSSSSGSSSSSSSSSSLGGGSSWWSSGGGSSGGGGSSSSLWWLWSSGSWLLLWWWWWWWWWWWWWLWLLLWLSSSLLLSSSLLWWWWWWWLLGGGVVVVVVVGSSSGDDDSSGSSSSGGGGGSSSWLSSDDDDGSSSSSGGGSGGGGDGSGGGGGGDGSLLSSSSSLSSSSSSSSSLLLLWWWWWWWWWWWWWWWWWWLLLLLLLLLWLWWSSSSSSSSSSSSLLW",
    "SLLGSLGGGGSSGDGLLSGSGGGGGGGSSSSSSSSGSSSSSSSSSSLGGGSSWWSSGGGSSGGGGSSSSLWWLWSSGSWLLLWWWWWWWWWWWWWLWLLLWLSSSLLLSSSLLWWWWWWWLLGGGVVVVVVVGSSSGDDDSSGSSSSGGGGGSSSWLSSDDDDGSSSSSGGGSGGGGDGSGGGGGGDGSLLSSSSSLSSSSSSSSSLLLLWWWWWWWWWWWWWWWWWWLLLLLLLLLWLWWSSSSSSSSSSSSLLW",
    "DDDDVWGGDDDDGDDDDDDDGGDGSSSLSSSSSSSSSSSSSGWWSSLSSLSGSSSSSSSLLSSSLGGDSLLLSLSSSWLLLLWWWWWWWWWWWWWLLLLWWLSSSSSSSSSSSWWWWWWWSSGGGVVVVVVVSLSSSGDDSSSGGGSSSSSLSSSGGSSGDGGGGGGGSGDDGSSSSSGGGGGGSSGGSLLSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLSSSSSSSSSSSSSSSSW",
    "VDDDDGDDDDVVVVDDDDDDDDDDGGSLSGGGSSSSSSSSGSLLLSSSSSSGGGSSLLSSSSSSLLLSLLSSLLSSSSSLLWWWWWWWWWWLLLLLLWWWWLSSGSLLLSGGGWWWWWWWWWSGVVVVVVVVSSSSSSSSSGGGGGSSGGSSSSGGSSSGDDDGSDDDGGSSSGGGGGGSSSGDSSGSSSSLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSW",
    "VDDDDDDDDDDDVVGDDDGGGGDDDDGSSSSGSSSSSGGGSGGGSDDDDGSSSSLLSSSSSLLSSLLLGSSSSSLLSSLLLSLWWWWWWWWWLWWWWWWWWLLLGLWWSGGGGSWWWWWWWWWGVVVVVVVVVGSSLGSSSSSSSSSGGGSGGGSSGGGDGSSSSGGGGGGGSSSSSGGGSSGGGGGLLSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLW",
    "VDDDDDDDDDDDVVGDDDGGGGDDDDGSSSSGSSSSSGGGSGGGSDDDDGSSSSLLSSSSSLLSSLLLGSSSSSLLSSLLLSLWWWWWWWWWLWWWWWWWWLLLGLWWSGGGGSWWWWWWWWWGVVVVVVVVVGSSLGSSSSSSSSSGGGSGGGSSGGGDGSSSSGGGGGGGSSSSSGGGSSGGGGGLLSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLW",
    "DDDDDVSSSVDDGVVDDDGGGGDDDDGGSLLSSSSSSGDDSSDDDDDDDGWSSSSLSSGSSSSLSSSSSGGGSSLLWWWLLSLWWWWWWWWWWWWWWWWLLLWWGLSSDGSSSSWWWWWWWWWSGVVVVVVVGDGGWSSSSSSSSSSSSSGGSSSSDGGSGSSLSDGGWLSSGGGGGSSSGGGGDDDGSLLSSSSLLLSSSLSSSSSSSSSSSSSLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSLLW",
    "GDDDDDGGGDGGGGGDDGGGVVVGGGDGGGGSGGGGGWSSGGDDGSSDDDSDGGSSSSGSSSSSGGGSWDDDDGGGGGDDDGGLWWWWWWWWWWWWWWWLWWLLSGGGSDGSSLWWWWWWWWWWGGGGVVVVGGSSSSSSGGSGGGGSWWGGGGLSSGGGGSSGSSSSSSSSSSGGGGGSGGGSDDDDGWWLLLLSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSW",
    "GSSGGGDDGSGGDDGGGGGDGGDGGGDDDDDGDDDDDSLLSGDDGGSSSGDDGGLGGGGDDGGSSDDGWDDDDDDDDGGGGSSWWWWWWWWWWWWLLLLLLLLLWSLLLSSGGSLWWWWWWWWWWGGGGVVVGLSSGGGGGGSLLSGSWWLSGGSSSSSSSSSLWSSSSGSSSGSSSSGDSSSGDDGGSLLSSLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLSSLLLLLLLLLLLLLLLLSSSSSSLSSSSSLLW",
    "GGGGGGDDDGGGDDGGGDDDDDDGGGGDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDDDDDDDDSSSGGDDDSSGGGSSSSSGGLLWWWWWWWLLLLLLLLLSSSSSSSSSSSSSWWWWWWWWWWLLGDDDDDGGGGGGGSGSSSGDDGGSSGGSSGSSGSSSGGSLLSGSSSGSGGGGDGGSDGGGGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSW",
    "GGGGGGDDDGGGDDGGGDDDDDDGGGGDDDDDDDDDDDDDDDDDDDDDDDGDDDDDDDDDDDDDSSSGGDDDSSGGGSSSSSGGLLWWWWWWWLLLLLLLLLSSSSSSSSSSSSSWWWWWWWWWWLLGDDDDDGGGGGGGSGSSSGDDGGSSGGSSGSSGSSSGGSLLSGSSSGSGGGGDGGSDGGGGSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSW",
    "WLLWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWLLWWWLLLWWWWWWWWWWWWWWWWWWWWWWWWWWWWLWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWLWLWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW"
], { D: "#2d4b86", S: "#cccccc", G: "#aaaaaa", V: "#7979d2", L: "#dddddd", B: "#406bbf", W: "#eeeeee" }); /* Nour El Ain card: movdy2's own 256x256 bead pattern, every bead one pixel */
var TEX_PROP_DODO = makeSpriteTex([
    "..............BB....",
    "............BBBBBB..",
    "...........BBBBBBBB.",
    "...........BBBBBBBB.",
    "...........BBBBBBbbb",
    "......ddddddddKdddOO",
    "wwwwdddddddddddddOOO",
    "wwwdddddddddddddd.OO",
    ".wwwdwwwwwddddd....O",
    "..dddwwwwwddddd.....",
    "...dddwwwddddd......",
    "....ddddddddd.......",
    "......O...O.........",
    "......O...O.........",
    "....OOOO.OOOO.......",
], { d: "#8d99ae", w: "#6e7b8f", B: "#1793D1", b: "#0d6ea8", O: "#e8a33d", K: "#14181d" }); /* the dodo + blue cap as pixel art, no card background */
var TEX_PROP_CODE = makePickupTex("</>", "#14301e");
var TEX_PROP_ARCH = makeSpriteTex([
    "......BB......",
    ".....BBBB.....",
    ".....BBBB.....",
    "....BBBBBB....",
    "....BB..BB....",
    "...BBB..BBB...",
    "...BB....BB...",
    "...BB....BB...",
    "..BBBBBBBBBB..",
    "..BB......BB..",
    "..BB......BB..",
    ".BBB......BBB.",
    ".BBB......BBB.",
    ".BBB......BBB."
], { B: "#1793D1" }); /* the original Arch Linux logo as pixel art, no background */
var TEX_PROP_ARCHCARD = makeSpriteTex([
    "....KKKKKK....",
    "..KKKKKKKKKK..",
    ".KKKKKKKKKKKK.",
    ".KKWWKKKKWWK..",
    ".KWKKKKKKKKWK.",
    "KOKWKKKKKKWKO.",
    ".KKKOOOOOKKK..",
    "..KKWWWWWWKK..",
    ".KWWWWWWWWWWK.",
    ".KWWWWWWWWWWK.",
    ".KWWWWWWWWWWK.",
    "..KWWWWWWWWK..",
    "..KKKKKKKKKK..",
    ".OOOKKKKKKOOO."
], { K: "#14181d", W: "#f2f2f2", O: "#f39c12" }); /* Tux the penguin as pixel art, no card background — Linux HQ only */
var TEX_PROP_STOVE = makeSpriteTex([
    "....KKKK....",
    "...KKKKKK...",
    "..KKGGGGKK..",
    "..KDDDDDDK..",
    "..KDKFFKDK..",
    "..KDDDDDDK..",
    "..KDDDDDDK..",
    "..KKGGGGKK..",
    "...KKKKKK...",
    "..KKKKKKKK..",
    "..KGGGGGGK..",
    "...KKKKKK...",
], { K: "#1c1a1e", G: "#8a6d1f", D: "#0d0d10", F: "#ff8a1c" });
var TEX_PROP_TIPPED_THRONE = makeSpriteTex([
    "GG..........",
    ".GG.........",
    ".GRRG.......",
    "..GRRRG.....",
    "...GRRRRG...",
    "....GRRRG...",
    ".....GGGG...",
    "...G.KK.G...",
    "..G..KK..G..",
    ".G...KK...G.",
], { G: "#b08d2f", R: "#a32733", K: "#2a1c12" });
var TEX_PROP_CUSHION = makeSpriteTex([
    "..RRRRRRRR..",
    ".RrRRRRRRrR.",
    "RRrRrRRrRrRR",
    "RRRRRRRRRRRR",
    ".RrRRRRRRrR.",
    "..RRRRRRRR..",
], { R: "#8e2432", r: "#c65b68" });
var TEX_PROP_SWORD = makeSpriteTex([
    ".....GG.....",
    ".....WW.....",
    ".....WW.....",
    ".....WW.....",
    ".....WW.....",
    ".....WW.....",
    "..GGGGGGGG..",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    "....KGGK....",
], { G: "#c9a44a", W: "#cfd3d9", K: "#2a1c12" });
var TEX_PROP_PORTAL = makeSpriteTex([
    ".DDDDDDDDDD.",
    "DGGGGGGGGGGD",
    "DG........GD",
    "DG.RRRRRR.GD",
    "DG.RGRRRR.GD",
    "DG.RRRRRR.GD",
    "DG..RRRR..GD",
    "DG.RGRRRR.GD",
    "DG.RRRRRR.GD",
    "DG........GD",
    "DGGGGGGGGGGD",
    ".DDDDDDDDDD.",
], { D: "#2a1a12", G: "#c9a44a", R: "#a32733" });
var TEX_SHAWARMA = makeSpriteTex([
    "....MMMM....",
    "...MMMMMM...",
    "..MMMMMMMM..",
    "..MRMMRGMM..",
    ".WWWWWWWWWW.",
    ".WWSWWSSWWW.",
    "..WWWWWWWW..",
    "..WWwWWwWW..",
    "...WWWWWW...",
    "...WWwwWW...",
    "....WWWW....",
    "....WwwW....",
], { M: "#7a3b22", R: "#d63a2a", G: "#57a639", W: "#e8d8a8", w: "#cbb37a", S: "#fff6e0" });
var deptProps = [
  { x: 1.5, y: 6.5, tex: TEX_PROP_PAD, hScale: 0.6 },
  { x: 4.5, y: 4.5, tex: TEX_PROP_ROCKET, hScale: 0.65 },
  { x: 8.5, y: 1.5, tex: TEX_PROP_ATOM, hScale: 0.6 },
  { x: 5.5, y: 6.5, tex: TEX_PROP_BOARD, hScale: 0.65 },
  { x: 14.5, y: 1.5, tex: TEX_PROP_CODE, hScale: 0.6 },
  { x: 1.5, y: 11.5, tex: TEX_PROP_CHIP, hScale: 0.6 },
  { x: 9.5, y: 14.5, tex: TEX_PROP_FLAG, hScale: 0.7 },
  { x: 6.5, y: 14.5, tex: TEX_PROP_PC, hScale: 0.6 },
  { x: 8.5, y: 8.5, tex: TEX_PROP_ARCHCARD, hScale: 0.78 },
  { x: 6.5, y: 9.5, tex: TEX_PROP_ARCH, hScale: 0.6 },
  { x: 1.5, y: 2.5, tex: TEX_PROP_ROBLOX, hScale: 0.75 },
  { x: 4.5, y: 13.5, tex: TEX_PROP_SAP1, hScale: 0.9 },
  { x: 14.5, y: 9.5, tex: TEX_PROP_PC, hScale: 0.6 },
  { x: 11.5, y: 11.5, tex: TEX_PROP_TOOLS, hScale: 0.6 },
  { x: 22.5, y: 1.5, tex: TEX_PROP_NOUR, hScale: 0.85 },
  { x: 21.5, y: 3.5, tex: TEX_PROP_DODO, hScale: 0.85 },
  { x: 21.5, y: 7.5, tex: TEX_PROP_STOVE, hScale: 1.15 },
  { x: 21.5, y: 10.5, tex: TEX_PROP_TIPPED_THRONE, hScale: 0.8 },
  { x: 25.5, y: 11.5, tex: TEX_PROP_CUSHION, hScale: 0.45 },
  { x: 25.5, y: 7.5, tex: TEX_PROP_SWORD, hScale: 0.7 },
  { x: 8.5, y: 11.5, tex: TEX_PROP_PORTAL, hScale: 0.95, portal: true }
];

/* ============ Nazi zombie soldiers (patrol -> chase -> attack) ============ */
var enemies = [
  { sx: 4, sy: 1, wp: [[1, 1], [4, 5], [1, 5]] },
  { sx: 9, sy: 2, wp: [[7, 1], [9, 5], [7, 5]] },
  { sx: 13, sy: 1, wp: [[14, 5], [12, 2], [14, 2]] },
  { sx: 1, sy: 13, wp: [[1, 9], [4, 13], [4, 9]] },
  { sx: 6, sy: 8, wp: [[9, 8], [6, 13], [9, 13]] },
  { sx: 14, sy: 10, wp: [[11, 8], [14, 13], [11, 13]] },
  { sx: 23, sy: 8, wp: [[21, 7], [26, 7], [26, 12], [21, 12]] }
].map(function (d) {
  return {
    x: d.sx + 0.5, y: d.sy + 0.5, sx: d.sx, sy: d.sy, wps: d.wp, wpi: 0,
    dirX: 1, dirY: 0, hp: 3, maxHp: 3, baseHp: 3, state: "patrol", lastSeen: 0, nextAttack: 0,
    flashUntil: 0, muzzleUntil: 0, respawnAt: 0, tex: TEX_SOLDIER_A, hScale: 0.72, home: sectorKeyFrom(d.sx + 0.5, d.sy + 0.5)
  };
});
/* the Fuhrer Zombie boss guards the HQ room: bigger, tougher, hits harder */
var bossKilled = false; /* typing nour + Enter after the boss dies opens the secret room */
var finalUnlocked = false; /* all 12 files found: the HQ portal to Ivan opens */
var ivanKilled = false; /* Ivan the Terrible — the FINAL boss */
var shawarmaGot = false;
var shawarma = { x: 22.5, y: 8.5, tex: TEX_SHAWARMA, hScale: 0.55, active: false, taken: true }; /* Ivan's prize: the shawarma sandwich */
var secretBuf = "";
var boss = enemies[4];
boss.boss = true; boss.baseHp = 10; boss.maxHp = 10; boss.hp = 10; boss.hScale = 1.0; boss.tex = TEX_BOSS_A;
/* the Tools guard is a runner: fast, fragile, melee only */
var runner = enemies[5];
runner.runner = true; runner.baseHp = 2; runner.maxHp = 2; runner.hp = 2; runner.tex = TEX_RUNNER_A;
/* Ivan the Terrible guards his chamber (east pocket y6..10): the final boss */
var ivan = enemies[6];
ivan.boss = true; ivan.finalBoss = true; ivan.baseHp = 12; ivan.maxHp = 12; ivan.hp = 12; ivan.hScale = 1.15; ivan.tex = TEX_IVAN_A;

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
    var opts = dirs.filter(function (d) { return openCell(cx + d[0], cy + d[1]) && (!e.home || sectorKeyFrom(cx + d[0] + 0.5, cy + d[1] + 0.5) === e.home); });
    if (opts.length) {
      var nonRev = opts.filter(function (d) { return !(d[0] === -e.dirX && d[1] === -e.dirY); });
      var pool = nonRev.length ? nonRev : opts;
      pool.sort(function (a, b) { return dists[(cy + a[1]) * MW + cx + a[0]] - dists[(cy + b[1]) * MW + cx + b[0]]; });
      var holdAtBorder = !nonRev.length && e.home && openCell(cx + e.dirX, cy + e.dirY) && sectorKeyFrom(cx + e.dirX + 0.5, cy + e.dirY + 0.5) !== e.home;
      if (!holdAtBorder) { e.dirX = pool[0][0]; e.dirY = pool[0][1]; } /* at its own room's door it stands guard instead of leaving */
    }
    if ((e.dirX || e.dirY) && openCell(cx + e.dirX, cy + e.dirY) && (!e.home || sectorKeyFrom(cx + e.dirX + 0.5, cy + e.dirY + 0.5) === e.home)) {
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
  if (shell) shell.classList.toggle("lowhp", playerHp > 0 && playerHp <= 25);
}
function respawnPlayer() {
  var backToBoss = player.x >= 20 && player.y >= 6 && !shawarmaGot; /* died fighting Ivan -> go straight back to the boss (after winning, normal spawn) */
  setHp(100);
  gameOver = false; gameWon = false;
  if (deathScreen) { deathScreen.hidden = true; deathScreen.style.display = ""; }
  if (winScreen) { winScreen.hidden = true; winScreen.style.display = ""; }
  if (backToBoss) teleportToIvan();
  else { player.x = 8.5; player.y = 13.5; player.dirX = 0; player.dirY = -1; player.planeX = 0.66; player.planeY = 0; }
  if (document.pointerLockElement !== canvas) { try { var pr = canvas.requestPointerLock && canvas.requestPointerLock(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
}
function damagePlayer(amount) {
  if (dodoPowers) return; /* permanent once earned in the Dodo Room: infinite health everywhere */
  if (playerHp <= 0) return;
  setHp(playerHp - amount);
  faceHurtUntil = performance.now() + 350;
  damageFlash.classList.add("on");
  setTimeout(function () { damageFlash.classList.remove("on"); }, 180);
  if (playerHp <= 0) {
    score = Math.max(0, score - 200); hudScore.textContent = score;
    gameOver = true;
    if (deathScore) deathScore.textContent = score;
    if (deathKills) deathKills.textContent = kills;
    if (deathFiles) deathFiles.textContent = filesFound + "/" + pickups.length;
    if (deathScreen) { deathScreen.hidden = false; deathScreen.style.display = "flex"; } /* full death screen shows on death */
    if (document.exitPointerLock) document.exitPointerLock(); /* unlock mouse so the RESPAWN button can be clicked */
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
  R(0, 50, 48, 6, "#6e0d0d");
  R(8, 48, 32, 3, "#9B0000");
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
    R(17 + lx, 23, 2, 1, "#2f6df6"); R(29 + lx, 23, 2, 1, "#2f6df6");
  } else {
    R(15, 22, 6, 4, "#f4f0e6"); R(27, 22, 6, 4, "#f4f0e6");
    R(17 + lx, 23 + ly, 3, 3, "#2f6df6"); R(29 + lx, 23 + ly, 3, 3, "#2f6df6");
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
        en.hp = en.maxHp || 3; en.state = "patrol"; en.wpi = 0; en.introDone = false;
        en.dirX = 1; en.dirY = 0; en.tex = en.finalBoss ? TEX_IVAN_A : en.boss ? TEX_BOSS_A : TEX_SOLDIER_A; en.hScale = en.finalBoss ? 1.15 : en.boss ? 1.0 : 0.72;
      }
      continue;
    }
    var dx = player.x - en.x, dy = player.y - en.y;
    var dist = Math.hypot(dx, dy);
    var sees = dist < 9 && hasLOS(en.x, en.y, player.x, player.y);
    /* zombies only hunt what they can see — lose sight and they shamble back to patrol */
    if (sees && en.state !== "chase") { groan(en.boss); if (en.boss && !en.introDone) { en.introDone = true; showToast(en.finalBoss ? "<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> IVAN THE TERRIBLE AWAKENS!" : "<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> THE FÜHRER AWAKENS!"); } }
    en.state = sees ? "chase" : "patrol";
    if (sees) en.lastSeen = now;
    if (!sees && dist < 7 && Math.random() < dt * 0.05) groan(false, 0.04 + 0.09 * (1 - dist / 7)); /* distant zombies groan in the dark */

    if (en.state === "chase") {
      var melee = dist < 1.1;
      var inRange = en.runner ? dist < 1.6 : dist < 7.5;
      if (inRange && now >= en.nextAttack) {
        en.nextAttack = now + (en.finalBoss ? 550 : en.boss ? 650 : en.runner ? 500 : 900);
        var dmg = en.runner ? 10 : melee ? 8 : 6 + (Math.random() * 7 | 0);
        if (en.boss) dmg = Math.round(dmg * 1.7);
        dmg = Math.max(1, Math.round(dmg * DIFFS[currentDiff].dmg));
        damagePlayer(dmg);
        en.muzzleUntil = now + 90;
        if (en.runner) noiseBurst(0.06, 0.2, 800); else noiseBurst(0.07, 0.22, 1500);
      }
      if (dist > 1.25) {
        stepChaser(en, Math.floor(player.x), Math.floor(player.y), en.finalBoss ? 2.0 : en.boss ? 1.65 : en.runner ? 2.6 : 1.9, dt);
      }
    } else {
      var wp = en.wps[en.wpi];
      if (Math.hypot(wp[0] + 0.5 - en.x, wp[1] + 0.5 - en.y) < 0.35) {
        en.wpi = (en.wpi + 1) % en.wps.length;
        wp = en.wps[en.wpi];
      }
      stepChaser(en, wp[0], wp[1], en.runner ? 1.4 : 1.05, dt);
    }

    /* never overlap the player */
    var pd = Math.hypot(player.x - en.x, player.y - en.y);
    if (pd < 0.7 && pd > 0.001) {
      var nnx = en.x - (player.x - en.x) / pd * (0.7 - pd);
      var nny = en.y - (player.y - en.y) / pd * (0.7 - pd);
      if (openCell(Math.floor(nnx), Math.floor(nny)) && (!en.home || sectorKeyFrom(Math.floor(nnx) + 0.5, Math.floor(nny) + 0.5) === en.home)) { en.x = nnx; en.y = nny; }
    }

    if (en.runner) {
      en.tex = now < en.flashUntil ? TEX_RUNNER_HIT : ((((now / 260) | 0) % 2) ? TEX_RUNNER_A : TEX_RUNNER_B);
    } else if (en.finalBoss) {
      en.tex = now < en.flashUntil ? TEX_IVAN_HIT : (now < en.muzzleUntil ? TEX_IVAN_FIRE : ((((now / 340) | 0) % 2) ? TEX_IVAN_A : TEX_IVAN_B));
    } else if (en.boss) {
      en.tex = now < en.flashUntil ? TEX_BOSS_HIT : (now < en.muzzleUntil ? TEX_BOSS_FIRE : ((((now / 340) | 0) % 2) ? TEX_BOSS_A : TEX_BOSS_B));
    } else {
      en.tex = now < en.flashUntil ? TEX_SOLDIER_HIT : (now < en.muzzleUntil ? TEX_SOLDIER_FIRE : ((((now / 340) | 0) % 2) ? TEX_SOLDIER_A : TEX_SOLDIER_B));
    }
  }
}

/* ============ sector panels (rooms = topics) ============ */
var PANELS = {
  GAME: {
    title: "<canvas class='pxico' data-icon='gamepad' width='12' height='8' aria-hidden='true'></canvas> GAME DEV LAB",
    body: "<p><canvas class='pxico' data-icon='gamepad' width='12' height='8' aria-hidden='true'></canvas> <b>Roblox Games (Lua, Roblox Studio)</b> — gameplay systems, UI, events.</p>" +
      "<p><canvas class='pxico' data-icon='person' width='10' height='9' aria-hidden='true'></canvas> <a href=\"https://www.roblox.com/ar/users/981486857/profile\" target=\"_blank\" rel=\"noopener\">My Roblox account ↗</a> · " +
      "<canvas class='pxico' data-icon='people' width='14' height='6' aria-hidden='true'></canvas> <a href=\"https://www.roblox.com/ar/communities/32961154/helal-studio#!/about\" target=\"_blank\" rel=\"noopener\">Helal Studio group ↗</a></p>" +
      "<p><canvas class='pxico' data-icon='target' width='11' height='9' aria-hidden='true'></canvas> <b>Unreal Engine (C++)</b> · <canvas class='pxico' data-icon='cube' width='10' height='7' aria-hidden='true'></canvas> <b>Blender 3D</b> assets · <canvas class='pxico' data-icon='joystick' width='11' height='10' aria-hidden='true'></canvas> Retro mods</p>"
  },
  PHYSICS: {
    title: "<canvas class='pxico' data-icon='flask' width='10' height='10' aria-hidden='true'></canvas> PHYSICS LAB",
    body: "<p><canvas class='pxico' data-icon='telescope' width='12' height='9' aria-hidden='true'></canvas> <b>Physics Optical Assistant</b> — optical physics simulations &amp; calculations: lenses, light behavior, optical systems (C++ on Linux).</p>" +
      "<p><canvas class='pxico' data-icon='chart' width='11' height='8' aria-hidden='true'></canvas> <b><a href=\"https://github.com/movdy2/Sigmos\" target=\"_blank\" rel=\"noopener\">Sigmos ↗</a></b> — math &amp; probability: Normal / Binomial / Custom distributions, ASCII/GUI charts.</p>"
  },
  LANG: {
    title: "<canvas class='pxico' data-icon='bolt' width='9' height='9' aria-hidden='true'></canvas> LANGUAGES VAULT",
    body: "<p><b>C++</b> · <b>Lua</b> · <b>Python</b> · <b>HTML</b> · <b>CSS</b> · <b>JS</b> · <b>C for Embedded</b> · <b>8086 Assembly</b></p>" +
      "<p><canvas class='pxico' data-icon='backpack' width='10' height='11' aria-hidden='true'></canvas> Press <b>I</b> to see every language as an <b>8-bit pixel icon</b> in your Inventory.</p>"
  },
  EMBEDDED: {
    title: "<canvas class='pxico' data-icon='plug' width='10' height='9' aria-hidden='true'></canvas> EMBEDDED BAY",
    body: "<p><canvas class='pxico' data-icon='bread' width='11' height='7' aria-hidden='true'></canvas> <b><a href=\"https://github.com/movdy2/Bakery-Oven-Temperature-Controller\" target=\"_blank\" rel=\"noopener\">Bakery Oven Temperature Controller ↗</a></b> — sensor feedback, control logic, dashboard.</p>" +
      "<p><canvas class='pxico' data-icon='desktop' width='12' height='9' aria-hidden='true'></canvas> <b>SAP-1 Computer</b> — 8-bit computer built from scratch · <canvas class='pxico' data-icon='gear' width='9' height='9' aria-hidden='true'></canvas> <b>8086 Emulator</b> (8086 Assembly) · <canvas class='pxico' data-icon='plug' width='10' height='9' aria-hidden='true'></canvas> ESP32 / Arduino in C for Embedded</p>"
  },
  HQ: {
    title: "<canvas class='pxico' data-icon='penguin' width='10' height='11' aria-hidden='true'></canvas> ARCH LINUX HQ",
    body: "<p>Game dev &amp; CS student. Walk into the other rooms to load their files.</p>" +
      "<p><canvas class='pxico' data-icon='penguin' width='10' height='11' aria-hidden='true'></canvas> <b>IT, Linux, Networks &amp; Bash Scripting</b> — Arch sysadmin, Cisco/Wireshark networking, Bash automation: " +
      "<a href=\"https://github.com/movdy2/movdy2/tree/main/scripts\" target=\"_blank\" rel=\"noopener\">scripts toolkit ↗</a></p>"
  },
  TOOLS: {
    title: "<canvas class='pxico' data-icon='toolbox' width='12' height='8' aria-hidden='true'></canvas> TOOLS ARMORY",
    body: "<p><b>ESP32</b> · <b>Arduino</b> · <b>Obsidian</b> · <b>Flask</b> · <b>Git</b> · <b>Qt</b></p>" +
      "<p>Hardware, dev tools, and notes — everything needed to build the rooms around you.</p>"
  },
  SECRET: {
    title: "<canvas class='pxico' data-icon='dodo' width='12' height='10' aria-hidden='true'></canvas> DODO ROOM",
    body: "<p><canvas class='pxico' data-icon='music' width='11' height='7' aria-hidden='true'></canvas> <b>حبيبي يا نور العين</b></p>" +
      "<p><canvas class='pxico' data-icon='painting' width='12' height='9' aria-hidden='true'></canvas> The album painting hangs here. <canvas class='pxico' data-icon='dodo' width='12' height='10' aria-hidden='true'></canvas> A dodo in a blue cap watches over it.</p>" +
      "<p>Find the way back the same way you came.</p>"
  },
  IVAN: {
    title: "<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> IVAN'S CHAMBER",
    body: "<p><canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> <b>Ivan the Terrible</b> — the final boss, in a chamber from Repin's painting: red diamond wallpaper, overturned throne, blood-red carpet.</p>" +
      "<p>Slay Ivan and the <b>shawarma sandwich</b> is yours. Use the pillars as cover.</p>"
  }
};
var lastSectorKey = "";
function sectorKeyFrom(x, y) {
  if (x >= 20) return y >= 6 ? "IVAN" : "SECRET"; /* east pockets: dodo room / Ivan's chamber */
  var col = x < 5.5 ? 0 : x < 10.5 ? 1 : 2;
  var row = y < 7.5 ? 0 : 1;
  return [["GAME", "PHYSICS", "LANG"], ["EMBEDDED", "HQ", "TOOLS"]][row][col];
}
/* every department has its own style: its color tints its walls + floor */
var SECTOR_TINT = {
  GAME:     { wall: "rgba(150, 60, 200, 0.20)", floor: "rgba(150, 60, 200, 0.10)" },
  PHYSICS:  { wall: "rgba(40, 180, 220, 0.20)", floor: "rgba(40, 180, 220, 0.10)" },
  LANG:     { wall: "rgba(60, 220, 120, 0.18)", floor: "rgba(60, 220, 120, 0.09)" },
  EMBEDDED: { wall: "rgba(240, 160, 40, 0.20)", floor: "rgba(240, 160, 40, 0.10)" },
  HQ:       { wall: "rgba(210, 30, 30, 0.22)",  floor: "rgba(210, 30, 30, 0.11)" },
  TOOLS:    { wall: "rgba(70, 110, 240, 0.20)", floor: "rgba(70, 110, 240, 0.10)" },
  SECRET:  { wall: "rgba(50, 110, 255, 0.28)", floor: "rgba(50, 110, 255, 0.22)" },
  IVAN:    { wall: "rgba(170, 30, 30, 0.30)", floor: "rgba(190, 40, 30, 0.20)" }
};
function updatePanelFor(x, y) {
  var k = sectorKeyFrom(x, y); /* east pockets live east of the map: SECRET / IVAN */
  if (k === lastSectorKey) return;
  lastSectorKey = k;
  panelTitle.innerHTML = PANELS[k].title;
  hydrateIcons(panelTitle);
  panelBody.innerHTML = PANELS[k].body;
  hydrateIcons(panelBody);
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
    g.gain.setValueAtTime(0.12 * masterVol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* optional audio */ }
}
var noiseBuf = null;
function noiseBurst(dur, vol, freq) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (!noiseBuf) {
      noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
      var ch = noiseBuf.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    var f = audioCtx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = freq || 1800;
    var g = audioCtx.createGain();
    var t0 = audioCtx.currentTime;
    g.gain.setValueAtTime(vol * masterVol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(audioCtx.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  } catch (e) { /* optional audio */ }
}
function groan(low, vol) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    var t0 = audioCtx.currentTime;
    var o = audioCtx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(low ? 52 + Math.random() * 10 : 85 + Math.random() * 25, t0);
    o.frequency.exponentialRampToValueAtTime(low ? 36 : 45, t0 + 0.45);
    var f = audioCtx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 420;
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime((vol || 0.16) * masterVol, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
    o.connect(f); f.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + 0.55);
  } catch (e) { /* optional audio */ }
}
var toastTimer = null;
function showToast(text) {
  toast.innerHTML = text;
  hydrateIcons(toast);
  toast.classList.add("on");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.remove("on"); }, 1400);
}
function reload() { reloadUntil = performance.now() + 450; ammo = 30; hudAmmo.textContent = ammo; blip(330, 660, 0.1); }

function shoot() {
  var now = performance.now();
  if (!started || invOpen || gameOver || now - lastShot < 180 || now < reloadUntil) return;
  lastShot = now;
  if (ammo <= 0) { reload(); return; }
  ammo--; hudAmmo.textContent = ammo;
  noiseBurst(0.13, 0.5, 2200);
  faceGrimaceUntil = performance.now() + 200;
  gunRecoil = 1; gunFlashUntil = performance.now() + 60;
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
      hitE.respawnAt = performance.now() + 60000; /* back after 1 minute */
      hitE.tex = hitE.finalBoss ? TEX_IVAN_DEAD : hitE.boss ? TEX_BOSS_DEAD : TEX_SOLDIER_DEAD; hitE.hScale = 0.8;
      kills++; if (hudKills) hudKills.textContent = kills;
      if (hitE.finalBoss) { ivanKilled = true; if (objectiveEl) objectiveEl.textContent = "Ivan down! Grab the shawarma sandwich!";
        if (!shawarmaGot) { shawarma.active = true; shawarma.taken = false; shawarma.x = hitE.x; shawarma.y = hitE.y; } }
      else if (hitE.boss) { bossKilled = true; if (objectiveEl) objectiveEl.textContent = "Boss down! HQ cleared — keep exploring"; }
      score += hitE.finalBoss ? 2000 : hitE.boss ? 750 : 200; hudScore.textContent = score;
      setHp(playerHp + (hitE.boss ? 80 : 30));
      /* killing heals: zombie +30 HP, boss +80 HP */
      showToast(hitE.finalBoss ? "<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> IVAN THE TERRIBLE DOWN! +2000 — THE SHAWARMA SANDWICH IS YOURS!" : hitE.boss ? "<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> FUHRER ZOMBIE BOSS DOWN +800 <canvas class='pxico' data-icon='heart' width='10' height='8' aria-hidden='true'></canvas> +80 HP" : "<canvas class='pxico' data-icon='zombie' width='11' height='9' aria-hidden='true'></canvas> NAZI ZOMBIE DOWN +250 <canvas class='pxico' data-icon='heart' width='10' height='8' aria-hidden='true'></canvas> +30 HP");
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
      setHp(100); /* every file you pick up refills your HP to full */
      showToast("<canvas class='pxico' data-icon='folder' width='11' height='7' aria-hidden='true'></canvas> FOUND: " + p.name + " +250 <canvas class='pxico' data-icon='heart' width='10' height='8' aria-hidden='true'></canvas> HP FULL");
      blip(523, 1046, 0.16);
      if (filesFound === pickups.length && !finalUnlocked) { finalUnlocked = true; if (objectiveEl) objectiveEl.textContent = "A door has opened in HQ...";
        showToast("<canvas class='pxico' data-icon='trophy' width='11' height='9' aria-hidden='true'></canvas> ALL 12 FILES FOUND!");
        setTimeout(function () { if (!gameOver) teleportToIvan(); }, 1600); /* 12 files collected -> teleport to the final boss */
      }
    }
  });
  /* HQ portal to Ivan (appears once all 12 files are found; walk in to re-enter after death) */
  if (finalUnlocked && !ivanKilled && Math.hypot(8.5 - player.x, 11.5 - player.y) < 0.9) teleportToIvan();
  /* the shawarma sandwich Ivan drops */
  if (shawarma.active && !shawarma.taken && Math.hypot(shawarma.x - player.x, shawarma.y - player.y) < 1.15) {
    shawarma.taken = true; shawarmaGot = true;
    score += 1000; hudScore.textContent = score;
    setHp(100);
    showToast("<canvas class='pxico' data-icon='trophy' width='11' height='9' aria-hidden='true'></canvas> SHAWARMA SANDWICH GET! +1000 <canvas class='pxico' data-icon='heart' width='10' height='8' aria-hidden='true'></canvas> HP FULL");
    blip(523, 1046, 0.2);
    if (objectiveEl) objectiveEl.textContent = "YOU WIN! Ivan is slain, shawarma eaten.";
    setTimeout(finishGame, 1100); /* game finishes: win screen + save the shawarma badge */
  }
}

function finishGame() {
  gameOver = true; gameWon = true; /* the game finishes: frozen behind the win screen */
  if (winScore) winScore.textContent = score;
  if (winKills) winKills.textContent = kills;
  if (winFiles) winFiles.textContent = filesFound + "/" + pickups.length;
  if (winScreen) { winScreen.hidden = false; winScreen.style.display = "flex"; }
  if (document.exitPointerLock) document.exitPointerLock();
  try { localStorage.setItem("movdy2-shawarma", "1"); } catch (e) {} /* saved forever: shawarma badge shows on the portfolio page */
  blip(523, 659, 0.15); setTimeout(function () { blip(659, 784, 0.15); }, 130); setTimeout(function () { blip(784, 1046, 0.25); }, 260);
}
function teleportToIvan() {
  player.x = 23.5; player.y = 12.5; player.dirX = 0; player.dirY = -1; player.planeX = 0.66; player.planeY = 0;
  if (objectiveEl) objectiveEl.textContent = "Slay Ivan, the final boss!";
  showToast("<canvas class='pxico' data-icon='boss' width='11' height='10' aria-hidden='true'></canvas> IVAN'S CHAMBER — THE FINAL BOSS!");
  groan(true);
  blip(120, 60, 0.35);
}

/* ============ inventory ============ */
function setInventory(open) {
  invOpen = open;
  inventory.classList.toggle("open", open);
  if (open && document.pointerLockElement) document.exitPointerLock();
}
var inventoryBtnEl = document.getElementById("inventoryBtn");
if (inventoryBtnEl) inventoryBtnEl.addEventListener("click", function () { setInventory(!invOpen); });
var inventoryCloseEl = document.getElementById("inventoryClose");
if (inventoryCloseEl) inventoryCloseEl.addEventListener("click", function () { setInventory(false); });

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

/* ============ MovdyStein rendering ============ */
function renderMovdyStein() {
  var grad = ctx.createLinearGradient(0, H / 2, 0, H);
  grad.addColorStop(0, "#3a2a20");
  grad.addColorStop(1, "#14100d");
  ctx.fillStyle = "#101013";
  ctx.fillRect(0, 0, W, H / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, H / 2, W, H / 2);
  var roomKey = sectorKeyFrom(player.x, player.y);
  ctx.fillStyle = SECTOR_TINT[roomKey].floor;
  ctx.fillRect(0, H / 2, W, H / 2);
  var roomTex = TEX_ROOM[roomKey] || TEX[4];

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

    var wallTex = hitCell === 1 ? roomTex : (TEX[hitCell - 1] || TEX[0]);
    ctx.drawImage(wallTex, texX, 0, 1, 64, x, drawStart, 1, lineH);
    if (side === 1) {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillRect(x, drawStart, 1, lineH);
    }
    ctx.fillStyle = SECTOR_TINT[roomKey].wall;
    ctx.fillRect(x, drawStart, 1, lineH);
    if (x === (W >> 1)) centerDist = perp;
  }

  var drawList = [];
  barrels.forEach(function (s) { if (s.alive) drawList.push(s); });
  pickups.forEach(function (p) { if (!p.taken) drawList.push(p); });
  enemies.forEach(function (en) { drawList.push(en); });
  deptProps.forEach(function (p) { if (p.portal && !(finalUnlocked && !ivanKilled)) return; drawList.push(p); });
  if (shawarma.active && !shawarma.taken) drawList.push(shawarma);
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
    if (s.maxHp && s.hp > 0 && s.hp < s.maxHp && screenX > 0 && screenX < W && tY < zBuffer[Math.max(0, Math.min(W - 1, screenX | 0))]) {
      var bw = Math.max(18, size * 0.7), bx2 = screenX - bw / 2, by2 = drawStartY - 7;
      ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(bx2, by2, bw, 4);
      ctx.fillStyle = s.boss ? "#ffe135" : "#e2231a";
      ctx.fillRect(bx2 + 1, by2 + 1, (bw - 2) * s.hp / s.maxHp, 2);
    }
  });

  drawWeapon(performance.now());
  renderMinimap();
}

/* ============ minimap (maze) ============ */
var miniColors = ["#26262b", "#8a2a22", "#2e4a66", "#3d5a2e", "#8a6d1f"];
function drawMinimapHero(mx, my) {
  mctx.fillStyle = "#20242a";
  mctx.fillRect(mx - 3, my + 3, 2, 3); mctx.fillRect(mx + 1, my + 3, 2, 3);
  mctx.fillStyle = "#9B0000";
  mctx.fillRect(mx - 3, my - 1, 6, 5);
  mctx.fillStyle = "#e8c832";
  mctx.fillRect(mx - 3, my - 1, 6, 1);
  mctx.fillStyle = "#d8a878";
  mctx.fillRect(mx - 2, my - 5, 4, 4);
  mctx.fillStyle = "#c9a227";
  mctx.fillRect(mx - 2, my - 5, 4, 1);
  mctx.fillStyle = "#2f6df6";
  mctx.fillRect(mx - 1, my - 3, 1, 1); mctx.fillRect(mx + 1, my - 3, 1, 1);
}

function renderMinimap() {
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
    if (en.boss) {
      mctx.fillStyle = "#14181d"; mctx.fillRect(en.x * s - 4, en.y * s - 4, 8, 8);
      mctx.fillStyle = "#ffe135"; mctx.fillRect(en.x * s - 1, en.y * s - 1, 2, 2);
    } else {
      mctx.fillStyle = en.finalBoss ? "#ffe135" : en.runner ? "#b388ff" : "#e02020"; mctx.fillRect(en.x * s - 2, en.y * s - 2, 4, 4);
      mctx.fillStyle = "#5c0d0d"; mctx.fillRect(en.x * s - 1, en.y * s - 1, 2, 2);
    }
  });
  drawMinimapHero(player.x * s, player.y * s);
  mctx.strokeStyle = "#ffffff";
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(player.x * s, player.y * s);
  mctx.lineTo((player.x + player.dirX) * s, (player.y + player.dirY) * s);
  mctx.stroke();
}

/* ============ input ============ */
function applyDifficulty(name) {
  currentDiff = DIFFS[name] ? name : "normal";
  var mul = DIFFS[currentDiff];
  for (var i = 0; i < enemies.length; i++) {
    var en = enemies[i];
    en.maxHp = Math.max(1, Math.round((en.baseHp || 3) * mul.hp));
    if (en.state !== "dead") en.hp = en.maxHp;
  }
  var btns = document.querySelectorAll(".diff-btn");
  for (var j = 0; j < btns.length; j++) btns[j].classList.toggle("active", btns[j].getAttribute("data-diff") === currentDiff);
}
function syncMuteBtn() {
  if (muteLabel) muteLabel.textContent = masterVol ? "SOUND ON" : "MUTED";
  if (muteIcon) { muteIcon.setAttribute("data-icon", masterVol ? "sound" : "mute"); drawIcon(muteIcon); }
}
function startGame() {
  if (started) return;
  applyDifficulty(currentDiff);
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
var startBtnEl = document.getElementById("startBtn");
if (startBtnEl) startBtnEl.addEventListener("click", startGame);
var respawnBtnEl = document.getElementById("respawnBtn");
if (respawnBtnEl) respawnBtnEl.addEventListener("click", respawnPlayer);
var portfolioBtnEl = document.getElementById("portfolioBtn");
if (portfolioBtnEl) portfolioBtnEl.addEventListener("click", function () { location.href = "portfolio.html"; }); /* after winning: back to the portfolio page */
document.querySelectorAll(".diff-btn").forEach(function (b) {
  b.addEventListener("click", function () { applyDifficulty(b.getAttribute("data-diff")); blip(660, 880, 0.08); });
});
if (muteBtn) muteBtn.addEventListener("click", function () { masterVol = masterVol ? 0 : 1; syncMuteBtn(); });
if (overlay) overlay.addEventListener("click", startGame);

function toggleSecret() {
  if (player.x >= 20) {
    player.x = 8.5; player.y = 13.5; player.dirX = 0; player.dirY = -1; player.planeX = 0.66; player.planeY = 0;
    showToast("<canvas class='pxico' data-icon='door' width='10' height='12' aria-hidden='true'></canvas> BACK TO HQ — DODO POWERS ACTIVE EVERYWHERE");
    if (objectiveEl) objectiveEl.textContent = "Collect files • Slay the Führer in HQ";
  } else {
    player.x = 22.5; player.y = 2.5; player.dirX = 0; player.dirY = -1; player.planeX = 0.66; player.planeY = 0;
    dodoPowers = true; /* permanent for this session — powers continue in the normal game after you leave */
    setHp(100); /* full HP on entering; from now on damagePlayer ignores you everywhere */
    showToast("<canvas class='pxico' data-icon='bluecircle' width='9' height='8' aria-hidden='true'></canvas> DODO ROOM — حبيبي يا نور العين — INFINITE HP + 1.5x SPEED FOREVER <canvas class='pxico' data-icon='music' width='11' height='7' aria-hidden='true'></canvas>");
    blip(659, 988, 0.18);
    if (objectiveEl) objectiveEl.textContent = "You found the DODO ROOM";
  }
}
window.addEventListener("keydown", function (e) {
  if (gameOver && (e.code === "Enter" || e.code === "KeyR")) { if (gameWon) location.href = "portfolio.html"; else respawnPlayer(); return; } /* dead: Enter/R = respawn; won: Enter/R = portfolio */
  if (e.key && e.key.length === 1) secretBuf = (secretBuf + e.key.toLowerCase()).slice(-8);
  if (e.code === "Enter" && started && !invOpen && secretBuf.indexOf("nour") !== -1) {
    if (bossKilled || player.x >= 20) toggleSecret();
    else showToast("<canvas class='pxico' data-icon='lock' width='10' height='8' aria-hidden='true'></canvas> SECRET LOCKED — kill the Fuhrer boss first!");
    secretBuf = "";
  }
  if (e.code === "Tab") { e.preventDefault(); setInventory(!invOpen); return; }
  if (e.code === "KeyI") { setInventory(!invOpen); return; }
  if (e.code === "Escape") { setInventory(false); return; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0 && started) e.preventDefault();
  keys[e.code] = true;
  if (e.code === "KeyR" && secretBuf.slice(0, -1).slice(-3) !== "nou") reload(); /* typing "nour" must not reload mid-code */
});
window.addEventListener("keyup", function (e) { keys[e.code] = false; });
window.addEventListener("blur", function () { for (var bk in keys) keys[bk] = false; });

document.addEventListener("mousemove", function (e) {
  if (started && !invOpen && !gameOver && document.pointerLockElement === canvas) {
    rotatePlayer(e.movementX * 0.0022);
  }
});

var dragging = false, dragLastX = 0, dragMoved = 0;
canvas.addEventListener("pointerdown", function (e) {
  canvas.focus();
  if (!started || invOpen || gameOver) return;
  dragging = true; dragMoved = 0; dragLastX = e.clientX;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener("pointermove", function (e) {
  if (!dragging || !started || invOpen || gameOver || document.pointerLockElement === canvas) return;
  var dx = e.clientX - dragLastX;
  dragLastX = e.clientX;
  dragMoved += Math.abs(dx);
  rotatePlayer(dx * 0.0035);
});
canvas.addEventListener("pointerup", function () {
  if (dragging && dragMoved < 6) { if (gameOver) respawnPlayer(); else shoot(); } /* click while dead = respawn; drag still moves camera */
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

/* Virtual joystick (touch): stick up = forward, down = back, sides = strafe; tilt = speed */
var joy = { x: 0, y: 0, id: null };
var joyEl = document.getElementById("joystick");
var joyKnob = document.getElementById("joyKnob");
function joySet(e) {
  var r = joyEl.getBoundingClientRect();
  var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  var max = r.width / 2 - 10;
  var len = Math.sqrt(dx * dx + dy * dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joy.x = dx / max; joy.y = -dy / max;
  if (joyKnob) joyKnob.style.transform = "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px))";
}
function joyReset() { joy.x = 0; joy.y = 0; joy.id = null; if (joyKnob) joyKnob.style.transform = "translate(-50%, -50%)"; }
if (joyEl) {
  joyEl.addEventListener("pointerdown", function (e) { e.preventDefault(); joy.id = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch (err) {} joySet(e); canvas.focus(); });
  joyEl.addEventListener("pointermove", function (e) { if (e.pointerId === joy.id && started && !invOpen && !gameOver) joySet(e); });
  joyEl.addEventListener("pointerup", function (e) { if (e.pointerId === joy.id) joyReset(); });
  joyEl.addEventListener("pointercancel", function (e) { if (e.pointerId === joy.id) joyReset(); });
  window.addEventListener("blur", joyReset);
}

/* Background + Dodo Room music: official YouTube embeds of movdy2's chosen videos.
   Background: Wolfenstein: The Old Blood ending theme. Dodo Room: Nour El Ein instrumental.
   Follows the SOUND ON / MUTED button (masterVol) and switches tracks in the SECRET pocket.
   Both players also run muted in the background so they stay buffered — entering a place
   just unmutes its track, with no startup delay. */
var bgPlayer = null, dodoPlayer = null, ytReady = false, inDodoRoom = false, musicSig = "";
function musicPlay(p) { try { if (!masterVol) p.mute(); else { p.unMute(); p.setVolume(55); } if (!p.getPlayerState || p.getPlayerState() !== 1) p.playVideo(); } catch (e) {} }
function musicPause(p) { try { if (p.getPlayerState && p.getPlayerState() === 1) p.pauseVideo(); } catch (e) {} }
function musicPreload(p) { try { p.mute(); if (!p.getPlayerState || p.getPlayerState() !== 1) p.playVideo(); } catch (e) {} } /* muted-playing = buffered and ready */
function musicSync() {
  if (!ytReady || !bgPlayer || !dodoPlayer) return;
  var sig = [started ? 1 : 0, gameOver ? 1 : 0, inDodoRoom ? 1 : 0, masterVol ? 1 : 0].join("/");
  if (sig === musicSig) return;
  musicSig = sig;
  if (started && !gameOver && inDodoRoom) { musicPreload(bgPlayer); musicPlay(dodoPlayer); }
  else if (started && !gameOver) { musicPreload(dodoPlayer); musicPlay(bgPlayer); }
  else { musicPreload(bgPlayer); musicPreload(dodoPlayer); } /* menu/death: both stay buffered, silent */
}
function makeMusicPlayer(elId, vid) {
  return new YT.Player(elId, {
    width: "8", height: "6", videoId: vid,
    playerVars: { controls: 0, disablekb: 1, modestbranding: 1, playsinline: 1, rel: 0, loop: 1, playlist: vid },
    events: {
      onReady: function (e) { try { e.target.mute(); e.target.playVideo(); } catch (err) {} musicSig = ""; musicSync(); }, /* start buffering muted as soon as the player is ready */
      onStateChange: function (e) { if (e.data === YT.PlayerState.ENDED) { musicSig = ""; musicSync(); } }
    }
  });
}
window.onYouTubeIframeAPIReady = function () {
  ytReady = true;
  try {
    bgPlayer = makeMusicPlayer("bgMusic", "SL5xBKYKRmI"); /* Wolfenstein: The Old Blood ending theme */
    dodoPlayer = makeMusicPlayer("dodoMusic", "KqrLsWpPr8M");
  } catch (e) {}
  musicSig = "";
  musicSync();
};
try {
  var ytTag = document.createElement("script");
  ytTag.src = "https://www.youtube.com/iframe_api";
  var ytFirst = document.getElementsByTagName("script")[0];
  if (ytFirst && ytFirst.parentNode) ytFirst.parentNode.insertBefore(ytTag, ytFirst);
  else document.head.appendChild(ytTag);
} catch (e) {}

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

  try { if (started && !invOpen && !gameOver) {
      var speed = (keys["ShiftLeft"] || keys["ShiftRight"]) ? 3.4 : 2.1;
      var turn = 2.4 * dt;
      if (keys["ArrowLeft"] || touch.left) rotatePlayer(-turn);
      if (keys["ArrowRight"] || touch.right) rotatePlayer(turn);
      if (dodoPowers) speed *= 1.5; /* Dodo Room powers continue in the normal game: 1.5x speed everywhere */

      var rx = player.planeX / 0.66, ry = player.planeY / 0.66;
      var mx = 0, my = 0;
      if (keys["KeyW"] || keys["ArrowUp"] || touch.forward) { mx += player.dirX; my += player.dirY; }
      if (keys["KeyS"] || keys["ArrowDown"]) { mx -= player.dirX; my -= player.dirY; }
      if (keys["KeyD"]) { mx += rx; my += ry; }
      if (keys["KeyA"]) { mx -= rx; my -= ry; }
      var joyMag = Math.sqrt(joy.x * joy.x + joy.y * joy.y);
      if (joyMag > 0.12) { var js = Math.min(1, joyMag); mx += (player.dirX * joy.y + rx * joy.x) * js; my += (player.dirY * joy.y + ry * joy.x) * js; } /* analog stick: magnitude = speed */
      if (mx !== 0 || my !== 0) {
        var len = Math.sqrt(mx * mx + my * my);
        var sc = len > 1 ? 1 / len : 1; /* keyboard diagonals capped at full speed; joystick keeps analog magnitude */
        tryMove(mx * sc * speed * dt, my * sc * speed * dt);
        bobPhase += dt * 6.5;
      }
      if (keys["Space"] || touch.fire) shoot();
      checkPickups();
      updateEnemies(dt, now);
      updatePanelFor(player.x, player.y);
      inDodoRoom = player.x >= 20 && player.y < 6; /* SECRET pocket = Dodo Room (Ivan's chamber is y>=6) */
  } } catch (e) { console.error(e); } /* gameplay hiccup must never blank the canvas: face + world always draw below */

  lookKick *= 0.86;
  faceLookX += (lookKick - faceLookX) * 0.3;
  var lyT = (keys["KeyW"] || keys["ArrowUp"] || touch.forward || joy.y > 0.3) ? -1 : (keys["KeyS"] || keys["ArrowDown"] || joy.y < -0.3) ? 1 : 0;
  faceLookY += (lyT - faceLookY) * 0.12;
  gunRecoil = Math.max(0, gunRecoil - dt * 3.2);
  if (crosshairEl) { var moving = keys["KeyW"] || keys["KeyA"] || keys["KeyS"] || keys["KeyD"] || keys["ArrowUp"] || keys["ArrowDown"] || Math.abs(joy.x) > 0.12 || Math.abs(joy.y) > 0.12; crosshairEl.style.transform = "translate(-50%, -50%) scale(" + (1 + gunRecoil * 0.7 + (moving ? 0.3 : 0)).toFixed(2) + ")"; }
  musicSync();
  drawFace(now || 0);
  renderMovdyStein();
}
try { updatePanelFor(player.x, player.y); } catch (e) { console.error(e); }
try { localStorage.removeItem("movdy2-save-v1"); } catch (e) {} /* old v21 save deleted — no save system anymore */
requestAnimationFrame(loop);
