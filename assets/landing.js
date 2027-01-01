(() => {
  const home = document.querySelector('.portfolio-home');
  if (!home) return;
  const tabs = [...home.querySelectorAll('.cap-tabs .cap-tab')];
  const panels = [...home.querySelectorAll('.cap-panels > .cap-panel')];
  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus();
    home.dispatchEvent(new CustomEvent('capabilitychange'));
  }
  if (tabs.length && tabs.length === panels.length) {
    home.querySelector('.cap-panels').classList.add('enhanced');
    selectTab(0);
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(index));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next !== undefined) { event.preventDefault(); selectTab(next, true); }
      });
    });
    home.querySelectorAll('[data-capability]').forEach(link => {
      link.addEventListener('click', () => {
        const index = tabs.findIndex(tab => tab.id === `tab-${link.dataset.capability}`);
        if (index !== -1) selectTab(index);
      });
    });
  }
  // Keep previously shared collection links usable after moving the full archive.
  const hash = window.location.hash;
  if (hash && !document.getElementById(hash.slice(1)) && /^(#pieza-[a-z-]+|#sala-[23])$/.test(hash)) {
    window.location.replace((document.documentElement.lang === 'en' ? '/en/projects' : '/proyectos') + hash);
  }
})();
