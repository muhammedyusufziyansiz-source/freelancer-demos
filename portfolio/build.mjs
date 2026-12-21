// Static generator for the portfolio concept demo. Content: content/portfolio.json.
// Usage: node build.mjs   (CONTACT_ENDPOINT=/api/contact node build.mjs to point the form at a backend)
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const data = JSON.parse(await readFile(join(here, 'content/portfolio.json'), 'utf8'));
if (process.env.CONTACT_ENDPOINT !== undefined) data.contact.endpoint = process.env.CONTACT_ENDPOINT;
const { person, site } = data;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catLabel = (id) => (data.categories.find((c) => c.id === id) || {}).label || id;

// Generated cover art: each project gets an abstract composition from its colours and pattern.
function cover(p, cls = 'cover') {
  const { bg, fg, pattern } = p.cover;
  const W = 800, H = 560;
  let g = '';
  switch (pattern) {
    case 'waves':
      for (let i = 0; i < 7; i++) g += `<path d="M0 ${150 + i * 50} Q 100 ${120 + i * 50} 200 ${150 + i * 50} T 400 ${150 + i * 50} T 600 ${150 + i * 50} T 800 ${150 + i * 50}" fill="none" stroke="${fg}" stroke-width="${i === 3 ? 14 : 4}" opacity="${i === 3 ? 1 : 0.55}"/>`;
      break;
    case 'letter':
      g = `<circle cx="400" cy="280" r="170" fill="none" stroke="${fg}" stroke-width="6"/><text x="400" y="355" text-anchor="middle" font-family="Georgia, serif" font-size="230" fill="${fg}">Q</text><line x1="120" y1="500" x2="680" y2="500" stroke="${fg}" stroke-width="2"/>`;
      break;
    case 'bars':
      [180, 260, 120, 330, 220, 380, 150].forEach((h, i) => (g += `<rect x="${110 + i * 85}" y="${470 - h}" width="52" height="${h}" rx="4" fill="${fg}" opacity="${i === 5 ? 1 : 0.45}"/>`));
      break;
    case 'circles':
      [[260, 280, 170], [520, 260, 120], [600, 420, 70]].forEach(([x, y, r], i) => (g += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i === 0 ? fg : 'none'}" stroke="${fg}" stroke-width="6" opacity="${i === 0 ? 0.9 : 1}"/>`));
      break;
    case 'grid':
      for (let x = 0; x < 9; x++) for (let y = 0; y < 6; y++) g += `<rect x="${95 + x * 70}" y="${85 + y * 70}" width="44" height="44" rx="6" fill="${(x * 3 + y) % 7 === 0 ? fg : 'none'}" stroke="${fg}" stroke-width="2" opacity="${(x * 3 + y) % 7 === 0 ? 1 : 0.4}"/>`;
      break;
    case 'lines':
    default:
      for (let i = 0; i < 12; i++) g += `<line x1="${120 + i * 48}" y1="90" x2="${120 + i * 48}" y2="${470 - (i % 4) * 60}" stroke="${fg}" stroke-width="${i === 7 ? 10 : 3}"/>`;
      g += `<line x1="100" y1="470" x2="700" y2="470" stroke="${fg}" stroke-width="3"/>`;
  }
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cover artwork for ${esc(p.title)}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="${bg}"/>${g}</svg>`;
}

const themeScript = `<script>(function(){try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t;}catch(e){}})();</script>`;

function shell({ root, path, title, description, body, scripts = [] }) {
  const canonical = `${site.baseUrl}/${path}`;
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/schibsted-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/styles.css">
${themeScript}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Person', name: person.name, jobTitle: person.role, email: `mailto:${person.email}`, url: site.baseUrl + '/' })}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="name" href="${root}index.html">${esc(person.name)}</a>
    <nav class="nav" aria-label="Main">${data.nav.map((n) => `<a href="${root}index.html${n.href}">${esc(n.label)}</a>`).join('')}</nav>
    <button class="theme-toggle" type="button" aria-label="Switch to dark theme" data-theme-toggle><span class="theme-dot" aria-hidden="true"></span></button>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <p>${esc(person.name)}, ${esc(person.role.toLowerCase())}. <a href="mailto:${person.email}">${esc(person.email)}</a></p>
    <p class="demo-note">${esc(site.demoNotice)}</p>
  </div>
</footer>
<script src="${root}assets/main.js" defer></script>
${scripts.map((s) => `<script src="${root}assets/${s}" defer></script>`).join('')}
</body>
</html>
`;
}

function homePage() {
  const root = './';
  const filters = [{ id: 'all', label: 'All work' }, ...data.categories]
    .map((c, i) => `<button type="button" class="filter" data-filter="${c.id}" aria-pressed="${i === 0}">${esc(c.label)}<span class="count">${c.id === 'all' ? data.projects.length : data.projects.filter((p) => p.category === c.id).length}</span></button>`)
    .join('');
  const rows = data.projects
    .map(
      (p) => `<li class="work-row" data-category="${p.category}">
        <a href="work/${p.slug}/index.html" class="work-link" data-slug="${p.slug}">
          <span class="work-year">${p.year}</span>
          <span class="work-title">${esc(p.title)}</span>
          <span class="work-kind">${esc(p.kind)}</span>
          <span class="work-thumb" aria-hidden="true">${cover(p, 'cover cover-sm')}</span>
        </a>
      </li>`
    )
    .join('');
  const previews = data.projects.map((p) => `<div class="preview-item" data-preview="${p.slug}">${cover(p)}<p>${esc(p.summary)}</p></div>`).join('');
  const c = data.contact;
  const body = `<section class="hero">
  <div class="wrap">
    <p class="status ${person.availability.open ? 'is-open' : ''}"><span class="status-dot" aria-hidden="true"></span>${esc(person.availability.text)}</p>
    <h1>${esc(person.statement)}</h1>
    <div class="hero-foot">
      <p class="hero-intro">${esc(person.role)}. ${esc(person.location)}.</p>
      <div class="hero-actions"><a class="btn btn-solid" href="#work">See selected work</a><a class="btn btn-line" href="#contact">Start a project</a></div>
    </div>
  </div>
</section>

<section class="section" id="work" aria-labelledby="work-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="work-h">Selected work</h2>
      <div class="filters" role="group" aria-label="Filter projects">${filters}</div>
    </div>
    <div class="work-area">
      <ul class="work-list" id="work-list">${rows}</ul>
      <div class="preview" aria-hidden="true">${previews}</div>
    </div>
    <p class="empty" id="work-empty" hidden>No projects in this category yet. <button type="button" class="text-btn" data-filter-reset>Show all work</button></p>
  </div>
</section>

<section class="section section-alt" id="services" aria-labelledby="services-h">
  <div class="wrap">
    <h2 id="services-h">What I can do for you</h2>
    <div class="services">${data.services
      .map((s) => `<div class="service"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`)
      .join('')}</div>
    <h3 class="sub-h">How a project runs</h3>
    <ol class="process">${data.process.map((p) => `<li><h4>${esc(p.title)}</h4><p>${esc(p.text)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="section" id="about" aria-labelledby="about-h">
  <div class="wrap about">
    <div>
      <h2 id="about-h">About</h2>
      <p class="about-text">${esc(person.intro)}</p>
      <h3 class="sub-h">Tools I use daily</h3>
      <ul class="tools">${data.tools.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
    <div>
      <h3 class="sub-h first">Experience</h3>
      <ol class="timeline">${data.experience.map((e) => `<li><span class="tl-years">${esc(e.years)}</span><span class="tl-title">${esc(e.title)}</span><span class="tl-place">${esc(e.place)}</span></li>`).join('')}</ol>
    </div>
  </div>
</section>

<section class="section section-contact" id="contact" aria-labelledby="contact-h">
  <div class="wrap contact">
    <div>
      <h2 id="contact-h">Tell me about your project</h2>
      <p>I reply within two working days. If it isn't a good fit, I'll say so and suggest someone who is.</p>
      <div class="email-box">
        <a href="mailto:${person.email}" class="email-link">${esc(person.email)}</a>
        <button type="button" class="btn btn-line btn-sm" data-copy="${person.email}">Copy email</button>
        <span class="copy-status" role="status" aria-live="polite"></span>
      </div>
    </div>
    <form class="contact-form" id="contact-form" novalidate data-endpoint="${esc(c.endpoint)}">
      <div class="field"><label for="c-name">Your name</label><input id="c-name" name="name" autocomplete="name" required><p class="err" data-err="name"></p></div>
      <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required><p class="err" data-err="email"></p></div>
      <div class="field-row">
        <div class="field"><label for="c-type">Project type</label><select id="c-type" name="type" required><option value="">Choose one</option>${c.projectTypes.map((t) => `<option>${esc(t)}</option>`).join('')}</select><p class="err" data-err="type"></p></div>
        <div class="field"><label for="c-budget">Budget</label><select id="c-budget" name="budget">${c.budgets.map((b) => `<option>${esc(b)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="c-msg">What do you need?</label><textarea id="c-msg" name="message" rows="5" maxlength="2000" required placeholder="A few sentences about the project, your timeline and any links."></textarea><p class="err" data-err="message"></p></div>
      <button class="btn btn-solid" type="submit" id="c-submit">Send message</button>
      <p class="form-status" id="c-status" role="status" aria-live="polite" tabindex="-1"></p>
    </form>
  </div>
</section>`;
  return shell({ root, path: '', title: `${person.name}, ${person.role}`, description: person.statement, body, scripts: ['home.js'] });
}

function casePage(p, i) {
  const root = '../../';
  const prev = data.projects[(i - 1 + data.projects.length) % data.projects.length];
  const next = data.projects[(i + 1) % data.projects.length];
  const body = `<article class="case">
  <div class="wrap">
    <a class="back" href="${root}index.html#work">All work</a>
    <h1>${esc(p.title)}</h1>
    <p class="case-summary">${esc(p.summary)}</p>
  </div>
  <div class="wrap case-cover">${cover(p)}</div>
  <div class="wrap case-body">
    <dl class="facts">
      <div><dt>Project</dt><dd>${esc(p.kind)}</dd></div>
      <div><dt>Category</dt><dd>${esc(catLabel(p.category))}</dd></div>
      <div><dt>My role</dt><dd>${esc(p.role)}</dd></div>
      <div><dt>Timeline</dt><dd>${esc(p.duration)}, ${p.year}</dd></div>
      <div><dt>Team</dt><dd>${esc(p.team)}</dd></div>
      <div><dt>Tools</dt><dd>${p.tools.map(esc).join(', ')}</dd></div>
    </dl>
    <div class="case-text">
      <h2>The problem</h2>
      <p>${esc(p.problem)}</p>
      <h2>What I did</h2>
      <ul>${p.approach.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
      <h2>Result</h2>
      <p>${esc(p.outcome)}</p>
      <a class="btn btn-solid" href="${root}index.html#contact">Start a similar project</a>
    </div>
  </div>
  <nav class="wrap case-nav" aria-label="More projects">
    <a href="${root}work/${prev.slug}/index.html" rel="prev"><span>Previous project</span>${esc(prev.title)}</a>
    <a href="${root}work/${next.slug}/index.html" rel="next"><span>Next project</span>${esc(next.title)}</a>
  </nav>
</article>`;
  return shell({ root, path: `work/${p.slug}/`, title: `${p.title}: ${p.kind}, ${person.name}`, description: p.summary, body });
}

async function write(rel, html) {
  const f = join(out, rel);
  await mkdir(dirname(f), { recursive: true });
  await writeFile(f, html);
}
try { await rm(out, { recursive: true, force: true }); } catch { /* some network drives refuse fast deletes; files are overwritten below */ }
await write('index.html', homePage());
for (const [i, p] of data.projects.entries()) await write(`work/${p.slug}/index.html`, casePage(p, i));
const notFound = shell({ root: './', path: '404.html', title: `Page not found, ${person.name}`, description: 'Page not found.', body: `<section class="hero"><div class="wrap"><h1>This page doesn't exist.</h1><p class="hero-intro">It may have moved. The work is all on the home page.</p><a class="btn btn-solid" href="./index.html#work">See selected work</a></div></section>` }).replace('<head>', `<head>\n<base href="${new URL(site.baseUrl + '/').pathname}">`);
await write('404.html', notFound);
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...data.projects.map((p) => `work/${p.slug}/`)].map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
await mkdir(join(out, 'assets/fonts'), { recursive: true });
for (const f of ['styles.css', 'main.js', 'home.js', 'favicon.svg']) await cp(join(here, 'src', f), join(out, 'assets', f));
for (const f of ['schibsted-var.woff2', 'schibsted-var-italic.woff2']) await cp(join(here, 'src/fonts', f), join(out, 'assets/fonts', f));
console.log(`Built ${data.projects.length + 2} pages into dist/`);
