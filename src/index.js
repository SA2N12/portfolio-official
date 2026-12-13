// ============================================================
//  Portfolio : un seul écran, un grand slider horizontal.
// ============================================================

const track = document.getElementById("track");
const slides = [...track.querySelectorAll(".slide")];
const dotsEl = document.getElementById("dots");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const prevLabel = document.getElementById("prev-label");
const nextLabel = document.getElementById("next-label");
const counterCur = document.getElementById("counter-cur");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

document.getElementById("counter-total").textContent = String(slides.length).padStart(2, "0");

let current = -1;

const indexOf = (slug) => slides.findIndex((s) => s.dataset.slug === slug);

// --- Pastilles de navigation ---
const dots = slides.map((slide, i) => {
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dots__btn";
  btn.dataset.label = slide.dataset.label;
  btn.setAttribute("aria-label", slide.dataset.label);
  btn.addEventListener("click", () => go(i));
  li.append(btn);
  dotsEl.append(li);
  return btn;
});

function go(i, { instant = false } = {}) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  if (i === current) return;
  current = i;

  if (instant) track.style.transition = "none";
  track.style.transform = `translate3d(${-100 * i}%, 0, 0)`;
  if (instant) {
    track.getBoundingClientRect(); // force le rendu avant de rétablir la transition
    track.style.transition = "";
  }

  slides.forEach((slide, k) => {
    const on = k === i;
    slide.classList.toggle("is-active", on);
    slide.inert = !on;
    slide.setAttribute("aria-hidden", String(!on));
    slide.querySelectorAll("video").forEach((v) => {
      if (on) v.play().catch(() => {});
      else v.pause();
    });
  });

  dots.forEach((d, k) => d.toggleAttribute("aria-current", k === i));
  counterCur.textContent = String(i + 1).padStart(2, "0");

  const group = slides[i].dataset.group;
  document.querySelectorAll(".tabs__link").forEach((a) => {
    a.classList.toggle("is-on", a.dataset.group === group);
  });
  document.body.dataset.slide = slides[i].dataset.slug;

  prevBtn.disabled = i === 0;
  nextBtn.disabled = i === slides.length - 1;
  prevLabel.textContent = i > 0 ? slides[i - 1].dataset.label : "";
  nextLabel.textContent = i < slides.length - 1 ? slides[i + 1].dataset.label : "";

  const hash = `#${slides[i].dataset.slug}`;
  if (location.hash !== hash) history.replaceState(null, "", hash);
}

const step = (delta) => go(current + delta);

prevBtn.addEventListener("click", () => step(-1));
nextBtn.addEventListener("click", () => step(1));

// Liens internes (data-go="slug") et flèches intégrées aux slides (data-step)
document.addEventListener("click", (e) => {
  const link = e.target.closest("[data-go]");
  if (link) {
    e.preventDefault();
    go(indexOf(link.dataset.go));
    return;
  }
  const stepper = e.target.closest("[data-step]");
  if (stepper) step(Number(stepper.dataset.step));
});

window.addEventListener("hashchange", () => {
  const i = indexOf(location.hash.slice(1));
  if (i >= 0) go(i);
});

// --- Clavier ---
const isTyping = (el) => el && el.closest("input, textarea, select, [contenteditable]");

window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
  const keys = {
    ArrowRight: 1, ArrowDown: 1, PageDown: 1,
    ArrowLeft: -1, ArrowUp: -1, PageUp: -1,
  };
  if (e.key in keys) {
    e.preventDefault();
    step(keys[e.key]);
  } else if (e.key === "Home") {
    go(0);
  } else if (e.key === "End") {
    go(slides.length - 1);
  }
});

// --- Molette / pavé tactile : un geste = une page ---
let wheelAcc = 0;
let wheelLock = 0;
let lastWheel = 0;

window.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) return; // zoom
    const ta = e.target.closest && e.target.closest("textarea");
    if (ta && ta.scrollHeight > ta.clientHeight) return;

    const now = performance.now();
    if (now < wheelLock) {
      // l'inertie du pavé tactile continue : on prolonge le verrou
      wheelLock = Math.max(wheelLock, now + 180);
      return;
    }
    if (now - lastWheel > 250) wheelAcc = 0;
    lastWheel = now;

    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheelAcc += e.deltaMode === 1 ? d * 30 : d;
    if (Math.abs(wheelAcc) > 50) {
      step(Math.sign(wheelAcc));
      wheelAcc = 0;
      wheelLock = now + 800;
    }
  },
  { passive: true }
);

// --- Swipe ---
let touch = null;
window.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length !== 1) return (touch = null);
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  },
  { passive: true }
);
window.addEventListener(
  "touchend",
  (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1);
  },
  { passive: true }
);

// Rien ne doit jamais défiler (le focus clavier pourrait décaler un conteneur)
document.addEventListener(
  "scroll",
  (e) => {
    const t = e.target;
    if (t === document || t.tagName === "TEXTAREA") return;
    if (t.scrollTop || t.scrollLeft) {
      t.scrollTop = 0;
      t.scrollLeft = 0;
    }
  },
  true
);

// --- Ajustement : chaque slide est réduite si elle ne tient pas à l'écran ---
function fit(slide) {
  const box = slide.querySelector(".slide__fit");
  if (!box) return;
  const cs = getComputedStyle(slide);
  const availH = slide.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const availW = slide.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const scale = Math.min(1, availH / box.offsetHeight, availW / box.offsetWidth);
  box.style.transform = scale < 1 ? `scale(${scale.toFixed(4)})` : "";
}

const ro = new ResizeObserver((entries) => {
  const touched = new Set(entries.map((en) => en.target.closest(".slide")));
  touched.forEach(fit);
});
slides.forEach((slide) => {
  ro.observe(slide);
  const box = slide.querySelector(".slide__fit");
  if (box) ro.observe(box);
});
if (document.fonts) document.fonts.ready.then(() => slides.forEach(fit));

// --- Encherr : compte à rebours décoratif ---
const countdown = document.querySelector("[data-countdown]");
if (countdown) {
  const end = Date.now() + ((11 * 24 + 23) * 3600 + 58 * 60 + 52) * 1000;
  const parts = countdown.querySelectorAll("b");
  const tick = () => {
    let s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    const vals = [Math.floor(s / 86400), Math.floor((s %= 86400) / 3600), Math.floor((s %= 3600) / 60), s % 60];
    vals.forEach((v, k) => (parts[k].textContent = k === 0 ? String(v) : String(v).padStart(2, "0")));
  };
  tick();
  setInterval(tick, 1000);
}

// --- Trivia : mini quiz ---
const quiz = document.querySelector("[data-quiz]");
if (quiz) {
  const answers = [...quiz.querySelectorAll(".tv-ans")];
  const feedback = quiz.querySelector(".tv-feedback");
  let answered = false;

  answers.forEach((btn) =>
    btn.addEventListener("click", () => {
      if (answered) {
        // un second clic relance la question
        answered = false;
        answers.forEach((b) => b.classList.remove("is-good", "is-bad", "is-dim"));
        feedback.className = "tv-feedback";
        feedback.textContent = "";
        return;
      }
      answered = true;
      const ok = btn.hasAttribute("data-ok");
      answers.forEach((b) => {
        if (b.hasAttribute("data-ok")) b.classList.add("is-good");
        else if (b === btn) b.classList.add("is-bad");
        else b.classList.add("is-dim");
      });
      feedback.className = `tv-feedback ${ok ? "is-good" : "is-bad"}`;
      feedback.textContent = ok
        ? "Correct ! +850 pts — clique pour rejouer"
        : "Raté, c'était 10 ! — clique pour rejouer";
    })
  );
}

// --- Formulaire de contact (Formspree) ---
const form = document.querySelector(".paper-form");
if (form) {
  const btn = form.querySelector('button[type="submit"]');
  const label = btn.querySelector("[data-label]");
  const status = form.querySelector(".paper-form__status");
  const idle = label.textContent;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    btn.disabled = true;
    label.textContent = "envoi en cours…";
    status.textContent = "";
    status.className = "paper-form__status hand";
    try {
      const res = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(String(res.status));
      status.textContent = "Message envoyé, merci ! Je reviens vers vous vite.";
      status.classList.add("is-ok");
      form.reset();
    } catch {
      status.textContent = "Oups, une erreur est survenue. Réessayez ?";
      status.classList.add("is-err");
    }
    btn.disabled = false;
    label.textContent = idle;
  });
}

document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

// --- Démarrage ---
if (reduceMotion.matches) document.documentElement.classList.add("no-motion");
const start = indexOf(location.hash.slice(1));
go(start >= 0 ? start : 0, { instant: true });
requestAnimationFrame(() => document.documentElement.classList.add("is-ready"));
