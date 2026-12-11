// Download page: find the newest AXti.me RM releases and point the links at their files.
// Two channels: Stable is the newest full release, Preview the newest prerelease (shown
// only when it's newer than Stable). GitHub's /releases/latest skips prereleases, so read
// the list instead. If anything fails, the page keeps its links to the releases page.
(() => {
  const API = 'https://api.github.com/repos/AXtime/axtime-rm/releases?per_page=30';
  const CACHE_KEY = 'axtime-releases';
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

  const slim = (r) =>
    r && {
      tag: r.tag_name,
      prerelease: r.prerelease,
      published: r.published_at,
      url: r.html_url,
      assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
    };

  /** { stable, preview }: either can be null. */
  async function loadChannels() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.channels;
    } catch (e) {}
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const list = (await res.json())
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

  const sizeText = (bytes) => `${Math.round(bytes / 1e6)} MB`;
  const findAsset = (release, end) => release.assets.find((a) => a.name.endsWith(`-${end}`));

  /** Point the page at one channel's release. */
  function show(channel, pick, channels) {
    const release = channels[channel];
    const version = release.tag.replace(/^v/, '');
    const date = new Date(release.published).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    for (const tab of document.querySelectorAll('.dl-channels button')) {
      tab.setAttribute('aria-selected', String(tab.dataset.channel === channel));
    }
    $('dl-version').textContent = `Version ${version}`;
    $('dl-date').textContent = `Released ${date}`;
    $('dl-all-version').textContent = `version ${version}`;
    $('dl-pre').hidden = !release.prerelease;
    $('dl-warn').hidden = !release.prerelease;
    $('dl-notes').href = release.url;
    const sums = release.assets.find((a) => a.name === 'SHA256SUMS');
    $('dl-sums').href = sums ? sums.url : release.url;

    for (const card of document.querySelectorAll('.dl-file')) {
      const asset = findAsset(release, card.dataset.asset);
      card.href = asset ? asset.url : release.url;
      card.querySelector('.dl-name').textContent = asset
        ? `${asset.name} · ${sizeText(asset.size)}`
        : card.dataset.asset;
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
    $('dl-hint').textContent = `${main.name} · ${sizeText(main.size)}`;
    $('dl-main').textContent = `Download for ${build.label}`;
    $('dl-main').href = main.url;
    document.querySelector(`.dl-file[data-asset="${build.asset}"]`)?.classList.add('dl-match');
    if (alt) {
      $('dl-alt').textContent = `Or ${BUILDS[pick.alt].label}`;
      $('dl-alt').href = alt.url;
      $('dl-alt').hidden = false;
    }
  }

  async function main() {
    let channels;
    try {
      channels = await loadChannels();
    } catch (e) {
      return; // Keep the links to the releases page.
    }
    const pick = await detectBuild();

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
      for (const tab of document.querySelectorAll('.dl-channels button')) {
        tab.addEventListener('click', () => {
          if (channels[tab.dataset.channel]) show(tab.dataset.channel, pick, channels);
        });
      }
    }
    show(channels.stable ? 'stable' : 'preview', pick, channels);
  }

  main();
})();
