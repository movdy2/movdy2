"use strict";

// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Typewriter for the hero line
var lines = [
  "Game Dev | C++ & Lua",
  "Computational Physics on Linux",
  "Embedded Systems (for fun)",
  "I use Arch Linux, btw"
];
var el = document.getElementById("typed");
var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (reduced) {
  el.textContent = lines[0];
} else {
  var li = 0, ci = 0, deleting = false;
  (function tick() {
    var line = lines[li];
    el.textContent = line.slice(0, ci);
    if (!deleting) {
      if (ci < line.length) { ci++; setTimeout(tick, 55); }
      else { deleting = true; setTimeout(tick, 1600); }
    } else {
      if (ci > 0) { ci--; setTimeout(tick, 28); }
      else { deleting = false; li = (li + 1) % lines.length; setTimeout(tick, 350); }
    }
  })();
}
