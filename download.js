// Download page: find the newest AXti.me RM releases and point the links at their files.
// Two channels: Stable is the newest full release, Preview the newest prerelease (shown
// only when it's newer than Stable). GitHub's /releases/latest skips prereleases, so read
// the list instead. That API allows 60 requests an hour per network address, which visitors
// behind one address share, so when it doesn't answer, the version comes from the repository's
// files (no such limit there). If that fails too, the page still names the visitor's computer
// and the file to pick, and its links go to the releases page.
(() => {
  const API = 'https://api.github.com/repos/AXtime/axtime-rm/releases?per_page=30';
  const RAW = 'https://raw.githubusercontent.com/AXtime/axtime-rm';
  const RELEASES = 'https://github.com/AXtime/axtime-rm/releases';
  const TIMEOUT_MS = 8000;
  const CACHE_KEY = 'axtime-releases';
  const CACHE_MS = 10 * 60 * 1000;

  /** The builds we offer, by the end of the asset name, and whose next steps they need. */
  const BUILDS = {
    win: { asset: 'win-x64.zip', label: 'Windows', system: 'windows' },
    macArm: { asset: 'darwin-arm64.zip', label: 'Mac with Apple silicon', system: 'mac' },
    macIntel: { asset: 'darwin-x64.zip', label: 'Mac with Intel', system: 'mac' },
    pi: { asset: 'linux-arm64.tar.gz', label: 'Raspberry Pi', system: 'pi' },
    linux: { asset: 'linux-x64.tar.gz', label: 'Linux PC', system: 'linux' },
  };

  const $ = (id) => document.getElementById(id);

  const slim = (r) =>
    r && {
      tag: r.tag_name,
      prerelease: r.prerelease,
      published: r.published_at,
      url: r.html_url,
      assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
    };

  async function get(url, headers) {
    // Not AbortSignal.timeout: older browsers don't have it.
    const controller = new AbortController();
    setTimeout(() => controller.abort(), TIMEOUT_MS);
    const { signal } = controller;
    let res = await fetch(url, { headers, signal });
    // GitHub sometimes answers 503 for a moment, and the browser can keep that answer.
    if (res.status >= 500) res = await fetch(url, { headers, signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
  }

  /** { stable, preview }: either can be null. */
  async function loadChannels() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.channels;
    } catch (e) {}
    const list = (await get(API, { Accept: 'application/vnd.github+json' }))
      .filter((r) => !r.draft && r.published_at)
      .sort((a, b) => b.published_at.localeCompare(a.published_at));
    const stable = list.find((r) => !r.prerelease) || null;
    const newest = list[0];
    const preview = newest && newest.prerelease ? newest : null;
    if (!stable && !preview) throw new Error('No releases yet');
    const channels = { stable: slim(stable), preview: slim(preview) };
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), channels }));
    } catch (e) {}
    return channels;
  }

  /**
   * The newest release without the API: the version on main, once it's tagged. It has no
   * date or file sizes, and says nothing about the other channel.
   */
  async function loadNewest() {
    const { version } = await get(`${RAW}/main/package.json`);
    const tag = `v${version}`;
    // main gets its new version a little before the release is tagged.
    await get(`${RAW}/${tag}/package.json`);
    const file = (name) => ({ name, url: `${RELEASES}/download/${tag}/${name}` });
    const ends = [...document.querySelectorAll('.dl-file')].map((card) => card.dataset.asset);
    return {
      tag,
      prerelease: version.includes('-'),
      url: `${RELEASES}/tag/${tag}`,
      assets: [...ends.map((end) => file(`axtime-${version}-${end}`)), file('SHA256SUMS')],
    };
  }

  /** The CPU architecture ('arm' or 'x86') where the browser says (Chromium only), else ''. */
  async function architecture() {
    try {
      const uaData = navigator.userAgentData;
      if (uaData && uaData.getHighEntropyValues) {
        return (await uaData.getHighEntropyValues(['architecture'])).architecture || '';
      }
    } catch (e) {}
    return '';
  }

  /**
   * Which build fits this computer: { key, alt, sure }. When the browser can't tell
   * which of two builds fits (Mac: Apple silicon or Intel; Linux: Pi or PC), sure is
   * false and the page offers both equally. Null for a phone or tablet.
   */
  async function detectBuild() {
    const uaData = navigator.userAgentData;
    const ua = navigator.userAgent;
    const platform = (uaData && uaData.platform) || navigator.platform || '';
    if (/iPhone|iPad|iPod|Android/i.test(ua) || (uaData && uaData.mobile)) return null;
    // iPadOS reports itself as a Mac; a touch screen gives it away.
    if (/Mac/i.test(platform) && navigator.maxTouchPoints > 1) return null;
    if (/Win/i.test(platform)) return { key: 'win', sure: true };
    const arch = await architecture();
    if (/Mac/i.test(platform)) {
      if (arch === 'x86') return { key: 'macIntel', alt: 'macArm', sure: true };
      if (arch === 'arm') return { key: 'macArm', alt: 'macIntel', sure: true };
      // Safari and Firefox don't say; Intel Macs report the same as Apple silicon.
      return { key: 'macArm', alt: 'macIntel', sure: false };
    }
    if (/Linux|X11|CrOS/i.test(platform + ua)) {
      if (arch === 'arm') return { key: 'pi', alt: 'linux', sure: true };
      if (arch === 'x86') return { key: 'linux', alt: 'pi', sure: true };
      // Chromium on a Pi reports "Linux x86_64" in its user agent, so the user agent
      // can only prove arm, never x86.
      if (/aarch64|arm/i.test(platform + ua)) return { key: 'pi', alt: 'linux', sure: true };
      return { key: 'linux', alt: 'pi', sure: false };
    }
    return null;
  }

  const fileText = (a) => (a.size ? `${a.name} · ${Math.round(a.size / 1e6)} MB` : a.name);
  const findAsset = (release, end) => release.assets.find((a) => a.name.endsWith(`-${end}`));

  /** Name the visitor's computer and its file before (or without) knowing the release. */
  function showComputer(pick) {
    if (!pick) return;
    const build = BUILDS[pick.key];
    const alt = BUILDS[pick.alt];
    const family = pick.key.startsWith('mac') ? 'Mac' : 'Linux';
    $('dl-title').textContent = `For ${pick.sure ? build.label : family}`;
    $('dl-hint').textContent = pick.sure
      ? `On the releases page, pick the file ending in ${build.asset}.`
      : `On the releases page, pick the file ending in ${build.asset} (${build.label}) or ${alt.asset} (${alt.label}).`;
    if (pick.sure) markMatch(build);
  }

  const markMatch = (build) =>
    document.querySelector(`.dl-file[data-asset="${build.asset}"]`)?.classList.add('dl-match');

  /** Point the page at one release. */
  function show(release, channel, pick) {
    const version = release.tag.replace(/^v/, '');
    const date =
      release.published &&
      new Date(release.published).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

    for (const tab of document.querySelectorAll('#dl-channels button')) {
      tab.setAttribute('aria-selected', String(tab.dataset.channel === channel));
    }
    $('dl-version').textContent = `Version ${version}`;
    $('dl-date').textContent = date ? `Released ${date}` : '';
    $('dl-all-version').textContent = `version ${version}`;
    $('dl-pre').textContent = /-beta/.test(release.tag) ? 'Beta' : 'Alpha';
    $('dl-pre').hidden = !release.prerelease;
    $('dl-warn').hidden = !release.prerelease;
    const sums = release.assets.find((a) => a.name === 'SHA256SUMS');
    $('dl-sums').href = sums ? sums.url : release.url;

    for (const card of document.querySelectorAll('.dl-file')) {
      const asset = findAsset(release, card.dataset.asset);
      card.href = asset ? asset.url : release.url;
      card.querySelector('.dl-name').textContent = asset ? fileText(asset) : card.dataset.asset;
      card.classList.remove('dl-match');
    }

    const main = pick && findAsset(release, BUILDS[pick.key].asset);
    const alt = pick && pick.alt && findAsset(release, BUILDS[pick.alt].asset);
    $('dl-alt').hidden = true;
    $('dl-second').hidden = true;
    if (!main) {
      $('dl-title').textContent = 'Download it on your computer';
      $('dl-hint').textContent =
        'RM runs on a Windows or Mac laptop, a Linux PC or a Raspberry Pi. Phones and tablets open it over the event Wi-Fi, so there is nothing to install on them.';
      $('dl-main').textContent = 'See all downloads';
      $('dl-main').href = '#all-downloads';
      return;
    }
    const build = BUILDS[pick.key];
    if (!pick.sure && alt) {
      // Two builds could fit and the browser can't say which: offer both equally.
      const isMac = pick.key.startsWith('mac');
      $('dl-title').textContent = isMac ? 'For Mac' : 'For Linux';
      $('dl-hint').textContent = isMac
        ? 'Not sure which? Apple menu → About This Mac lists a Chip (Apple silicon) or an Intel Processor.'
        : 'Pick the build for your computer: a Raspberry Pi 4 or 5, or a 64-bit Intel or AMD PC.';
      $('dl-main').textContent = build.label;
      $('dl-main').href = main.url;
      $('dl-second').textContent = BUILDS[pick.alt].label;
      $('dl-second').href = alt.url;
      $('dl-second').hidden = false;
      return;
    }
    $('dl-title').textContent = `For ${build.label}`;
    $('dl-hint').textContent = fileText(main);
    $('dl-main').textContent = `Download for ${build.label}`;
    $('dl-main').href = main.url;
    markMatch(build);
    if (alt) {
      $('dl-alt').textContent = `Or ${BUILDS[pick.alt].label}`;
      $('dl-alt').href = alt.url;
      $('dl-alt').hidden = false;
    }
  }

  /** Show the next steps for one kind of computer. */
  function showSteps(system) {
    for (const tab of document.querySelectorAll('#start-tabs button')) {
      const on = tab.dataset.system === system;
      tab.setAttribute('aria-selected', String(on));
      $(`start-${tab.dataset.system}`).hidden = !on;
    }
  }

  /**
   * After a click on one of our files, bring up that computer's next steps with the file's
   * real name in the commands. A page can't see when a download finishes, so this happens as
   * it starts. Links that open GitHub instead (no release found) are left alone.
   */
  function onDownload(event) {
    const link = event.target.closest('a[href*="/releases/download/"]');
    const build = link && Object.values(BUILDS).find((b) => link.href.endsWith(`-${b.asset}`));
    if (!build) return;
    const name = link.href.split('/').pop();
    const folder = name.replace(/\.(zip|tar\.gz)$/, '');
    for (const span of $(`start-${build.system}`).querySelectorAll('.start-folder')) {
      span.textContent = folder;
    }
    $('start-file').textContent = name;
    $('start-again').href = link.href;
    $('start-status').hidden = false;
    showSteps(build.system);
    // In the address, so a reload or a shared link opens the same steps.
    history.replaceState(null, '', `#start-${build.system}`);
    $('next-steps').scrollIntoView();
    $('start-title').focus({ preventScroll: true });
  }

  function setUpSteps(pick, loaded) {
    const tabs = [...document.querySelectorAll('#start-tabs button')];
    const linked = tabs.find((tab) => location.hash === `#start-${tab.dataset.system}`);
    showSteps(linked ? linked.dataset.system : pick ? BUILDS[pick.key].system : 'windows');
    $('start-tabs').hidden = false;
    $('next-steps').classList.add('start-tabbed');
    for (const tab of tabs) tab.addEventListener('click', () => showSteps(tab.dataset.system));
    if (linked) {
      $('next-steps').scrollIntoView();
      // The release details arrive above the steps and push them down: go back to them,
      // unless the visitor has moved on by then.
      let moved = false;
      for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
        addEventListener(type, () => (moved = true), { once: true, passive: true });
      }
      loaded.then(() => moved || $('next-steps').scrollIntoView());
    }
    document.addEventListener('click', onDownload);
  }

  async function main() {
    const pick = await detectBuild();
    showComputer(pick);
    const loaded = showReleases(pick);
    setUpSteps(pick, loaded);
  }

  async function showReleases(pick) {
    let channels;
    try {
      channels = await loadChannels();
    } catch (e) {
      try {
        const release = await loadNewest();
        show(release, release.prerelease ? 'preview' : 'stable', pick);
        // This source can't tell whether the files are up yet or if there's a stable release.
        $('dl-list-note').hidden = false;
      } catch (e2) {} // Keep the links to the releases page.
      return;
    }

    // The switch only shows when there's a preview newer than the stable release.
    if (channels.preview) {
      $('dl-channels').hidden = false;
      if (!channels.stable) {
        $('dl-tab-stable').disabled = true;
        $('dl-tab-stable').textContent = 'Stable: coming soon';
        $('dl-channel-note').textContent =
          'There is no stable release of RM 3 yet. The preview is the newest test build.';
        $('dl-channel-note').hidden = false;
      }
      for (const tab of document.querySelectorAll('#dl-channels button')) {
        tab.addEventListener('click', () => {
          const { channel } = tab.dataset;
          if (channels[channel]) show(channels[channel], channel, pick);
        });
      }
    }
    const first = channels.stable ? 'stable' : 'preview';
    show(channels[first], first, pick);
  }

  main();
})();
