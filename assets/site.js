(() => {
  const body = document.body;
  const $ = s => document.querySelector(s);
  const menu = $('.menu-toggle'), nav = $('#primary-nav');
  if (menu && nav) {
    function closeMenu() { menu.setAttribute('aria-expanded', 'false'); nav.removeAttribute('data-open'); }
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      nav.toggleAttribute('data-open', open);
    });
    nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
    });
  }

  // Index filters: cards carry data-cats; chips toggle which ones show.
  const chips = $("#chips");
  if (chips) {
    chips.addEventListener("click", e => {
      const b = e.target.closest(".chip");
      if (!b) return;
      const cat = b.dataset.cat;
      chips.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c === b)));
      let shown = 0;
      document.querySelectorAll("#grid .card").forEach(card => {
        const ok = cat === "all" || card.dataset.cats.split(" ").includes(cat);
        card.hidden = !ok;
        if (ok) shown++;
      });
      $("#grid-empty").hidden = shown > 0;
    });
  }

  // Muted loops play only while visible, and never with reduced motion.
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!reduce.matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) { v.preload = "auto"; const p = v.play(); if (p) p.catch(() => {}); } else v.pause();
    }), { threshold: .25 });
    document.querySelectorAll("video.loop").forEach(v => io.observe(v));
  }

  // Video overlay for full demos.
  const overlay = $("#overlay"), ov = $("#overlay-video");
  let lastFocus = null;
  let previousOverflow = '';
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-video]");
    if (!b || !overlay) return;
    lastFocus = b;
    $("#overlay-title").textContent = b.dataset.title;
    $("#overlay-box").classList.toggle("portrait", b.hasAttribute("data-portrait"));
    ov.src = b.dataset.video;
    overlay.hidden = false;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.querySelectorAll('main, header.top, footer').forEach(el => { el.inert = true; });
    const p = ov.play(); if (p) p.catch(() => {});
    $("#overlay-close").focus();
  });
  function closeOverlay() {
    ov.pause(); ov.removeAttribute("src"); ov.load();
    overlay.hidden = true;
    document.body.style.overflow = previousOverflow;
    document.querySelectorAll('main, header.top, footer').forEach(el => { el.inert = false; });
    if (lastFocus) lastFocus.focus();
  }
  if (overlay) {
    $("#overlay-close").addEventListener("click", closeOverlay);
    overlay.addEventListener("click", e => { if (e.target === overlay) closeOverlay(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !overlay.hidden) closeOverlay(); });
    overlay.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const focusable = [...overlay.querySelectorAll('button, video[controls]')];
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  // "Request a proposal" on an offer preselects it in the brief form.
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-need]");
    const sel = $("#f-need");
    if (!a || !sel) return;
    [...sel.options].forEach(o => { if (o.text === a.dataset.need) sel.value = o.value; });
  });

  // Brief form: compose the message and hand it to WhatsApp. Nothing is stored or sent from here.
  const form = $("#brief-form");
  if (form) {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const d = form.dataset;
      const fields = form.elements;
      const nameField = fields.namedItem('name'), messageField = fields.namedItem('msg');
      const name = nameField.value.trim(), company = fields.namedItem('company').value.trim(), msg = messageField.value.trim();
      nameField.setAttribute('aria-invalid', String(!name));
      messageField.setAttribute('aria-invalid', String(!msg));
      nameField.setAttribute('aria-describedby', 'form-msg');
      messageField.setAttribute('aria-describedby', 'form-msg');
      if (!name || !msg) { $("#form-msg").textContent = d.missing; (name ? messageField : nameField).focus(); return; }
      $("#form-msg").textContent = "";
      const text = `${d.hello} ${name}${company ? ` ${d.from} ${company}` : ""}. ${d.about} ${fields.namedItem('need').value}.\n\n${msg}`;
      const url = `https://wa.me/${d.wa}?text=${encodeURIComponent(text)}`;
      window.location.assign(url);
    });
  }

  // Copy buttons.
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    const text = b.dataset.copy, status = $("#copy-status");
    const ok = () => { if (status) status.textContent = body.dataset.copied + text; };
    const fail = () => {
      if (status) status.textContent = body.dataset.copyFail;
      const v = b.closest(".cbox") && b.closest(".cbox").querySelector(".value");
      if (!v) return;
      const r = document.createRange(); r.selectNodeContents(v);
      const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    try { navigator.clipboard.writeText(text).then(ok, fail); } catch (err) { fail(); }
  });
})();
