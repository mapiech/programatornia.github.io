(function () {
  "use strict";

  document.getElementById("year").textContent = new Date().getFullYear();

  var screen = document.getElementById("screen");
  var form = document.getElementById("prompt");
  var input = document.getElementById("cmd-input");
  var term = document.getElementById("term");
  if (!screen || !form || !input) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isTouch = window.matchMedia("(hover: none)").matches;
  var PS1 = '<span class="ps1"><span class="host">marek@programatornia:</span>~$</span>';

  // Read the static content (shown as-is when JavaScript is off) and turn it into command outputs.
  var blocks = {};
  Array.prototype.forEach.call(screen.querySelectorAll("[data-cmd]"), function (el) {
    blocks[el.getAttribute("data-cmd")] = el.innerHTML;
  });
  screen.innerHTML = "";
  document.documentElement.classList.add("js-term");

  var commands = [
    { name: "whoami", desc: "who I am" },
    { name: "skills", desc: "what I work with" },
    { name: "contact", desc: "how to reach me" },
    { name: "mailme", desc: "email me about your project" },
    { name: "matrix", desc: "a little surprise" },
    { name: "clear", desc: "clear the screen" },
    { name: "help", desc: "show this list" }
  ];
  var aliases = {
    "ls": "skills",
    "ls skills": "skills",
    "ls skills/": "skills",
    "about": "whoami",
    "start new project": "mailme",
    "start": "mailme",
    "mail me": "mailme",
    "mail-me": "mailme",
    "mail": "mailme",
    "email": "contact",
    "cls": "clear",
    "?": "help",
    "man": "help"
  };

  var history = [];
  var historyPos = 0;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function cmdButton(name) {
    return '<button type="button" class="cmd-link" data-run="' + name + '">' + name + "</button>";
  }

  // Scroll so the line with the command that was just run sits at the top of the visible terminal.
  var spacer = document.createElement("div");
  spacer.className = "term-spacer";
  spacer.setAttribute("aria-hidden", "true");
  term.appendChild(spacer);
  var lastLine = null;

  function scrollToCommand(line) {
    if (!line || !line.isConnected) return;
    var behavior = reduceMotion ? "auto" : "smooth";
    spacer.style.height = "0px";
    var gap = 16;

    // Window resized by the user: the terminal scrolls on its own.
    if (term.scrollHeight > term.clientHeight + 1) {
      var rel = line.getBoundingClientRect().top - term.getBoundingClientRect().top + term.scrollTop - gap;
      var deficit = rel + term.clientHeight - term.scrollHeight;
      if (deficit > 0) spacer.style.height = Math.ceil(deficit) + "px";
      term.scrollTo({ top: rel, behavior: behavior });
      setTimeout(function () {
        if (Math.abs(term.scrollTop - rel) > 4) term.scrollTop = rel;
      }, 700);
      return;
    }

    // Normal case: the page scrolls; keep the line just below the sticky header.
    var header = document.querySelector("body > header");
    var headerH = header ? header.getBoundingClientRect().height : 0;
    var target = line.getBoundingClientRect().top + window.pageYOffset - headerH - gap;
    var docH = document.documentElement.scrollHeight;
    var need = target + window.innerHeight - docH;
    if (need > 0) spacer.style.height = Math.ceil(need) + "px";
    var y = Math.max(0, target);
    window.scrollTo({ top: y, behavior: behavior });
    // Some browsers drop or cut short a smooth scroll; make sure we end up there.
    setTimeout(function () {
      if (Math.abs(window.pageYOffset - y) > 4) window.scrollTo(0, y);
    }, 700);
  }

  function keepPromptVisible() {
    scrollToCommand(lastLine);
  }

  function print(html, cls) {
    var out = el("div", "out" + (cls ? " " + cls : ""), html);
    screen.appendChild(out);
    reveal(out);
    return out;
  }

  // Staggered reveal of the lines/rows of an output + "decoding" effect on highlighted words.
  function reveal(out) {
    if (reduceMotion) return;
    var parts = out.querySelectorAll("h1, p, .skills > div, .help > div");
    Array.prototype.forEach.call(parts, function (p, i) {
      p.style.setProperty("--d", (i * 70) + "ms");
      p.classList.add("rise");
    });
    Array.prototype.forEach.call(out.querySelectorAll(".hl"), scramble);
  }

  var GLYPHS = "<>/{}[]=+*#$%&_01";
  function scramble(node) {
    var final = node.textContent;
    var frame = 0;
    var total = 18;
    (function step() {
      var outStr = "";
      for (var i = 0; i < final.length; i++) {
        outStr += frame / total * final.length > i ? final[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      node.textContent = outStr;
      if (++frame <= total) setTimeout(step, 40);
      else node.textContent = final;
    })();
  }

  function echo(text) {
    lastLine = el("p", "cmd", PS1 + " " + escapeHtml(text));
    screen.appendChild(lastLine);
    return lastLine;
  }

  function helpText() {
    var rows = commands.map(function (c) {
      return "<div><dt>" + cmdButton(c.name) + "</dt><dd>" + c.desc + "</dd></div>";
    }).join("");
    return '<p class="muted">Available commands (type them or click):</p><dl class="help">' + rows + "</dl>";
  }

  function hint() {
    print('<p class="hint">Type ' + cmdButton("help") + " to see what else you can do here.</p>", "fade-in");
  }

  function clearScreen() {
    screen.innerHTML = "";
    lastLine = null;
    spacer.style.height = "0px";
    hint();
    if (term.scrollHeight > term.clientHeight + 1) term.scrollTop = 0;
  }

  function run(raw) {
    var text = raw.trim();
    echo(text);
    if (!text) return;

    history.push(text);
    historyPos = history.length;

    var key = text.toLowerCase().replace(/\s+/g, " ");
    var name = aliases[key] || key;

    switch (name) {
      case "help":
        print(helpText());
        break;
      case "whoami":
      case "skills":
      case "contact":
        print(blocks[name]);
        break;
      case "mailme":
        print(blocks.mailme + '<p class="muted">Opening your email app…</p>');
        window.location.href = "mailto:contact@programatornia.dev?subject=New%20project";
        break;
      case "clear":
        clearScreen();
        break;
      case "matrix":
        print('<p class="muted">Wake up, visitor… (any key or click to exit)</p>');
        if (window.programatorniaFx) window.programatorniaFx.rain();
        break;
      case "sudo":
      case "sudo su":
      case "sudo -i":
        print('<p class="muted">Nice try. ' + cmdButton("contact") + " works without root.</p>");
        break;
      default:
        print('<p class="muted">command not found: ' + escapeHtml(text) + ". Type " + cmdButton("help") +
          " to see available commands.</p>");
    }
  }

  function typeInto(text, done) {
    var i = 0;
    var line = el("p", "cmd", PS1 + ' <span class="typed"></span><span class="caret" aria-hidden="true"></span>');
    screen.appendChild(line);
    var typed = line.querySelector(".typed");
    (function tick() {
      typed.textContent = text.slice(0, ++i);
      if (i < text.length) {
        setTimeout(tick, 60 + Math.random() * 60);
      } else {
        setTimeout(function () {
          line.removeChild(line.querySelector(".caret"));
          done();
        }, 250);
      }
    })();
  }

  var cmdBar = document.getElementById("cmd-bar");
  function renderCmdBar() {
    if (!cmdBar) return;
    cmdBar.innerHTML = '<span class="cmd-bar__label">commands:</span> ' + commands.map(function (c) {
      return cmdButton(c.name);
    }).join(" ");
    cmdBar.hidden = false;
  }

  function showPrompt() {
    renderCmdBar();
    form.hidden = false;
    if (!isTouch) input.focus({ preventScroll: true });
  }

  function boot(done) {
    var lines = [
      ["programatornia os v20.26", ""],
      ["loading experience", "20+ years"],
      ["mounting skills", "ok"],
      ["connecting ai modules", "ok"],
      ["ready", ""]
    ];
    var box = el("div", "boot");
    screen.appendChild(box);
    var i = 0;
    (function next() {
      if (i >= lines.length) {
        setTimeout(function () {
          box.classList.add("boot--done");
          setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); done(); }, 450);
        }, 600);
        return;
      }
      var l = lines[i++];
      box.appendChild(el("p", "boot__line",
        '<span class="boot__arrow">›</span> ' + l[0] + (l[1] ? ' <span class="boot__ok">[ ' + l[1] + ' ]</span>' : "")));
      setTimeout(next, 320 + Math.random() * 120);
    })();
  }

  function intro() {
    var afterWhoami = function () {
      print(blocks.whoami, "fade-in");
      setTimeout(function () {
        hint();
        showPrompt();
      }, reduceMotion ? 0 : 500);
    };
    if (reduceMotion) {
      echo("whoami");
      afterWhoami();
    } else {
      boot(function () { typeInto("whoami", afterWhoami); });
    }
  }

  // ---------- events ----------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var value = input.value;
    input.value = "";
    run(value);
    keepPromptVisible();
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp") {
      if (historyPos > 0) {
        historyPos--;
        input.value = history[historyPos];
        setTimeout(function () { input.setSelectionRange(input.value.length, input.value.length); }, 0);
      }
      e.preventDefault();
    } else if (e.key === "ArrowDown") {
      if (historyPos < history.length) {
        historyPos++;
        input.value = history[historyPos] || "";
      }
      e.preventDefault();
    } else if (e.key === "Tab") {
      var v = input.value.trim().toLowerCase();
      if (v) {
        var match = commands.filter(function (c) { return c.name.indexOf(v) === 0; });
        if (match.length === 1) input.value = match[0].name;
      }
      e.preventDefault();
    } else if (e.key === "l" && e.ctrlKey) {
      clearScreen();
      e.preventDefault();
    }
  });

  term.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-run]");
    if (btn) {
      if (form.hidden) return;
      run(btn.getAttribute("data-run"));
      keepPromptVisible();
      if (!isTouch) input.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest("a")) return;
    if (window.getSelection && String(window.getSelection())) return;
    if (!form.hidden) input.focus({ preventScroll: true });
  });

  // ---------- movable, resizable window (desktop only) ----------
  var win = document.querySelector(".term");
  var bar = document.querySelector(".term__bar");
  var desktop = window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)");
  var pos = { x: 0, y: 0 };
  var drag = null;

  function applyPos() {
    win.style.transform = pos.x || pos.y ? "translate(" + pos.x + "px," + pos.y + "px)" : "";
  }

  function resetWindow() {
    pos.x = pos.y = 0;
    applyPos();
    win.style.width = "";
    win.style.height = "";
  }

  if (win && bar) {
    bar.addEventListener("pointerdown", function (e) {
      if (!desktop.matches || e.button !== 0) return;
      drag = { startX: e.clientX, startY: e.clientY, x: pos.x, y: pos.y };
      win.classList.add("is-dragging");
      bar.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    bar.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var r = win.getBoundingClientRect();
      var nx = drag.x + e.clientX - drag.startX;
      var ny = drag.y + e.clientY - drag.startY;
      // keep the title bar reachable on screen
      var left = r.left - pos.x + nx;
      var top = r.top - pos.y + ny;
      if (left > window.innerWidth - 120) nx -= left - (window.innerWidth - 120);
      if (left + r.width < 120) nx += 120 - (left + r.width);
      if (top < 0) ny -= top;
      if (top > window.innerHeight - 40) ny -= top - (window.innerHeight - 40);
      pos.x = nx;
      pos.y = ny;
      applyPos();
    });
    function endDrag() {
      drag = null;
      win.classList.remove("is-dragging");
    }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
    bar.addEventListener("dblclick", resetWindow);
    var maxBtn = bar.querySelector(".term__dots i:nth-child(3)");
    if (maxBtn) maxBtn.addEventListener("click", resetWindow);
    desktop.addEventListener && desktop.addEventListener("change", function (m) { if (!m.matches) resetWindow(); });
  }

  intro();
})();
