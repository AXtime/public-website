// The home page's share button: the system share sheet where there is one, else copy the link.
// In its own file, not inline, so the site's Content-Security-Policy can refuse inline scripts.
document.getElementById('share')?.addEventListener('click', async () => {
  const url = 'https://axti.me';
  const label = document.getElementById('share-label');
  try {
    if (navigator.share) {
      await navigator.share({ title: 'AXti.me RM is now open source', url });
    } else {
      await navigator.clipboard.writeText(url);
      label.textContent = 'Link copied ✓';
      setTimeout(() => {
        label.textContent = 'Copy the link →';
      }, 2000);
    }
  } catch {
    // The person closed the share sheet, or the clipboard was refused: nothing to do.
  }
});
