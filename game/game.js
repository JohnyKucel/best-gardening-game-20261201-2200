"use strict";
(function () {
  var cv = document.getElementById("game");
  var ctx = cv.getContext("2d");
  var W = 1280, H = 480;

  var SEASONS = [
    { name: "Spring", sky1: "#bfe8a8", sky2: "#e8f7c9", hill: "#7cb85e", sun: "#ffd94d", leaf: "#5da24a" },
    { name: "Summer", sky1: "#8fd3f4", sky2: "#e3f6ff", hill: "#4f9e4d", sun: "#ffcf2e", leaf: "#2f7d33" },
    { name: "Autumn", sky1: "#f6c98a", sky2: "#fdeecb", hill: "#b57a35", sun: "#ff9d3c", leaf: "#c96a1e" },
    { name: "Winter", sky1: "#c7d8ee", sky2: "#eef4fb", hill: "#8fa8c4", sun: "#fff3c4", leaf: "#5b7d9e" }
  ];
  var CROPS = [
    { id: 0, name: "Sunpetal", color: "#ffd21f", fruit: "#ff9d00", grow: 18, value: 6, season: 0, blurb: "Bright bloom" },
    { id: 1, name: "Dewmelon", color: "#2ec4a5", fruit: "#1d8f6e", grow: 26, value: 10, season: 1, blurb: "Juicy melon" },
    { id: 2, name: "Starcarrot", color: "#ff7a1a", fruit: "#e85d04", grow: 22, value: 8, season: 2, blurb: "Sweet root" },
    { id: 3, name: "Moonberry", color: "#9b5de5", fruit: "#6d28a8", grow: 30, value: 12, season: 3, blurb: "Night berry" }
  ];
  var SEASON_LEN = 60, DAY_LEN = 12, DAYS_PER_SEASON = 5, GOAL = 15;
  var BED_X0 = 208, BED_Y0 = 66, BED_W = 200, BED_H = 108, BED_GX = 16, BED_GY = 12;

  function q(name) {
    var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search || "");
    return m ? decodeURIComponent(m[1]) : "";
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(s, x, y, size, color, align, bold) {
    ctx.fillStyle = color || "#22301f";
    ctx.font = (bold ? "bold " : "") + size + "px Verdana, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  }
  function shadowText(s, x, y, size, color, align) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.font = "bold " + size + "px Verdana, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x + 2, y + 2);
    text(s, x, y, size, color, align, true);
  }

  var state = null;
  function freshState() {
    var beds = [];
    for (var i = 0; i < 12; i++) beds.push({ crop: -1, stage: 0, prog: 0, moist: 0, weed: false });
    return {
      screen: "title", season: 0, tSeason: 0, elapsed: 0,
      coins: 24, score: 0, harvested: 0, planted: 0, watered: 0,
      seeds: [6, 6, 6, 6], harvest: [0, 0, 0, 0],
      sel: 0, tool: "can", beds: beds, msg: "Welcome to Sunpetal Hollow!",
      mouse: { x: 640, y: 240, inside: false }, drops: [], weedTimer: 12,
      sparkles: [], over: false
    };
  }
  function plantBed(b, cropId, silent) {
    b.crop = cropId; b.stage = 0; b.prog = 0; b.moist = 55; b.weed = false;
    state.seeds[cropId]--; state.planted++;
    if (!silent) { state.msg = "Planted a " + CROPS[cropId].name + " seed."; blip(520, 0.08); }
  }
  function preset(scene) {
    // Deterministic demo layouts so every screenshot shows all four required elements.
    var plan;
    if (scene === "spring") plan = [[0, 1], [1, 1], [2, 0], [3, 2], [-1, -1], [0, 2], [1, 0], [-1, -1], [2, 1], [3, 1], [0, 0], [-1, -1]];
    else if (scene === "autumn") plan = [[2, 3], [0, 3], [1, 3], [3, 2], [2, 2], [0, 3], [1, 2], [3, 3], [0, 2], [2, 3], [1, 3], [-1, -1]];
    else if (scene === "winter") plan = [[3, 3], [3, 2], [0, 3], [1, 1], [3, 1], [-1, -1], [0, 2], [3, 3], [2, 3], [-1, -1], [3, 2], [1, 3]];
    else plan = [[0, 3], [1, 2], [2, 1], [3, 0], [1, 3], [0, 1], [3, 2], [2, 3], [0, 2], [1, 0], [2, 2], [3, 3]];
    for (var i = 0; i < 12; i++) {
      var p = plan[i], b = state.beds[i];
      if (p[0] < 0) continue;
      b.crop = p[0]; b.stage = p[1];
      b.prog = b.stage * CROPS[p[0]].grow / 3;
      b.moist = 35 + ((i * 37) % 60);
      b.weed = (i === 6 && scene !== "spring");
    }
    state.seeds = [5, 4, 6, 3];
    state.harvest = scene === "autumn" ? [4, 3, 5, 2] : scene === "winter" ? [5, 4, 4, 3] : [2, 1, 3, 1];
    state.coins = scene === "autumn" ? 86 : scene === "winter" ? 104 : scene === "spring" ? 31 : 48;
    state.score = state.coins * 10 + 40;
    state.harvested = state.harvest[0] + state.harvest[1] + state.harvest[2] + state.harvest[3];
    state.planted = 9;
  }
  function applyScene() {
    var scene = q("scene") || q("demo") || q("shot") || "";
    if (!scene) {
      // Fresh play: a few sprouts already growing so the garden never looks empty.
      plantBed(state.beds[0], 0, true); state.beds[0].stage = 1; state.beds[0].prog = 7;
      plantBed(state.beds[5], 1, true); state.beds[5].stage = 1; state.beds[5].prog = 9;
      plantBed(state.beds[9], 2, true); state.beds[9].stage = 0; state.beds[9].prog = 3;
      state.seeds = [5, 5, 5, 6];
      return;
    }
    state.screen = "play";
    if (scene === "spring") { state.season = 0; state.tSeason = 14; }
    else if (scene === "autumn") { state.season = 2; state.tSeason = 46; }
    else if (scene === "winter") { state.season = 3; state.tSeason = 8; }
    else { state.season = 1; state.tSeason = 30; scene = "cover"; }
    state.elapsed = state.season * SEASON_LEN + state.tSeason;
    preset(scene);
    state.msg = "Demo garden: " + SEASONS[state.season].name + " in full bloom.";
  }

  var audioCtx = null;
  function blip(freq, dur) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sound is optional */ }
  }

  function dayOf() { return Math.floor(state.tSeason / DAY_LEN) + 1; }
  function bedRect(i) {
    var c = i % 4, r = Math.floor(i / 4);
    return { x: BED_X0 + c * (BED_W + BED_GX), y: BED_Y0 + r * (BED_H + BED_GY), w: BED_W, h: BED_H };
  }
  function bedAt(x, y) {
    for (var i = 0; i < 12; i++) {
      var r = bedRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
    }
    return -1;
  }
  function harvestBed(i) {
    var b = state.beds[i], c = CROPS[b.crop];
    var bonus = (c.season === state.season) ? 2 : 0;
    var val = c.value + bonus;
    state.coins += val; state.score += val * 10 + 5;
    state.harvest[b.crop]++; state.harvested++;
    state.msg = "Harvested " + c.name + " +" + val + " coins" + (bonus ? " (season bonus!)" : "") + ".";
    for (var k = 0; k < 10; k++) state.sparkles.push({ x: bedRect(i).x + 100, y: bedRect(i).y + 40, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 60, life: 0.7 });
    b.crop = -1; b.stage = 0; b.prog = 0; b.moist = 0; b.weed = false;
    blip(880, 0.12);
    if (state.harvested >= GOAL) state.msg += " Goal reached!";
  }
  function waterBed(i) {
    var b = state.beds[i];
    if (b.crop < 0) { state.msg = "Nothing planted here yet. Pick a seed first."; return; }
    b.moist = 100; state.watered++;
    state.msg = "Watered the " + CROPS[b.crop].name + ". Soil is happy.";
    var r = bedRect(i);
    for (var k = 0; k < 8; k++) state.drops.push({ x: r.x + 40 + Math.random() * 120, y: r.y + 10, vy: 160 + Math.random() * 80, life: 0.6 });
    blip(300, 0.1);
  }
  function clickAt(x, y) {
    if (state.screen === "title") { state.screen = "play"; state.msg = "Plant a seed, water it, harvest it!"; return; }
    if (state.screen === "over") return;
    if (state.screen === "pause") { state.screen = "play"; return; }
    // Right panel tool buttons.
    if (x >= 1088 && x <= 1260) {
      if (y >= 96 && y <= 138) { state.tool = "can"; state.msg = "Watering can in hand."; return; }
      if (y >= 144 && y <= 186) { state.tool = "hand"; state.msg = "Harvest glove in hand."; return; }
    }
    // Left panel seed rows.
    if (x >= 16 && x <= 188) {
      for (var s = 0; s < 4; s++) {
        var ry = 96 + s * 54;
        if (y >= ry && y <= ry + 48) { state.sel = s; state.tool = "seed"; state.msg = CROPS[s].name + " seed selected (key " + (s + 1) + ")."; return; }
      }
    }
    var i = bedAt(x, y);
    if (i < 0) return;
    var b = state.beds[i];
    if (b.weed) { b.weed = false; state.score += 2; state.msg = "Pulled a weed. The bed can breathe again."; blip(420, 0.07); return; }
    if (b.crop < 0) {
      if (state.tool === "can" || state.tool === "hand") { state.msg = "Empty bed: pick a seed (keys 1-4) to plant."; return; }
      if (state.seeds[state.sel] <= 0) { state.msg = "Out of " + CROPS[state.sel].name + " seeds! Harvest more to earn coins."; state.coins += 0; return; }
      plantBed(b, state.sel); return;
    }
    if (b.stage >= 3) { harvestBed(i); return; }
    waterBed(i);
  }
  function update(dt) {
    if (state.screen !== "play") return;
    state.tSeason += dt; state.elapsed += dt;
    if (state.tSeason >= SEASON_LEN) {
      state.tSeason = 0; state.season++;
      if (state.season >= 4) { state.screen = "over"; state.over = true; state.msg = "The year is done!"; return; }
      state.msg = "A new season: " + SEASONS[state.season].name + "! Crops love their season.";
      state.seeds = state.seeds.map(function (n) { return n + 2; });
    }
    var dry = state.season === 1 ? 1.8 : 1.1;
    for (var i = 0; i < 12; i++) {
      var b = state.beds[i];
      if (b.crop < 0) continue;
      b.moist = Math.max(0, b.moist - dry * dt);
      if (b.moist > 15 && !b.weed && b.stage < 3) {
        b.prog += dt;
        var st = Math.min(3, Math.floor(b.prog / CROPS[b.crop].grow * 3));
        if (st !== b.stage) { b.stage = st; if (st === 3) state.msg = "A " + CROPS[b.crop].name + " is ripe! Click to harvest."; }
      }
    }
    state.weedTimer -= dt;
    if (state.weedTimer <= 0) {
      state.weedTimer = 13 + Math.random() * 8;
      var planted = [];
      for (var j = 0; j < 12; j++) if (state.beds[j].crop >= 0 && !state.beds[j].weed) planted.push(j);
      if (planted.length) { state.beds[planted[Math.floor(Math.random() * planted.length)]].weed = true; state.msg = "A weed sprouted! Click it to pull it out."; }
    }
    for (var d = state.drops.length - 1; d >= 0; d--) {
      state.drops[d].y += state.drops[d].vy * dt; state.drops[d].life -= dt;
      if (state.drops[d].life <= 0) state.drops.splice(d, 1);
    }
    for (var s2 = state.sparkles.length - 1; s2 >= 0; s2--) {
      var p = state.sparkles[s2];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt;
      if (p.life <= 0) state.sparkles.splice(s2, 1);
    }
  }

  // ---- drawing ----
  function drawCan(x, y, s, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || -0.25); ctx.scale(s, s);
    ctx.fillStyle = "#3b7dd8"; ctx.strokeStyle = "#1e4f8f"; ctx.lineWidth = 2;
    rr(-16, -12, 34, 26, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(38, -16); ctx.lineTo(40, -8); ctx.lineTo(18, 2); ctx.closePath();
    ctx.fillStyle = "#5aa0e8"; ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7fb8f0"; ctx.fillRect(38, -19, 7, 7);
    ctx.beginPath(); ctx.arc(-20, 0, 9, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = "#ffd21f"; ctx.beginPath(); ctx.arc(2, 2, 4, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawPlant(b, r) {
    var cx = r.x + r.w / 2, base = r.y + r.h - 16, c = CROPS[b.crop];
    if (b.stage === 0) {
      ctx.strokeStyle = "#3f7d33"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx - 8, base - 12, cx - 14, base - 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + 8, base - 12, cx + 14, base - 16); ctx.stroke();
      ctx.fillStyle = "#57a844";
      ctx.beginPath(); ctx.ellipse(cx - 15, base - 16, 9, 4, -0.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 15, base - 16, 9, 4, 0.5, 0, 7); ctx.fill();
      return;
    }
    var hgt = b.stage === 1 ? 26 : b.stage === 2 ? 44 : 56;
    ctx.strokeStyle = "#3f7d33"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + 6, base - hgt / 2, cx, base - hgt); ctx.stroke();
    ctx.fillStyle = "#4c9a3f";
    ctx.beginPath(); ctx.ellipse(cx - 14, base - hgt * 0.45, 15, 6, -0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 14, base - hgt * 0.6, 15, 6, 0.6, 0, 7); ctx.fill();
    if (b.stage === 2) {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(cx, base - hgt - 4, 7, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath(); ctx.arc(cx - 2, base - hgt - 6, 2.5, 0, 7); ctx.fill();
      return;
    }
    if (b.stage === 3) {
      if (b.crop === 0) {
        ctx.fillStyle = c.color;
        for (var k = 0; k < 8; k++) {
          var a = k * Math.PI / 4;
          ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 13, base - hgt - 6 + Math.sin(a) * 13, 8, 5, a, 0, 7); ctx.fill();
        }
        ctx.fillStyle = c.fruit; ctx.beginPath(); ctx.arc(cx, base - hgt - 6, 9, 0, 7); ctx.fill();
      } else if (b.crop === 1) {
        ctx.fillStyle = c.color;
        ctx.beginPath(); ctx.ellipse(cx - 8, base - 12, 16, 12, -0.2, 0, 7); ctx.fill();
        ctx.fillStyle = c.fruit;
        ctx.beginPath(); ctx.ellipse(cx - 8, base - 12, 10, 7, -0.2, 0, 7); ctx.fill();
        ctx.strokeStyle = "#1d8f6e"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 8, base - 24); ctx.quadraticCurveTo(cx - 2, base - 32, cx + 6, base - 30); ctx.stroke();
      } else if (b.crop === 2) {
        ctx.fillStyle = c.color;
        ctx.beginPath(); ctx.moveTo(cx - 12, base - 34); ctx.quadraticCurveTo(cx, base - 52, cx + 12, base - 34); ctx.quadraticCurveTo(cx, base - 18, cx - 12, base - 34); ctx.fill();
        ctx.fillStyle = "#57a844";
        ctx.beginPath(); ctx.ellipse(cx - 6, base - 52, 8, 4, -0.7, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 6, base - 52, 8, 4, 0.7, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = c.color;
        for (var m = 0; m < 5; m++) {
          ctx.beginPath(); ctx.arc(cx - 16 + m * 8, base - hgt - 2 - (m % 2) * 7, 6, 0, 7); ctx.fill();
        }
        ctx.fillStyle = c.fruit;
        ctx.beginPath(); ctx.arc(cx, base - hgt - 10, 5, 0, 7); ctx.fill();
      }
      ctx.fillStyle = "#fff"; ctx.font = "bold 11px Verdana";
      ctx.textAlign = "center"; ctx.fillText("RIPE!", cx, r.y + 14);
    }
  }
  function drawBackground() {
    var s = SEASONS[state.season];
    var g = ctx.createLinearGradient(0, 0, 0, 480);
    g.addColorStop(0, s.sky1); g.addColorStop(1, s.sky2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 480);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.ellipse(180, 30, 46, 12, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(420, 22, 36, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = s.hill;
    ctx.beginPath(); ctx.moveTo(0, 70); ctx.quadraticCurveTo(320, 34, 640, 66); ctx.quadraticCurveTo(960, 92, 1280, 58); ctx.lineTo(1280, 480); ctx.lineTo(0, 480); ctx.closePath(); ctx.fill();
    if (state.season === 3) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.moveTo(0, 70); ctx.quadraticCurveTo(320, 34, 640, 66); ctx.quadraticCurveTo(960, 92, 1280, 58); ctx.lineTo(1280, 86); ctx.lineTo(0, 96); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#8a5a2b"; ctx.fillRect(0, 428, 1280, 4);
  }
  function drawTopBar() {
    ctx.fillStyle = "rgba(20,40,22,0.88)"; rr(6, 6, 1268, 48, 10); ctx.fill();
    shadowText("Sunpetal Hollow", 20, 31, 21, "#ffe9a8", "left");
    text("a four-season garden", 196, 33, 11, "#cfe8c0", "left");
    // Season calendar: four season boxes with day dots and progress.
    for (var i = 0; i < 4; i++) {
      var x = 396 + i * 122, cur = i === state.season;
      ctx.fillStyle = cur ? "#ffe9a8" : "rgba(255,255,255,0.16)";
      rr(x, 12, 114, 36, 8); ctx.fill();
      if (cur) { ctx.strokeStyle = "#ff9d00"; ctx.lineWidth = 2; rr(x, 12, 114, 36, 8); ctx.stroke(); }
      text(SEASONS[i].name, x + 57, 25, 12, cur ? "#5a3a00" : "#eaf5e2", "center", cur);
      for (var d = 0; d < DAYS_PER_SEASON; d++) {
        var done = cur ? d < dayOf() : i < state.season;
        ctx.fillStyle = done ? (cur ? "#e85d04" : "#7cb85e") : "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.arc(x + 22 + d * 15, 40, 4, 0, 7); ctx.fill();
      }
    }
    var prog = state.season / 4 + (state.tSeason / SEASON_LEN) / 4;
    ctx.fillStyle = "rgba(255,255,255,0.25)"; rr(896, 14, 150, 8, 4); ctx.fill();
    ctx.fillStyle = "#7dd069"; rr(896, 14, 150 * clamp(prog, 0, 1), 8, 4); ctx.fill();
    text("Day " + dayOf() + " / 5  -  Year " + Math.round(prog * 100) + "%", 896, 34, 11, "#eaf5e2", "left");
    text("Coins: " + state.coins + "   Score: " + state.score, 1062, 24, 14, "#ffe9a8", "left", true);
    text("Harvest " + state.harvested + " / " + GOAL + " for the year prize", 1062, 42, 11, "#cfe8c0", "left");
  }
  function drawLeftPanel() {
    ctx.fillStyle = "rgba(20,40,22,0.82)"; rr(8, 62, 188, 366, 10); ctx.fill();
    text("SEED POUCH", 102, 80, 13, "#ffe9a8", "center", true);
    for (var i = 0; i < 4; i++) {
      var y = 96 + i * 54, sel = state.sel === i && state.tool === "seed";
      ctx.fillStyle = sel ? "#ffe9a8" : "rgba(255,255,255,0.12)";
      rr(16, y, 172, 48, 8); ctx.fill();
      if (sel) { ctx.strokeStyle = "#ff9d00"; ctx.lineWidth = 2; rr(16, y, 172, 48, 8); ctx.stroke(); }
      ctx.fillStyle = CROPS[i].color; ctx.beginPath(); ctx.arc(36, y + 24, 11, 0, 7); ctx.fill();
      ctx.fillStyle = "#6d28a8"; ctx.font = "bold 10px Verdana"; ctx.textAlign = "center"; ctx.fillText(i + 1, 36, y + 28);
      text(CROPS[i].name, 56, y + 17, 13, sel ? "#5a3a00" : "#fff", "left", true);
      text(CROPS[i].blurb + "  x" + state.seeds[i], 56, y + 35, 10, sel ? "#5a3a00" : "#cfe8c0", "left");
      text(CROPS[i].value + "c", 168, y + 24, 12, sel ? "#5a3a00" : "#ffe9a8", "center", true);
    }
    text("HARVEST BASKET", 102, 326, 13, "#ffe9a8", "center", true);
    for (var j = 0; j < 4; j++) {
      var yy = 344 + j * 20;
      ctx.fillStyle = CROPS[j].color; ctx.beginPath(); ctx.arc(28, yy, 6, 0, 7); ctx.fill();
      text(CROPS[j].name + ": " + state.harvest[j] + " picked", 42, yy, 11, "#eaf5e2", "left");
    }
  }
  function drawRightPanel() {
    ctx.fillStyle = "rgba(20,40,22,0.82)"; rr(1076, 62, 196, 366, 10); ctx.fill();
    text("TOOLS IN HAND", 1174, 80, 13, "#ffe9a8", "center", true);
    var canSel = state.tool === "can";
    ctx.fillStyle = canSel ? "#ffe9a8" : "rgba(255,255,255,0.12)"; rr(1088, 96, 172, 42, 8); ctx.fill();
    drawCan(1128, 117, 0.85, -0.2);
    text("Watering Can  [5]", 1150, 112, 12, canSel ? "#5a3a00" : "#fff", "left", true);
    text(canSel ? "IN HAND now" : "click a bed to water", 1150, 128, 10, canSel ? "#5a3a00" : "#cfe8c0", "left");
    var handSel = state.tool === "hand";
    ctx.fillStyle = handSel ? "#ffe9a8" : "rgba(255,255,255,0.12)"; rr(1088, 144, 172, 42, 8); ctx.fill();
    ctx.fillStyle = handSel ? "#5a3a00" : "#ffd9a8";
    ctx.beginPath(); ctx.arc(1128, 165, 12, 0, 7); ctx.fill();
    text("Harvest Glove  [6]", 1150, 160, 12, handSel ? "#5a3a00" : "#fff", "left", true);
    text("click ripe crops", 1150, 176, 10, handSel ? "#5a3a00" : "#cfe8c0", "left");
    text("SOIL MOISTURE", 1174, 206, 11, "#ffe9a8", "center", true);
    ctx.fillStyle = "#6b4a2f"; rr(1092, 216, 160, 12, 6); ctx.fill();
    ctx.fillStyle = "#4aa3df"; rr(1092, 216, 160 * 0.65, 12, 6); ctx.fill();
    text("wet", 1092, 240, 10, "#bfe3ff", "left"); text("dry", 1252, 240, 10, "#e8c9a0", "right");
    text("Dark soil = wet. Dry soil", 1174, 262, 10, "#cfe8c0", "center");
    text("stops growth. Space waters", 1174, 276, 10, "#cfe8c0", "center");
    text("the bed under the mouse.", 1174, 290, 10, "#cfe8c0", "center");
    text("GOAL", 1174, 316, 11, "#ffe9a8", "center", true);
    text("Harvest " + GOAL + " crops", 1174, 334, 11, "#fff", "center");
    text("before Winter ends.", 1174, 350, 11, "#fff", "center");
    ctx.fillStyle = "rgba(255,255,255,0.2)"; rr(1092, 360, 160, 10, 5); ctx.fill();
    ctx.fillStyle = "#ffd21f"; rr(1092, 360, 160 * clamp(state.harvested / GOAL, 0, 1), 10, 5); ctx.fill();
    text("P pause   -   R restart", 1174, 396, 11, "#ffe9a8", "center", true);
    text("Seeds restock +2 each season.", 1174, 414, 10, "#cfe8c0", "center");
  }
  function drawBeds() {
    for (var i = 0; i < 12; i++) {
      var r = bedRect(i), b = state.beds[i];
      var wet = b.moist / 100;
      ctx.fillStyle = b.crop < 0 ? "#8a6a42" : (wet > 0.5 ? "#5d3d22" : wet > 0.2 ? "#6f4c2c" : "#8a6a42");
      rr(r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 2; rr(r.x, r.y, r.w, r.h, 12); ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 3;
      for (var f = 1; f < 4; f++) {
        ctx.beginPath(); ctx.moveTo(r.x + 12, r.y + f * 26); ctx.lineTo(r.x + r.w - 12, r.y + f * 26); ctx.stroke();
      }
      if (b.crop >= 0) {
        drawPlant(b, r);
        if (b.stage < 3) {
          ctx.fillStyle = "rgba(255,255,255,0.25)"; rr(r.x + 14, r.y + r.h - 12, r.w - 28, 6, 3); ctx.fill();
          ctx.fillStyle = "#7dd069"; rr(r.x + 14, r.y + r.h - 12, (r.w - 28) * clamp(b.prog / CROPS[b.crop].grow, 0, 1), 6, 3); ctx.fill();
        }
        ctx.fillStyle = wet > 0.5 ? "#4aa3df" : wet > 0.2 ? "#8fc7e8" : "#d8a05a";
        ctx.beginPath(); ctx.arc(r.x + r.w - 14, r.y + 14, 6, 0, 7); ctx.fill();
        text(Math.round(b.moist) + "%", r.x + r.w - 26, r.y + 14, 9, "#fff", "right", true);
      } else {
        text("empty bed", r.x + r.w / 2, r.y + r.h / 2, 12, "rgba(255,255,255,0.55)", "center");
        text("click to plant", r.x + r.w / 2, r.y + r.h / 2 + 18, 10, "rgba(255,255,255,0.45)", "center");
      }
      if (b.weed) {
        ctx.fillStyle = "#2f6b2f";
        ctx.beginPath(); ctx.ellipse(r.x + 30, r.y + 26, 12, 5, -0.6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r.x + 44, r.y + 22, 12, 5, 0.6, 0, 7); ctx.fill();
        text("WEED!", r.x + 38, r.y + 44, 10, "#ff5a5a", "center", true);
      }
    }
    for (var d = 0; d < state.drops.length; d++) {
      ctx.fillStyle = "rgba(90,170,240,0.9)";
      ctx.beginPath(); ctx.arc(state.drops[d].x, state.drops[d].y, 3, 0, 7); ctx.fill();
    }
    for (var s = 0; s < state.sparkles.length; s++) {
      ctx.fillStyle = "rgba(255,210,31," + Math.max(0, state.sparkles[s].life) + ")";
      ctx.beginPath(); ctx.arc(state.sparkles[s].x, state.sparkles[s].y, 3, 0, 7); ctx.fill();
    }
  }
  function drawBottom() {
    ctx.fillStyle = "rgba(20,40,22,0.88)"; rr(6, 434, 1268, 40, 10); ctx.fill();
    text(state.msg, 20, 454, 13, "#ffe9a8", "left", true);
    text("Click: plant / water / harvest   -   1-4 seeds   5 can   6 glove   Space water   P pause   R restart", 1260, 454, 11, "#cfe8c0", "right");
  }
  function drawCursor() {
    if (!state.mouse.inside || state.screen === "over") return;
    var x = state.mouse.x, y = state.mouse.y;
    if (state.tool === "seed") {
      ctx.fillStyle = "#fff8dc"; rr(x - 14, y - 18, 28, 34, 4); ctx.fill();
      ctx.strokeStyle = "#8a6a42"; ctx.lineWidth = 2; rr(x - 14, y - 18, 28, 34, 4); ctx.stroke();
      ctx.fillStyle = CROPS[state.sel].color; ctx.beginPath(); ctx.arc(x, y - 2, 7, 0, 7); ctx.fill();
      drawCan(x + 22, y + 14, 0.55, -0.2);
    } else if (state.tool === "hand") {
      ctx.fillStyle = "#ffd9a8"; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = "#b57a35"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.stroke();
      drawCan(x + 24, y + 16, 0.5, -0.2);
    } else {
      drawCan(x, y, 1.15, -0.25);
      ctx.fillStyle = "rgba(90,170,240,0.85)";
      for (var k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(x + 34 + k * 5, y + 4 + k * 6, 2.5, 0, 7); ctx.fill();
      }
      text("watering can", x, y + 34, 10, "#fff", "center", true);
    }
  }
  function drawOverlay() {
    if (state.screen === "title") {
      ctx.fillStyle = "rgba(15,30,16,0.72)"; ctx.fillRect(0, 0, 1280, 480);
      ctx.fillStyle = "#fff8dc"; rr(340, 70, 600, 330, 16); ctx.fill();
      shadowText("Sunpetal Hollow", 640, 118, 36, "#2f7d33", "center");
      text("A four-season gardening game", 640, 152, 16, "#5a7a4a", "center");
      drawCan(640, 205, 1.6, -0.2);
      text("Plant seeds in the beds. Water them. Pull weeds.", 640, 262, 14, "#22301f", "center");
      text("Harvest ripe crops for coins. Reach " + GOAL + " harvests", 640, 286, 14, "#22301f", "center");
      text("before Winter ends. Crops earn a bonus in their season.", 640, 310, 14, "#22301f", "center");
      text("CLICK OR PRESS ENTER TO START", 640, 356, 15, "#e85d04", "center", true);
      text("1-4 seeds - 5 watering can - 6 glove - Space water - P pause - R restart", 640, 382, 11, "#5a7a4a", "center");
    } else if (state.screen === "pause") {
      ctx.fillStyle = "rgba(15,30,16,0.6)"; ctx.fillRect(0, 0, 1280, 480);
      shadowText("PAUSED", 640, 220, 40, "#ffe9a8", "center");
      text("Press P to keep gardening", 640, 268, 15, "#fff", "center");
    } else if (state.screen === "over") {
      ctx.fillStyle = "rgba(15,30,16,0.78)"; ctx.fillRect(0, 0, 1280, 480);
      ctx.fillStyle = "#fff8dc"; rr(380, 80, 520, 320, 16); ctx.fill();
      shadowText("The Year in the Garden", 640, 122, 26, "#2f7d33", "center");
      text("Final score: " + state.score, 640, 172, 18, "#22301f", "center", true);
      text("Coins earned: " + state.coins, 640, 202, 15, "#22301f", "center");
      text("Crops harvested: " + state.harvested + " of " + GOAL + " goal", 640, 228, 15, "#22301f", "center");
      text("Seeds planted: " + state.planted + "  -  Beds watered: " + state.watered, 640, 254, 13, "#5a7a4a", "center");
      var best = 0; for (var i = 1; i < 4; i++) if (state.harvest[i] > state.harvest[best]) best = i;
      text("Best crop: " + CROPS[best].name + " (" + state.harvest[best] + " picked)", 640, 280, 13, "#5a7a4a", "center");
      text(state.harvested >= GOAL ? "Goal reached! A master gardener!" : "The garden rests. Try for the goal next year!", 640, 312, 14, "#e85d04", "center", true);
      text("Press R to plant a new year", 640, 356, 14, "#22301f", "center", true);
    }
  }
  function render() {
    drawBackground();
    drawBeds();
    drawTopBar();
    drawLeftPanel();
    drawRightPanel();
    drawBottom();
    drawOverlay();
    drawCursor();
  }
  function restart() {
    var keep = state ? state.mouse : { x: 640, y: 240, inside: false };
    state = freshState();
    state.mouse = keep;
    applyScene();
    if (!q("scene") && !q("demo") && !q("shot")) state.screen = "title";
    render();
  }
  function onKey(e) {
    var k = e.key;
    if (k >= "1" && k <= "4") { state.sel = parseInt(k, 10) - 1; state.tool = "seed"; state.msg = CROPS[state.sel].name + " seed selected."; }
    else if (k === "5") { state.tool = "can"; state.msg = "Watering can in hand."; }
    else if (k === "6") { state.tool = "hand"; state.msg = "Harvest glove in hand."; }
    else if (k === " " || k === "Spacebar") {
      e.preventDefault();
      var i = bedAt(state.mouse.x, state.mouse.y);
      if (i >= 0) waterBed(i);
    }
    else if (k === "p" || k === "P") {
      if (state.screen === "play") state.screen = "pause";
      else if (state.screen === "pause") state.screen = "play";
    }
    else if (k === "r" || k === "R") { restart(); return; }
    else if (k === "Enter") {
      if (state.screen === "title") state.screen = "play";
      else if (state.screen === "over") restart();
    }
    render();
  }
  cv.addEventListener("mousemove", function (e) {
    var r = cv.getBoundingClientRect();
    state.mouse.x = e.clientX - r.left; state.mouse.y = e.clientY - r.top; state.mouse.inside = true;
    if (state.screen === "play" || state.screen === "title") render();
  });
  cv.addEventListener("mouseleave", function () { state.mouse.inside = false; render(); });
  cv.addEventListener("mousedown", function (e) {
    var r = cv.getBoundingClientRect();
    clickAt(e.clientX - r.left, e.clientY - r.top);
    render();
  });
  document.addEventListener("keydown", onKey);
  state = freshState();
  applyScene();
  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    update(dt); render();
    requestAnimationFrame(loop);
  }
  render();
  requestAnimationFrame(loop);
  window.__garden = {
    state: function () { return state; },
    clickAt: clickAt, restart: restart, bedAt: bedAt,
    plant: function (i, c) { plantBed(state.beds[i], c); },
    water: function (i) { waterBed(i); },
    harvest: function (i) { harvestBed(i); }
  };
})();
