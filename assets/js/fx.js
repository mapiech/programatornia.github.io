(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var BRAND = ["#c94be0", "#3bb6ff", "#7a6bff"];
  var GLYPHS = ["<", ">", "/", "{", "}", ";", "=>", "</>", "[ ]", "#", "&&", "( )"];

  // ---------- cursor spotlight on the terminal window ----------
  var win = document.querySelector(".term");
  if (win && finePointer && !reduceMotion) {
    window.addEventListener("pointermove", function (e) {
      var r = win.getBoundingClientRect();
      win.style.setProperty("--mx", (e.clientX - r.left) + "px");
      win.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  }

  // ---------- background: drifting code constellation ----------
  var canvas = document.createElement("canvas");
  canvas.className = "fx-bg";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0, nodes = [];
  var mouse = { x: -9999, y: -9999, tx: 0, ty: 0, px: 0, py: 0 };

  function makeNodes() {
    var count = Math.round(Math.min(70, Math.max(24, (W * H) / 26000)));
    nodes = [];
    for (var i = 0; i < count; i++) {
      var depth = 0.35 + Math.random() * 0.65;
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.18 * depth,
        vy: (Math.random() - 0.5) * 0.18 * depth,
        d: depth,
        g: Math.random() < 0.35 ? GLYPHS[(Math.random() * GLYPHS.length) | 0] : null,
        c: BRAND[(Math.random() * BRAND.length) | 0]
      });
    }
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeNodes();
    if (reduceMotion) draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // eased parallax offset following the pointer
    mouse.px += (mouse.tx - mouse.px) * 0.05;
    mouse.py += (mouse.ty - mouse.py) * 0.05;

    var i, j, a, b, dx, dy, dist, ax, ay, bx, by;
    var LINK = 140;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      if (!reduceMotion) {
        a.x += a.vx; a.y += a.vy;
        if (a.x < -40) a.x = W + 40; else if (a.x > W + 40) a.x = -40;
        if (a.y < -40) a.y = H + 40; else if (a.y > H + 40) a.y = -40;
        // gentle push away from the cursor
        dx = a.x - mouse.x; dy = a.y - mouse.y;
        dist = dx * dx + dy * dy;
        if (dist < 120 * 120 && dist > 1) {
          var f = (1 - Math.sqrt(dist) / 120) * 0.6 * a.d;
          a.x += dx / Math.sqrt(dist) * f;
          a.y += dy / Math.sqrt(dist) * f;
        }
      }
    }
    // links
    ctx.lineWidth = 1;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      ax = a.x + mouse.px * a.d; ay = a.y + mouse.py * a.d;
      for (j = i + 1; j < nodes.length; j++) {
        b = nodes[j];
        bx = b.x + mouse.px * b.d; by = b.y + mouse.py * b.d;
        dx = ax - bx; dy = ay - by;
        dist = dx * dx + dy * dy;
        if (dist < LINK * LINK) {
          ctx.globalAlpha = (1 - Math.sqrt(dist) / LINK) * 0.22 * Math.min(a.d, b.d);
          ctx.strokeStyle = a.c;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }
    }
    // nodes and glyphs
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      ax = a.x + mouse.px * a.d; ay = a.y + mouse.py * a.d;
      ctx.fillStyle = a.c;
      if (a.g) {
        ctx.globalAlpha = 0.18 + a.d * 0.32;
        ctx.font = (10 + a.d * 8) + "px 'JetBrains Mono', monospace";
        ctx.fillText(a.g, ax, ay);
      } else {
        ctx.globalAlpha = 0.3 + a.d * 0.5;
        ctx.beginPath();
        ctx.arc(ax, ay, 0.8 + a.d * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  var running = false;
  function loop() {
    if (!running) return;
    draw();
    if (rain.on) drawRain();
    requestAnimationFrame(loop);
  }
  function start() { if (!running && !reduceMotion) { running = true; requestAnimationFrame(loop); } }
  function stop() { running = false; }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.tx = (e.clientX / W - 0.5) * -30;
    mouse.ty = (e.clientY / H - 0.5) * -30;
  }, { passive: true });
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });

  // ---------- easter egg: code rain overlay (`matrix` command) ----------
  var rain = { on: false, cols: [], until: 0, canvas: null, ctx: null };

  function startRain() {
    if (reduceMotion) return;
    if (!rain.canvas) {
      rain.canvas = document.createElement("canvas");
      rain.canvas.className = "fx-rain";
      rain.canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(rain.canvas);
      rain.ctx = rain.canvas.getContext("2d");
    }
    rain.canvas.width = W * dpr; rain.canvas.height = H * dpr;
    rain.canvas.style.width = W + "px"; rain.canvas.style.height = H + "px";
    rain.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rain.cols = [];
    for (var x = 0; x < W; x += 16) rain.cols.push({ x: x, y: Math.random() * -H, s: 2 + Math.random() * 5 });
    rain.on = true;
    rain.until = Date.now() + 6000;
    rain.canvas.classList.add("is-on");
    setTimeout(function () {
      document.addEventListener("keydown", stopRain, { once: true });
      document.addEventListener("pointerdown", stopRain, { once: true });
    }, 300);
    start();
  }

  function stopRain() {
    if (!rain.on) return;
    rain.on = false;
    rain.canvas.classList.remove("is-on");
    setTimeout(function () { rain.ctx.clearRect(0, 0, W, H); }, 600);
  }

  function drawRain() {
    if (Date.now() > rain.until) { stopRain(); return; }
    var c = rain.ctx;
    c.fillStyle = "rgba(10, 13, 20, 0.12)";
    c.fillRect(0, 0, W, H);
    c.font = "14px 'JetBrains Mono', monospace";
    for (var i = 0; i < rain.cols.length; i++) {
      var col = rain.cols[i];
      var ch = "01<>/{}=;#$"[(Math.random() * 11) | 0];
      c.fillStyle = Math.random() < 0.08 ? "#e6e9ef" : (i % 3 ? "#3bb6ff" : "#c94be0");
      c.fillText(ch, col.x, col.y);
      col.y += col.s * 3;
      if (col.y > H + 20) col.y = Math.random() * -200;
    }
  }

  window.programatorniaFx = { rain: startRain };

  resize();
  start();
})();
