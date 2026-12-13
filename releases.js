// Release notes page: list AXti.me RM's releases from GitHub, newest first, with the notes
// GitHub renders from each release's Markdown (made from CHANGELOG.md). GitHub sanitizes
// that HTML; its site-relative links (/AXtime/...) are made absolute to github.com. If anything fails, the page
// keeps its link to the releases page on GitHub.
(() => {
  const API = 'https://api.github.com/repos/AXtime/axtime-rm/releases?per_page=30';
  const REPO = 'https://github.com/AXtime/axtime-rm/blob/main/';
  const CACHE_KEY = 'axtime-release-notes';
  const CACHE_MS = 10 * 60 * 1000;
  const list = document.getElementById('release-list');
  const status = document.getElementById('release-status');

  async function load() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.releases;
    } catch (e) {}
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github.html+json' } });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const releases = (await res.json())
      .filter((r) => !r.draft && r.published_at)
      .sort((a, b) => b.published_at.localeCompare(a.published_at))
      .map((r) => ({
        tag: r.tag_name,
        name: r.name || r.tag_name,
        prerelease: r.prerelease,
        published: r.published_at,
        url: r.html_url,
        html: r.body_html || '',
      }));
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), releases }));
    } catch (e) {}
    return releases;
  }

  const date = (iso) =>
    new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

  function render(releases) {
    if (!releases.length) {
      status.textContent = 'No releases yet.';
      return;
    }
    releases.forEach((r, i) => {
      const item = document.createElement('details');
      item.className = 'card release';
      item.id = r.tag;
      if (i === 0) item.open = true;

      const summary = document.createElement('summary');
      const title = document.createElement('span');
      title.className = 'release-title';
      title.textContent = r.name;
      const meta = document.createElement('span');
      meta.className = 'dl-meta';
      const when = document.createElement('span');
      when.textContent = date(r.published);
      meta.append(when);
      if (r.prerelease) {
        const tag = document.createElement('span');
        tag.className = 'dl-tag';
        tag.textContent = 'Preview';
        meta.append(tag);
      }
      summary.append(title, meta);

      const body = document.createElement('div');
      body.className = 'release-body';
      // GitHub's API returns this HTML already sanitized.
      body.innerHTML = r.html;
      for (const a of body.querySelectorAll('a[href]')) {
        const href = a.getAttribute('href');
        if (href.startsWith('/')) a.href = `https://github.com${href}`;
        else if (!/^(https?:|mailto:|#)/.test(href)) a.href = REPO + href.replace(/^\.\//, '');
      }
      const link = document.createElement('p');
      link.className = 'release-link';
      link.innerHTML = '<a></a>';
      link.firstChild.href = r.url;
      link.firstChild.textContent = `Downloads and details for ${r.tag} on GitHub →`;
      body.append(link);

      item.append(summary, body);
      list.append(item);
    });
    status.hidden = true;
    if (location.hash) document.getElementById(location.hash.slice(1))?.setAttribute('open', '');
  }

  load()
    .then(render)
    .catch(() => {
      status.innerHTML =
        'The release notes couldn’t be loaded. See them on the <a href="https://github.com/AXtime/axtime-rm/releases">releases page on GitHub</a>.';
    });
})();
