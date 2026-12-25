# public-website

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AXtime/public-website/badge)](https://scorecard.dev/viewer/?uri=github.com/AXtime/public-website)

The [axti.me](https://axti.me) website. GitHub Pages builds it with Jekyll from the `main` branch.

- `index.html`, `mission.html`, `download.html`: the pages (the part between the header and footer).
- `download.js`: fills in the download page from the GitHub API (newest release, prereleases included), or from the version in the axtime-rm repository when the API doesn't answer; without either the links go to the releases page. After a download is clicked it brings up the next steps for that computer (in `download.html`; keep them in line with axtime-rm's `docs/quick-start.md` and `docs/raspberry-pi.md`).
- `_layouts/default.html`: the page shell every page uses (`<head>`, header, footer).
- `_includes/header.html`, `_includes/footer.html`: the one shared header and footer. Change the menu here, not in a page.
- `style.css`: all styles.
- `_data/faq.yml`: the questions and answers on the home page. The same list goes into the page's structured data, so search engines and AI assistants read what visitors see.

## Search engines and AI assistants

- Every page gets a canonical address, a description, share cards (Open Graph and Twitter) with `media/axtime-share.png`, and JSON-LD structured data (`_includes/structured-data.html`) from `_layouts/default.html`. Write each page's `title` and `description` as plain facts: they are what search results and AI answers quote.
- `sitemap.xml` lists every page by itself; `robots.txt` lets every crawler in, AI ones included, and points to the sitemap.
- `llms.txt` is a short plain-text summary of AXti.me with links to the docs, source and releases, for AI assistants. Update its facts when they change (for example when RM 3 leaves alpha), along with `_data/faq.yml`.

Every page loads Cloudflare Web Analytics (cookieless page-view counts) from `_layouts/default.html`. The token in it is public; a page that doesn't use the default layout isn't counted.

A new page starts with front matter like the existing pages:

```
---
layout: default
title: "Page title — AXti.me"
description: "One sentence for search results."
---
```

To preview locally: `gem install jekyll`, then `jekyll serve` and open http://localhost:4000.
