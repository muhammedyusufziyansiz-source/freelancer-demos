# Freelancer.com concept demos

Three working concept sites built for three Freelancer.com listings (Dec 2026). Every brand, person,
price and phone number in them is fictional sample content, and each page says so.

| Folder | Listing | What it shows |
| --- | --- | --- |
| `cleaning/` | Local Cleaning Website With Quotes | "Fennick Cleaning": home, 4 service pages, 4 town pages (local SEO), quote form with photo upload |
| `portfolio/` | Client-Ready Portfolio Website | "Mira Kade": work index with filter and live preview, 6 case-study pages, dark theme, contact form |
| `homepage/` | Refresh Homepage User Experience | "Jobwell": redesigned SaaS homepage with a working schedule demo and a "Show UX notes" layer explaining each decision |

The homepage demo is an *after* only. A real before/after needs the client's current site.

## How it's built

- Plain HTML, CSS and JavaScript. No framework, no runtime dependencies, works on any static host.
- Content and configuration live in JSON (`*/content/*.json`): services, towns, FAQ, projects, plans, form options, UX notes.
  `build.mjs` in each folder turns that JSON into static pages in `dist/`. Node 18+ needed, nothing to install.
- Fonts are self-hosted (Archivo, Schibsted Grotesk, Onest; SIL Open Font License).

```
node cleaning/build.mjs
node portfolio/build.mjs
node homepage/build.mjs
```

## Forms

All three forms work end to end in **demo mode**: validation, error messages, sending state, success state.
In demo mode nothing leaves the browser, and the success message says so.

To make a form real, put an endpoint in the JSON (`quoteForm.endpoint`, `contact.endpoint`, `signup.endpoint`).
The form then POSTs `multipart/form-data` (the quote form includes the photos) and shows its error state if the
server answers with an error. Any form backend works (for example Formspree, Basin, a Cloudflare Worker or the
client's own server). None is set up, because each needs an account and some are paid.

## Tests

`test/run-tests.mjs` builds the three sites, serves them locally and drives them in headless Chromium:
every page at desktop and mobile width (console errors, horizontal overflow, broken internal links, labels,
one h1, title and description), the full quote form (prefill, validation, photos add/remove/reject,
summary, demo success, real backend success with multipart upload, backend failure), portfolio filter,
preview, theme persistence, copy email and contact form, homepage schedule demo, UX notes, pricing → form,
trial form success and failure.

```
cd test
npm install
npm test        # last run: 165/165 checks passed (see last-run.json)
```

## Publishing

`baseUrl` in each JSON is set for GitHub Pages at
`https://muhammedyusufziyansiz-source.github.io/freelancer-demos/<site>/`.
To publish, put each `dist/` folder's contents in a `freelancer-demos` repo under `cleaning/`, `portfolio/`
and `homepage/`, and turn on Pages. Note that GitHub Pages only uses a `404.html` at the repo root, so the
per-site 404 pages are used only when a site is hosted on its own.
