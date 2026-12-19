// On-page navigation for the Features page (features.html).
// Lights the chip for the section on screen, and fills the "All features"
// panel from the page's own headings, so it never falls out of step.
(() => {
  const nav = document.querySelector('.feature-nav');
  if (!nav) return;
  const chips = [...nav.querySelectorAll('.feature-nav-links a')];
  const sections = chips.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

  // "All features": one column per section, one link per feature (h3 with an id).
  const index = nav.querySelector('.feature-index');
  const panel = nav.querySelector('.feature-index-panel');
  for (const section of sections) {
    const features = [...section.querySelectorAll('h3[id]')];
    const group = document.createElement('div');
    const title = document.createElement('h2');
    const titleLink = document.createElement('a');
    titleLink.href = `#${section.id}`;
    titleLink.textContent = chips.find((a) => a.getAttribute('href') === `#${section.id}`).textContent;
    title.append(titleLink);
    group.append(title);
    if (features.length) {
      const list = document.createElement('ul');
      for (const h of features) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = h.textContent;
        li.append(a);
        list.append(li);
      }
      group.append(list);
    }
    panel.append(group);
  }
  index.hidden = false;

  // Close the panel after a pick, on Escape and on a click outside it.
  panel.addEventListener('click', (e) => {
    if (e.target.closest('a')) index.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && index.open) {
      index.open = false;
      index.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (index.open && !index.contains(e.target)) index.open = false;
  });

  // Light the chip of the last section whose top has passed under the bar.
  const setCurrent = () => {
    const line = nav.getBoundingClientRect().bottom + 24;
    let current = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s;
    // At the very bottom, the last section is the one being read.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = sections[sections.length - 1];
    }
    for (const a of chips) {
      const on = current && a.getAttribute('href') === `#${current.id}`;
      if (on) {
        if (a.getAttribute('aria-current') !== 'true') {
          a.setAttribute('aria-current', 'true');
          // Keep the lit chip in view when the chips scroll sideways.
          const row = a.parentElement;
          const left = a.offsetLeft - row.offsetLeft;
          if (left < row.scrollLeft || left + a.offsetWidth > row.scrollLeft + row.clientWidth) {
            row.scrollTo({ left: left - 16, behavior: 'smooth' });
          }
        }
      } else {
        a.removeAttribute('aria-current');
      }
    }
  };
  let queued = false;
  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        setCurrent();
      });
    },
    { passive: true },
  );
  window.addEventListener('resize', setCurrent);
  setCurrent();
})();
