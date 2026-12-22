# Freelancer.com concept demos

Six working concept sites built for Freelancer.com listings (Dec 2026). Every brand, person,
price and phone number in them is fictional sample content, and each page says so.

| Folder | Listing | What it shows |
| --- | --- | --- |
| `cleaning/` | Local Cleaning Website With Quotes | "Fennick Cleaning": home, 4 service pages, 4 town pages (local SEO), quote form with photo upload |
| `portfolio/` | Client-Ready Portfolio Website | "Mira Kade": work index with filter and live preview, 6 case-study pages, dark theme, contact form |
| `homepage/` | Refresh Homepage User Experience | "Jobwell": redesigned SaaS homepage with a working schedule demo and a "Show UX notes" layer explaining each decision |
| `mortgage/` | High-End 3D Mortgage Website Redesign | "Larkmoor Home Loans": WebGL 3D hero with SVG fallback, payment estimator, 5-step quote form, 4 loan pages |
| `rentals/` | Interactive Property Management Website | "Quayward Lettings": searchable listings with a linked SVG map, 10 detail pages, 6-step application, landlord and tenant pages |
| `retouch/` | Photo Editing Website and Marketing | "Rangrez Retouch": before/after sliders, upload + package + GST checkout (demo payment), order tracking with ZIP download, social media kit |
| `parts/` | Bionluk: spare-parts e-commerce developer | "Rotil Yedek Parça" (Turkish): garage/fitment flags, OEM search with suggestions, category filters, cart with free-shipping bar and VIN check, bulk CSV upload with row-level report, bulk price preview, Product schema |
| `driving/` | Digital Growth for Driving School Website | "Halvern Driving School": animated permit-to-license road scene, teen/adult packages, 5-step registration with parent details under 18, six local area pages, EN/ES switch, FAQ + LocalBusiness schema, llms.txt |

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
node mortgage/build.mjs
node rentals/build.mjs
node retouch/build.mjs
node driving/build.mjs
node parts/build.mjs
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
node run-mortgage.mjs   # 95/95  (last-run-mortgage.json)
node run-rentals.mjs    # 221/221 (last-run-rentals.json)
node run-retouch.mjs    # 135/135 (last-run-retouch.json)
node run-driving.mjs    # 214/214 (last-run-driving.json)
node run-parts.mjs      # 147/147 (last-run-parts.json)
```

## Publishing

`baseUrl` in each JSON is set for GitHub Pages at
`https://muhammedyusufziyansiz-source.github.io/freelancer-demos/<site>/`.
To publish, put each `dist/` folder's contents in a `freelancer-demos` repo under `cleaning/`, `portfolio/`
and `homepage/`, and turn on Pages. Note that GitHub Pages only uses a `404.html` at the repo root, so the
per-site 404 pages are used only when a site is hosted on its own.
