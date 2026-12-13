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
    { name: "start", desc: "start a new project with me" },
    { name: "clear", desc: "clear the screen" },
    { name: "help", desc: "show this list" }
  ];
  var aliases = {
    "ls": "skills",
    "ls skills": "skills",
    "ls skills/": "skills",
    "about": "whoami",
    "start new project": "start",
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

  function keepPromptVisible() {
    var r = form.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 16) {
      form.scrollIntoView({ block: "end", behavior: reduceMotion ? "auto" : "smooth" });
    }
  }

  function print(html, cls) {
    var out = el("div", "out" + (cls ? " " + cls : ""), html);
    screen.appendChild(out);
    return out;
  }

  function echo(text) {
    screen.appendChild(el("p", "cmd", PS1 + " " + escapeHtml(text)));
  }

  function helpText() {
    var rows = commands.map(function (c) {
      return "<div><dt>" + cmdButton(c.name) + "</dt><dd>" + c.desc + "</dd></div>";
    }).join("");
    return '<p class="muted">Available commands (type them or click):</p><dl class="help">' + rows + "</dl>";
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
      case "start":
        print(blocks.start + '<p class="muted">Opening your email app…</p>');
        window.location.href = "mailto:contact@programatornia.dev?subject=New%20project";
        break;
      case "clear":
        screen.innerHTML = "";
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

  function showPrompt() {
    form.hidden = false;
    if (!isTouch) input.focus({ preventScroll: true });
  }

  function intro() {
    var afterWhoami = function () {
      print(blocks.whoami, "fade-in");
      setTimeout(function () {
        print('<p class="hint">Type ' + cmdButton("help") + " to see what else you can do here.</p>", "fade-in");
        showPrompt();
      }, reduceMotion ? 0 : 500);
    };
    if (reduceMotion) {
      echo("whoami");
      afterWhoami();
    } else {
      setTimeout(function () { typeInto("whoami", afterWhoami); }, 450);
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
      screen.innerHTML = "";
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

  intro();
})();
