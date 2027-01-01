(() => {
  const root = document.querySelector('[data-work-method]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[data-method-choice]')];
  const panels = [...root.querySelectorAll('[data-method-panel]')];
  const previous = root.querySelector('[data-method-prev]');
  const next = root.querySelector('[data-method-next]');
  let current = 0;
  root.classList.add('method-ready');
  root.querySelector('.method-nav').setAttribute('role', 'tablist');
  root.querySelector('.method-nav').setAttribute('aria-orientation', 'vertical');
  root.querySelector('.method-controls').hidden = false;
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    tab.addEventListener('click', event => { event.preventDefault(); select(i); });
    tab.addEventListener('keydown', event => {
      let index;
      if (['ArrowRight', 'ArrowDown'].includes(event.key)) index = (i + 1) % tabs.length;
      if (['ArrowLeft', 'ArrowUp'].includes(event.key)) index = (i + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') index = 0;
      if (event.key === 'End') index = tabs.length - 1;
      if (event.key === ' ') index = i;
      if (index !== undefined) { event.preventDefault(); select(index, true); }
    });
  });
  function select(index, focus = false) {
    current = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    previous.disabled = index === 0;
    next.firstChild.textContent = (index === tabs.length - 1 ? next.dataset.againLabel : next.dataset.nextLabel) + ' ';
    root.querySelector('[data-method-count]').textContent = `0${index + 1} / 0${tabs.length}`;
    if (focus) tabs[index].focus();
  }
  function advance(index) {
    select(index);
    panels[index].focus({preventScroll: true});
    if (panels[index].getBoundingClientRect().top < 100) {
      panels[index].scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  }
  previous.addEventListener('click', () => advance(Math.max(0, current - 1)));
  next.addEventListener('click', () => advance((current + 1) % tabs.length));
  function fromHash() {
    const index = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (index >= 0) select(index);
  }
  window.addEventListener('hashchange', fromHash);
  document.querySelectorAll('[data-capability]').forEach(link => {
    link.addEventListener('click', () => {
      const index = panels.findIndex(panel => panel.id === `method-${link.dataset.capability}`);
      if (index >= 0) select(index);
    });
  });
  select(0);
  fromHash();
})();
