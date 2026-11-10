# Website content

`node scripts/build-site.mjs` builds the whole site into `dist-site/`; the **Deploy site** workflow does this, tests
it (`tests/e2e/site.mjs`) and publishes it on every push that changes the site or the converter.

- Hand-made pages: `site/index.html` (home), `site/privacy/`, `site/try/`, `site/404.html`.
- `tools.mjs`: the free tools (`/tools/<slug>/` and the Hindi `/hi/tools/<slug>/`). Each has its presets (the limits
  people can tap), the controls for their own limits, the text in English and Hindi, and its questions.
- `exams.mjs`: the exam guides (`/exams/<slug>/`). Each upload has a plain-language `spec` and the `rule` the tool
  uses.
- `seasons.mjs`: when each exam's form usually opens, for the daily SEO report (not shown on the site). Add
  `confirmed` dates only from the official notice.

## Pictures

Icons, the little file pictures, the "rejected → accepted" picture of each tool, exam badges and the size diagram of
each upload are drawn in `scripts/site-art.mjs` (inline SVG, no downloads). A new tool needs an entry in `TOOL_ART`
there; exams and uploads get theirs automatically. Share images (`/og/*.png`) are made by the build.

## Adding an exam

Copy one entry in `exams.mjs`, change `slug`, `name`, `edition`, `checked`, `official`, the texts and `docs`. Use the
**official notification** for the limits. Where published guides disagree, say so in `spec` and choose limits that
fit all of them (see NEET's signature). Push: the page, the sitemap and the links from other pages are made for you.

## Every form season

The daily SEO report warns about 3 weeks ahead (`seasons.mjs`), and the Monday run updates the guide from the official
notice when it can read it; those changes merge themselves only after the checks in AUTOMATION.md. If it can't, open the
official notice yourself, update `edition`, `checked` and anything that changed, and push. A wrong limit costs people
their application and costs the site Google's trust.

## After a deploy that adds pages

The daily run re-submits the sitemap to Google and sends changed pages to Bing (IndexNow) by itself. For an important
new page you can still use Search Console → URL inspection → "Request indexing" (Google offers no API for this).
Bing Webmaster Tools can import the site from Search Console.
