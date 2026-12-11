// Download page: find the newest AXti.me RM release and point the links at its files.
// GitHub's /releases/latest skips prereleases, so read the list and take the newest
// published one, prerelease or not. If anything fails, the page keeps its links to the
// releases page.
(() => {
  const API = 'https://api.github.com/repos/AXtime/axtime-rm/releases?per_page=10';
  const CACHE_KEY = 'axtime-latest-release';
  const CACHE_MS = 10 * 60 * 1000;

  /** The builds we offer, by the end of the asset name. */
  const BUILDS = {
    win: { asset: 'win-x64.zip', label: 'Windows' },
    macArm: { asset: 'darwin-arm64.zip', label: 'Mac with Apple silicon' },
    macIntel: { asset: 'darwin-x64.zip', label: 'Mac with Intel' },
    pi: { asset: 'linux-arm64.tar.gz', label: 'Raspberry Pi' },
    linux: { asset: 'linux-x64.tar.gz', label: 'Linux PC' },
  };

  const $ = (id) => document.getElementById(id);

  async function loadRelease() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.release;
    } catch (e) {}
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const list = await res.json();
    const release = list
      .filter((r) => !r.draft && r.published_at)
      .sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
    if (!release) throw new Error('No releases yet');
    const slim = {
      tag: release.tag_name,
      prerelease: release.prerelease,
      published: release.published_at,
      url: release.html_url,
      assets: release.assets.map((a) => ({
        name: a.name,
        size: a.size,
        url: a.browser_download_url,
      })),
    };
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), release: slim }));
    } catch (e) {}
    return slim;
  }

  /** Which build fits this computer, or null for a phone or tablet. */
  async function detectBuild() {
    const uaData = navigator.userAgentData;
    const ua = navigator.userAgent;
    const platform = (uaData && uaData.platform) || navigator.platform || '';
    if (/iPhone|iPad|iPod|Android/i.test(ua) || (uaData && uaData.mobile)) return null;
    // iPadOS reports itself as a Mac; a touch screen gives it away.
    if (/Mac/i.test(platform) && navigator.maxTouchPoints > 1) return null;
    if (/Win/i.test(platform)) return { key: 'win' };
    if (/Mac/i.test(platform)) {
      // Only Chromium browsers can say Intel or Apple silicon; most Macs sold since
      // 2020 are Apple silicon, so that's the default with Intel offered beside it.
      try {
        if (uaData && uaData.getHighEntropyValues) {
          const { architecture } = await uaData.getHighEntropyValues(['architecture']);
          if (architecture === 'x86') return { key: 'macIntel', alt: 'macArm' };
          if (architecture === 'arm') return { key: 'macArm', alt: 'macIntel' };
        }
      } catch (e) {}
      return { key: 'macArm', alt: 'macIntel' };
    }
    if (/Linux|X11|CrOS/i.test(platform + ua)) {
      if (/aarch64|arm/i.test(platform + ua)) return { key: 'pi', alt: 'linux' };
      return { key: 'linux', alt: 'pi' };
    }
    return null;
  }

  const sizeText = (bytes) => `${Math.round(bytes / 1e6)} MB`;
  const findAsset = (release, end) => release.assets.find((a) => a.name.endsWith(`-${end}`));

  async function main() {
    let release;
    try {
      release = await loadRelease();
    } catch (e) {
      return; // Keep the links to the releases page.
    }
    const version = release.tag.replace(/^v/, '');
    const date = new Date(release.published).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    $('dl-version').textContent = `Version ${version}`;
    $('dl-date').textContent = `Released ${date}`;
    $('dl-all-version').textContent = `version ${version}`;
    $('dl-pre').hidden = !release.prerelease;
    $('dl-warn').hidden = !release.prerelease;
    $('dl-notes').href = release.url;
    const sums = release.assets.find((a) => a.name === 'SHA256SUMS');
    if (sums) $('dl-sums').href = sums.url;

    for (const card of document.querySelectorAll('.dl-file')) {
      const asset = findAsset(release, card.dataset.asset);
      if (!asset) continue;
      card.href = asset.url;
      card.querySelector('.dl-name').textContent = `${asset.name} · ${sizeText(asset.size)}`;
    }

    const pick = await detectBuild();
    const main = pick && findAsset(release, BUILDS[pick.key].asset);
    if (!main) {
      $('dl-title').textContent = 'Download it on your computer';
      $('dl-hint').textContent =
        'RM runs on a Windows or Mac laptop, a Linux PC or a Raspberry Pi. Phones and tablets open it over the event Wi-Fi, so there is nothing to install on them.';
      $('dl-main').textContent = 'See all downloads';
      $('dl-main').href = '#all-downloads';
      return;
    }
    const build = BUILDS[pick.key];
    $('dl-title').textContent = `For ${build.label}`;
    $('dl-hint').textContent = `${main.name} · ${sizeText(main.size)}`;
    $('dl-main').textContent = `Download for ${build.label}`;
    $('dl-main').href = main.url;
    document.querySelector(`.dl-file[data-asset="${build.asset}"]`)?.classList.add('dl-match');
    const alt = pick.alt && findAsset(release, BUILDS[pick.alt].asset);
    if (alt) {
      $('dl-alt').textContent = `Or ${BUILDS[pick.alt].label}`;
      $('dl-alt').href = alt.url;
      $('dl-alt').hidden = false;
    }
  }

  main();
})();
