/*
 * LiteGram Transitions Helper
 * Stateful JS controllers matching the exact transitions.dev skill recipes.
 */
(function () {
  // 16 — Sliding tab pill
  function moveTabPill(container, pill, activeTab) {
    if (!container || !pill || !activeTab) return;
    const cRect = container.getBoundingClientRect();
    const tRect = activeTab.getBoundingClientRect();
    if (tRect.width === 0) return;
    pill.style.width = `${tRect.width}px`;
    pill.style.transform = `translateX(${tRect.left - cRect.left}px)`;
  }

  // 04 — Text states swap
  function swapText(el, nextText) {
    if (!el || el.textContent === nextText) return;
    el.classList.add("is-exit");
    setTimeout(() => {
      el.textContent = nextText;
      el.classList.remove("is-exit");
      el.classList.add("is-enter-start");
      void el.offsetWidth;
      requestAnimationFrame(() => el.classList.remove("is-enter-start"));
    }, 140);
  }

  // 34 — Soft cross-blur text swap
  function swapTextSoft(wrap, nextText) {
    if (!wrap) return;
    const oldEl = wrap.querySelector(".t-text-soft-old");
    const newEl = wrap.querySelector(".t-text-soft-new");
    if (!oldEl || !newEl || oldEl.textContent === nextText) return;
    newEl.textContent = nextText;
    wrap.classList.add("is-swapping");
    setTimeout(() => {
      oldEl.textContent = nextText;
      wrap.classList.remove("is-swapping");
    }, 210);
  }

  // 02 — Number pop-in for badge counters (cleans up old digits to prevent overlap)
  function setAnimatedNumber(el, nextValue) {
    if (!el) return;
    const prev = el.dataset.num || "";
    const next = String(nextValue);
    if (prev === next) return;
    if (el._digitTimer) {
      clearTimeout(el._digitTimer);
      el._digitTimer = null;
    }
    el.dataset.num = next;
    el.innerHTML = "";
    const group = document.createElement("span");
    group.className = "t-digit-group";
    for (let i = 0; i < next.length; i++) {
      const slot = document.createElement("span");
      slot.className = "t-digit-slot";
      const ch = next[i];
      const oldCh = prev ? prev[prev.length - next.length + i] : "";
      if (oldCh && oldCh !== ch) {
        const oldSpan = document.createElement("span");
        oldSpan.className = "t-digit-old";
        oldSpan.textContent = oldCh;
        slot.appendChild(oldSpan);
      }
      const d = document.createElement("span");
      d.className = "t-digit";
      d.textContent = ch;
      if (!prev || oldCh === ch) d.dataset.same = "1";
      d.dataset.stagger = String(Math.min(i, 2));
      slot.appendChild(d);
      group.appendChild(slot);
    }
    el.appendChild(group);
    if (prev) {
      void group.offsetWidth;
      group.classList.add("is-animating");
      el._digitTimer = setTimeout(() => {
        group.classList.remove("is-animating");
        group.querySelectorAll(".t-digit-old").forEach((n) => n.remove());
        el._digitTimer = null;
      }, 660);
    }
  }

  // 05 — Origin-aware dropdown open/close
  function openDropdown(el, x, y, origin = "top-left") {
    el.dataset.origin = origin;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.classList.remove("is-closing");
    void el.offsetWidth;
    el.classList.add("is-open");
  }
  function closeDropdown(el) {
    if (!el.classList.contains("is-open")) return;
    el.classList.remove("is-open");
    el.classList.add("is-closing");
    setTimeout(() => el.classList.remove("is-closing"), 160);
  }

  // 23 — 8-particle burst at viewport coordinates
  function spawnBurst(x, y, color = "#ff375f") {
    if (document.documentElement.dataset.reducedMotion === "true") return;
    const host = document.createElement("div");
    host.className = "t-like-particles";
    host.style.left = `${x}px`;
    host.style.top = `${y}px`;
    host.style.color = color;
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement("i");
      const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.25;
      const dist = 22 + Math.random() * 14;
      dot.style.setProperty("--px", `${Math.cos(angle) * dist}px`);
      dot.style.setProperty("--py", `${Math.sin(angle) * dist}px`);
      dot.style.setProperty("--pdelay", `${i * 12}ms`);
      host.appendChild(dot);
    }
    document.body.appendChild(host);
    setTimeout(() => host.remove(), 680);
  }

  // 12 — Error shake
  function shake(el) {
    if (!el) return;
    el.classList.remove("is-shaking");
    void el.offsetWidth;
    el.classList.add("is-shaking", "is-error");
    setTimeout(() => el.classList.remove("is-shaking"), 320);
    setTimeout(() => el.classList.remove("is-error"), 1200);
  }

  // 13 — Input clear dissolve with glow sweep
  function dissolveClear(box, input, mirror, glow, onDone) {
    const val = input.value;
    if (!val) return;
    mirror.textContent = val;
    box.classList.add("is-clearing");
    glow.style.background =
      "radial-gradient(60% 180% at 25% 50%, rgba(90,200,250,0.85), transparent 65%), " +
      "radial-gradient(50% 160% at 65% 50%, rgba(10,132,255,0.75), transparent 65%)";
    const start = performance.now();
    const dur = 360;
    function frame(now) {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      mirror.style.transform = `translateY(${-12 * ease}px)`;
      mirror.style.opacity = String(1 - ease);
      mirror.style.filter = `blur(${2.5 * ease}px)`;
      const g = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      glow.style.opacity = String(g * 0.48);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        input.value = "";
        mirror.textContent = "";
        mirror.style.transform = "";
        mirror.style.opacity = "";
        mirror.style.filter = "";
        glow.style.opacity = "0";
        box.classList.remove("is-clearing", "has-value");
        if (onDone) onDone();
      }
    }
    requestAnimationFrame(frame);
  }

  // 22 — Toast notification with optional Undo action
  function showToast(text, opts = {}) {
    const host = document.getElementById("toastHost");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "t-toast toast-pill glass-strong";
    el.textContent = text;
    if (opts.undoLabel && typeof opts.onUndo === "function") {
      const btn = document.createElement("button");
      btn.className = "toast-undo t-press";
      btn.textContent = opts.undoLabel;
      btn.onclick = () => {
        opts.onUndo();
        dismiss();
      };
      el.appendChild(btn);
    }
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-open"));
    let closed = false;
    function dismiss() {
      if (closed) return;
      closed = true;
      el.classList.remove("is-open");
      setTimeout(() => el.remove(), 280);
    }
    setTimeout(dismiss, opts.duration || 2800);
  }

  // 44 — Drag-enabled bottom sheet with rubber-band physics
  function setupSheetDrag(sheetEl, panelEl, handleEl, onClose) {
    let dragging = false;
    let startY = 0;
    let startT = 0;
    let currentY = 0;

    function onStart(e) {
      if (sheetEl.dataset.state !== "open") return;
      dragging = true;
      startY = e.clientY;
      startT = performance.now();
      currentY = 0;
      panelEl.classList.add("is-dragging");
      handleEl.setPointerCapture?.(e.pointerId);
    }
    function onMove(e) {
      if (!dragging) return;
      const dy = e.clientY - startY;
      // Rubber-band when pulled upward past 0
      currentY = dy < 0 ? dy * 0.22 : dy;
      panelEl.style.translate = `0 ${currentY}px`;
    }
    function onEnd() {
      if (!dragging) return;
      dragging = false;
      panelEl.classList.remove("is-dragging");
      const elapsed = Math.max(1, performance.now() - startT);
      const velocity = currentY / elapsed;
      const h = panelEl.getBoundingClientRect().height || 300;
      panelEl.style.translate = "";
      if (currentY > h * 0.28 || velocity > 0.55) {
        onClose();
      }
    }
    handleEl.addEventListener("pointerdown", onStart);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }

  // 17 — Shared hover tooltip (desktop fine pointer only)
  function initTooltips() {
    const tip = document.getElementById("tooltipEl");
    if (!tip || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.addEventListener("pointerover", (e) => {
      const target = e.target.closest("[data-tooltip]");
      if (!target) return;
      tip.textContent = target.dataset.tooltip;
      const r = target.getBoundingClientRect();
      tip.style.left = `${Math.max(8, Math.min(window.innerWidth - 140, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.style.top = `${r.bottom + 8}px`;
      tip.dataset.show = "true";
    });
    document.addEventListener("pointerout", (e) => {
      if (e.target.closest("[data-tooltip]")) tip.dataset.show = "false";
    });
  }

  window.Transitions = {
    moveTabPill,
    swapText,
    swapTextSoft,
    setAnimatedNumber,
    openDropdown,
    closeDropdown,
    spawnBurst,
    shake,
    dissolveClear,
    showToast,
    setupSheetDrag,
    initTooltips,
  };
})();
