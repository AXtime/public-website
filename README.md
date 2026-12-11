# public-website

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AXtime/public-website/badge)](https://scorecard.dev/viewer/?uri=github.com/AXtime/public-website)

The [axti.me](https://axti.me) website. GitHub Pages builds it with Jekyll from the `main` branch.

- `index.html`, `mission.html`, `download.html`: the pages (the part between the header and footer).
- `download.js`: fills in the download page from the GitHub API (newest release, prereleases included); without it the links go to the releases page.
- `_layouts/default.html`: the page shell every page uses (`<head>`, header, footer).
- `_includes/header.html`, `_includes/footer.html`: the one shared header and footer. Change the menu here, not in a page.
- `style.css`: all styles.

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
