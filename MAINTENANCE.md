# Site maintenance guide

This file is the working reference for maintaining, updating, and extending [https://coopersigrist.github.io](https://coopersigrist.github.io). It is written for AI coding systems (Cursor / Grok) and for anyone editing the repo.

Read this before changing content, navigation, layout, games, lectures, or deploy settings. The stock theme docs (`README.md`, `INSTALL.md`, `FAQ.md`) still describe **al-folio** in general. This site has diverged from that demo. Prefer this file when the two disagree.

`AGENTS.md` is loaded automatically by Cursor. Keep both files current. After any site change, update `MAINTENANCE.md` and, if the always-on rules changed, `AGENTS.md`.

Do not commit or push unless the user asks.

---

## 1. What this site is

Personal academic site for **Cooper Sigrist**:

- Teaching Associate at UMass Amherst
- Head tutor / AI Research Director at [X-School](https://x-school.org)

Live URL: `https://coopersigrist.github.io`  
Repo: `https://github.com/coopersigrist/coopersigrist.github.io`  
Default branch: `main`  
Published branch: `gh-pages` (generated; do not edit by hand)

Stack:

- Static site generator: **Jekyll 4.3.4**
- Theme base: **al-folio** (heavily customized)
- Templates: **Liquid** (`.liquid`) plus Markdown pages
- Styles: Sass in `_sass/`, compiled through `assets/css/main.scss`
- Client JS: vanilla JS in `assets/js/`
- Hosting: GitHub Pages via `.github/workflows/deploy.yml`

The public site is a small set of custom pages. Leftover al-folio demo posts, projects, and news have been removed from the published site.

---

## 2. Rules for coding agents

1. Treat this as a **Jekyll static site**. There is no application server, database, or SPA router.
2. Prefer editing existing custom files over reintroducing stock al-folio pages (blog, projects, people, repositories).
3. Navigation is **hardcoded**. Setting `nav: true` on a page does **not** add a navbar item.
4. Keep bio facts consistent across the home page, Teaching page, CV HTML, CV PDF, `_config.yml` description, and publications. The canonical CV is `C:\PROFESSIONAL\Cooper_CV.pdf`.
5. Use Liquid relative URLs: `{{ '/path/' | relative_url }}`. For cache-busted assets use `| bust_file_cache` (JS/images) or `| bust_css_cache` (main CSS).
6. Custom site CSS belongs in `_sass/_custom.scss`. Do not restyle the whole theme unless asked.
7. After UI changes, verify in a browser: desktop and a narrow/mobile width, light and dark mode, and every page that shares the changed include/layout.
8. Local Windows machines used for this repo may not have Ruby, Node, Docker, or `gh` on `PATH`. Deploy still happens in GitHub Actions (Ruby 3.3).
9. `AGENTS.md` and `MAINTENANCE.md` are excluded from the published site. Keep them that way if you rename or split the docs.
10. After changing the site, update `MAINTENANCE.md` in the same change. Update `AGENTS.md` when the always-on rules change.
11. Do not edit `gh-pages`. Do not commit `_site/`.
12. Do not reintroduce demo blog, project, or news pages.

---

## 3. Public information architecture

### Navbar (source of truth: `_includes/header.liquid`)

Order, left to right:

| Label          | URL              | Notes                                                                       |
| -------------- | ---------------- | --------------------------------------------------------------------------- |
| Home icon      | `/`              | About page                                                                  |
| Teaching       | `/teaching/`     | Also active for `/teaching/...` lecture URLs                                |
| Research       | `/publications/` | Page title is Research; URL is `/publications/`                             |
| CV             | `/cv/`           |                                                                             |
| Games          | `/games/`        | Child games do **not** highlight Games (`page.permalink == '/games/'` only) |
| Puzzles        | `/puzzles/`      |                                                                             |
| Resources      | `/resources/`    | Page title is Student Resources                                             |
| Cursor effects | (menu)           | Party-popper button                                                         |
| Theme toggle   | (button)         | Light / dark / system                                                       |

Search is disabled (`search_enabled: false` in `_config.yml`). The search include still exists.

### Home page buttons (`_includes/home_buttons.liquid`)

Teaching, Research, CV (wide), Games, Puzzles. **Resources is in the navbar and not in the home grid.**

### Live routes that matter

| URL                                     | Source                                                  | Layout                  |
| --------------------------------------- | ------------------------------------------------------- | ----------------------- |
| `/`                                     | `_pages/about.md`                                       | `about`                 |
| `/teaching/`                            | `_pages/teaching.md` + `_includes/teaching_page.liquid` | `page`                  |
| `/teaching/lectures/linear-regression/` | `_pages/lectures_linear_regression.md`                  | `lecture`               |
| `/publications/`                        | `_pages/publications.md`                                | `page`                  |
| `/cv/`                                  | `_pages/cv.md` + `_includes/cv_content.liquid`          | `cv`                    |
| `/games/`                               | `_pages/games.md` + `_includes/games_hub.liquid`        | `page`                  |
| `/games/asteroids/`                     | `_pages/games_asteroids.md`                             | `page`                  |
| `/games/solo/`                          | `_pages/games_solo.md` + `_includes/games_solo.liquid`  | `page`                  |
| `/puzzles/`                             | `_pages/puzzles.md`                                     | `page`                  |
| `/resources/`                           | `_pages/resources.md`                                   | `page`                  |
| `/404.html`                             | `_pages/404.md`                                         | redirects home after 3s |

`/blog/`, `/projects/`, and `/news/` are not part of this site.

---

## 4. Repository map

```
_config.yml                 Site identity, plugins, feature flags, library CDNs
_pages/                     Public pages (underscore folder is included via config)
_includes/                  Header, page fragments, games, CV body, scripts
_layouts/                   about, page, cv, lecture, default, plus unused theme layouts
_sass/                      Theme Sass; _custom.scss is the site-specific sheet
_data/                      lectures.yml is live; cv.yml / repositories.yml / venues.yml / coauthors.yml are mostly leftover
_bibliography/papers.bib    Research page source
_plugins/                   al-folio Jekyll plugins (cache bust, bib helpers, etc.)
assets/css/main.scss        Sass entry; imports custom last among site sheets
assets/js/                  Theme JS plus custom games, lectures, cursor effects, teaching tabs
assets/img/                 headshot.png, publication_preview/, games/, solo/ card faces
assets/pdf/                 Cooper_CV.pdf (the only CV download)
assets/json/resume.json     Unused Einstein JSON Resume demo
Manim_presentations/        Lecture videos + original standalone player HTML
_tmp_cv_src/                Helper scripts with stale absolute paths (see §14)
AGENTS.md                   Auto-loaded Cursor instructions; keep in sync with this file
.github/workflows/          Deploy, Prettier, broken-link checks, leftover theme workflows
```

Jekyll `include: ["_pages"]` is required. Without it, `_pages/*.md` would not become site pages.

---

## 5. Local development and deploy

### Production deploy

Push to `main` (or `master`) triggers **Deploy site**:

1. Ruby 3.3 + Bundler
2. Python 3.13 + `nbconvert`
3. Temporarily writes `giscus.repo` from the GitHub repository name (not committed)
4. `JEKYLL_ENV=production bundle exec jekyll build`
5. PurgeCSS (`purgecss.config.js`) against `_site`
6. Publishes `_site` to `gh-pages` (skipped on pull requests)

GitHub Pages must serve **`gh-pages`**, not `main`.

Deploy path filters include `assets/**`, `**/*.md`, `**.liquid`, `**.yml`, `**.bib`, `**.js`, `**.html`, and `Gemfile`. Editing this guide therefore retriggers deploy. The file is excluded from the Jekyll build, so the public site stays unchanged.

Other workflows still present from the theme: Prettier, lychee broken links, Axe, Lighthouse, Docker image builds. Prettier runs on push/PR to `main`/`master` and checks the whole tree (`npx prettier . --check`). Liquid plugin: `@shopify/prettier-plugin-liquid`. Print width 150.

`Gemfile.lock` is listed in `.gitignore` **and** is tracked. Keep the tracked lockfile; CI uses `bundler-cache: true`.

### Local preview

Preferred setup on this Windows machine: native Ruby 3.3 with DevKit, matching GitHub Actions, plus Node.js LTS for Prettier and Solo tests.

```powershell
winget install --id RubyInstallerTeam.RubyWithDevKit.3.3 -e --accept-source-agreements --accept-package-agreements
winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
```

Close and reopen the terminal, then:

```powershell
gem install bundler
bundle install
bundle exec jekyll serve
```

Preview at `http://localhost:4000`.

If a leftover `.ipynb` is present under `assets/`, Jekyll also needs the `jupyter` command on `PATH`:

```powershell
py -3 -m pip install jupyter nbconvert
```

On this machine the Python Scripts folder is `C:\Users\Csigrist\AppData\Local\Python\pythoncore-3.15-64\Scripts`.

Other theme options still work if already installed: Docker (`docker compose up` → `http://localhost:8080`) or a Dev Container. Docker and WSL are unnecessary if native Ruby is available.

Python `requirements.txt` lists `nbconvert`. Lecture videos do not need a local Manim install to play.

### Cache busting

`_plugins/cache-bust.rb`:

- `bust_file_cache` appends `?` + MD5 of that file
- `bust_css_cache` hashes files under `assets/_sass` — **that directory does not exist**. Site Sass lives in `_sass/`. After CSS edits, a hard refresh may still be needed if the hash does not change.

Always attach cache-busting filters when adding script/style tags the way existing includes do.

---

## 6. Site identity and config (`_config.yml`)

Important live values:

- `title: blank` → navbar/home use `first_name` + `last_name`
- `first_name: Cooper`, `last_name: Sigrist`
- `email: csigrist@umass.edu`
- `description`: Teaching Associate at UMass Amherst and Head tutor + Research Director at X-School
- `url: https://coopersigrist.github.io`, `baseurl` empty
- `icon: ⚛️`
- Social IDs currently set: `github_username: coopersigrist`, `linkedin_username: cooper-sigrist`, `orcid_id: 0009-0009-4720-3626`
- Home page sets `social: false`, so those icons are not shown on `/`
- `enable_darkmode: true`, `enable_math: true`, `bib_search: true`
- `search_enabled: false`
- `serve_og_meta: false`, analytics off
- Scholar name matching: last `Sigrist`, first `Cooper` / `C.`
- `max_author_limit: 3`
- Collections `news` and `projects` still have `output: true`

Footer: `_layouts/default.liquid` does **not** include the footer. `_includes/footer.liquid` currently contains only the word `liquid`. Distill layout still includes the footer. Do not restore the theme footer unless asked.

`_config.yml` still contains unused theme blog labels (`blog_name: al-folio`, Disqus shortname `al-folio`). `external_sources` is empty, collections `news`/`projects` have `output: false`, and `jekyll-archives.enabled` is `[]`.

---

## 7. Layouts and shared chrome

| Layout                                          | Role                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `default.liquid`                                | HTML shell, header, theme scripts. Used by most pages.             |
| `about.liquid`                                  | Home: name, optional profile image, page body, home buttons        |
| `page.liquid`                                   | Standard inner page: title, optional description, body             |
| `cv.liquid`                                     | Custom CV chrome: download + print, then `cv_content.liquid`       |
| `lecture.liquid`                                | Full-screen lecture player; **does not** use `default` (no navbar) |
| `bib.liquid`                                    | One publication row on Research                                    |
| `post`, `distill`, archives, `profiles`, `none` | Theme leftovers                                                    |

Home profile: `_pages/about.md` → `assets/img/headshot.png`, not circular, aligned right.

Favicon is the atom emoji from `site.icon`.

Theme color is the al-folio purple (`$purple-color: #b509ac`) via `--global-theme-color`. Change site accent in `_sass/_themes.scss` / `_sass/_variables.scss` only if asked.

Dark mode: `assets/js/theme.js`, `data-theme` on the document, toggle cycles system → light → dark.

Print CSS in `_sass/_custom.scss` hides navbar, CV toolbar, cursor-effects layer, and back-to-top. Used by the CV print button.

---

## 8. Content sources of truth

The same facts are copied in several places. When updating a date, title, award, or publication, check every row that applies.

| Fact                | Where it lives                                                        |
| ------------------- | --------------------------------------------------------------------- |
| One-line bio        | `_pages/about.md`, `_config.yml` `description`                        |
| Home photo          | `assets/img/headshot.png`                                             |
| Teaching narrative  | `_includes/teaching_page.liquid`                                      |
| CV body (HTML)      | `_includes/cv_content.liquid`                                         |
| Canonical CV PDF    | `C:\PROFESSIONAL\Cooper_CV.pdf`, copied to `assets/pdf/Cooper_CV.pdf` |
| CV download         | `assets/pdf/Cooper_CV.pdf` (layout hardcodes this filename)           |
| Research list       | `_bibliography/papers.bib` + preview images                           |
| CV publication list | `_includes/cv_content.liquid` (manual; **not** generated from BibTeX) |
| Student links       | `_pages/resources.md`                                                 |
| Lecture catalog     | `_data/lectures.yml`                                                  |
| Puzzle text         | `_pages/puzzles.md`                                                   |

When the professional CV PDF changes, copy it over `assets/pdf/Cooper_CV.pdf` and update the HTML CV, Teaching page, and Research BibTeX to match.

Home/config still say “Head tutor + Research Director”; the Teaching X-School panel says “AI Research Director and master class coach”. Leave that wording unless asked.

`_data/cv.yml` and `assets/json/resume.json` are still the **Albert Einstein / al-folio demo**. The live CV layout does not read them.

---

## 9. Page-by-page editing

### Home (`_pages/about.md`)

Front matter: `layout: about`, `permalink: /`, profile image `headshot.png`, `home_buttons: true`, `news: false`, `selected_papers: false`, `social: false`.

Body is one sentence plus a link to X-School. Keep it short unless asked to expand.

### Teaching (`_pages/teaching.md`)

The Markdown file only includes `teaching_page.liquid`. Edit the include for copy.

Three tabs, implemented in the include + `assets/js/teaching-tabs.js`:

- `umass` (default)
- `xschool`
- `presentations`

Hash URLs: `/teaching/#umass`, `/teaching/#xschool`, `/teaching/#presentations`. Lecture “back” link goes to `/teaching/#presentations`.

Presentations tab lists `_data/lectures.yml`.

### Research (`_pages/publications.md`)

Renders `{% bibliography %}` from `_bibliography/papers.bib`, grouped by year descending, APA style. Filter box from `_includes/bib_search.liquid`.

To add a paper:

1. Add a BibTeX entry to `papers.bib`
2. Put a preview image in `assets/img/publication_preview/`
3. Set `preview={filename}` on the entry
4. Optional: `doi`, `award`, `pdf`, `abstract`, `html`, `code`, etc. (see `_config.yml` `filtered_bibtex_keywords`)
5. Highlight Cooper with `author+an = {N=highlight}` (1-based author index)
6. Equal contribution: `Berg*` style asterisks in the author field
7. Update the CV HTML publication list and `assets/pdf/Cooper_CV.pdf`
8. `_data/coauthors.yml` is still a demo stub; coauthor links will not resolve until real entries exist
9. `_data/venues.yml` is leftover physics venues; current entries do not use `abbr`

Current papers (keys): `Spiking`, `Polyomino`, `Solar-Siting`, `Learning-to-Site`, `Multi-Obj-Solar`, `Green-Bin-Packing`, `Price-to-Site`.

Advised work appears on the CV only, not on the Research page. The current CV lists two advised papers as presenting at the NewInML NeurIPS 2026 Workshop.

### CV (`_pages/cv.md`, `_layouts/cv.liquid`, `_includes/cv_content.liquid`)

The HTML CV is hand-written Liquid/HTML. Download button always points at `assets/pdf/Cooper_CV.pdf` with download name `Cooper_Sigrist_CV.pdf`. Front matter `cv_pdf:` is unused by the layout.

When the CV changes, start from `C:\PROFESSIONAL\Cooper_CV.pdf`, then update:

1. `assets/pdf/Cooper_CV.pdf` (copy of the canonical file)
2. `_includes/cv_content.liquid`
3. Teaching page / home bio if the same facts appear there
4. Research BibTeX if a publication changed

CV layout is full-bleed (`body:has(.cv-page)` in `_custom.scss`).

### Resources (`_pages/resources.md`)

Plain Markdown link lists. No data file. External links open in a new tab because of `jekyll-link-attributes`.

### Puzzles (`_pages/puzzles.md`)

Currently one puzzle with a `<details>` solution. Math uses `$...$` and needs `enable_math: true` (already on). Add more puzzles in the same file unless a collection is requested.

### Games hub (`_pages/games.md`)

Includes `games_hub.liquid`. Cards need art at `assets/img/games/<name>.jpg`. `_tmp_cv_src/gen_game_art.py` can regenerate art, but its output path is the old clone location `C:\CODE\Website\...`. Point it at this repo before running.

---

## 10. Adding a new top-level page

Do all of the following:

1. Create `_pages/<name>.md` with `layout: page`, `permalink: /<name>/`, `title`, optional `description`.
2. Add a hardcoded `<li>` in `_includes/header.liquid` (and active-state logic).
3. Decide whether the home grid in `_includes/home_buttons.liquid` should link to it.
4. Add page-specific CSS to `_sass/_custom.scss` if needed.
5. If the page needs JS, load it from the page or an include with `bust_file_cache`. Scripts in `misc.liquid` load on every `default` page.
6. Check navbar overflow on a laptop width; links are `white-space: nowrap`.
7. Verify light/dark mode and mobile collapse.

`nav: true` / `nav_order` on existing pages are unused leftovers. The header loop over `site.pages` only exists to compute `about_title`, which is unused.

Child pages (a new game, a new lecture) should use `nav: false` and a permalink under the parent path.

---

## 11. Lectures (Manim browser player)

### Current lecture

- Catalog: `_data/lectures.yml`
- Page: `_pages/lectures_linear_regression.md`
- URL: `/teaching/lectures/linear-regression/`
- Layout: `_layouts/lecture.liquid` (self-contained HTML/CSS)
- Slide index: `assets/js/lectures/linear-regression-data.js`  
  sets `window.LECTURE_SLIDES` and `window.LECTURE_TITLES`
- Player: `assets/js/lecture-player.js`
- Videos: `Manim_presentations/Linear Regression and Basis Expansion/lecture_player/videos/NNN.mp4`  
  (`000.mp4` … `354.mp4`, ~355 clips)
- `video_base` front matter must point at the `lecture_player/` folder (trailing slash)

The original standalone player still exists at  
`Manim_presentations/Linear Regression and Basis Expansion/lecture_player/index.html`  
and is published as a static file. The Jekyll lecture page is the supported entry point.

`_tmp_cv_src/extract_lecture.py` rebuilds the data JS from that standalone HTML, but both paths still point at `C:\CODE\Website\...`. Update the paths before using it. Prettier ignores `Manim_presentations/**` and `assets/js/lectures/**`.

### Player behavior

- Each slide is a muted MP4; player keeps a window of nearby videos loaded
- Beats: slides with `"beat": N` start a titled section; `LECTURE_TITLES` maps beat id → label
- Hash `#k` jumps to slide k (1-based)
- Keys: Right / PageDown / Enter / N next; Left / PageUp / Backspace previous; Space pause; G beat menu; F fullscreen; B or `.` black screen; S progress bar; P presenter window; Home/End
- Presenter: `?presenter=1`, talks to the opener via `postMessage` (`lecture: 1`)
- Exit control returns to `/teaching/#presentations`

### Adding another lecture

1. Export per-slide MP4s into a new `Manim_presentations/<Title>/lecture_player/videos/` folder
2. Create `assets/js/lectures/<slug>-data.js` with `LECTURE_SLIDES` / `LECTURE_TITLES`
3. Add `_pages/lectures_<slug>.md` using `layout: lecture`, unique permalink under `/teaching/lectures/`, `video_base`, `slides_js`
4. Append an entry to `_data/lectures.yml` (`title`, `slug`, `url`, `description`)
5. Confirm the Presentations tab lists it and the player loads the first/last videos

Repo size note: lecture videos are ~52 MB of a ~123 MB working tree (excluding `.git`). Avoid committing unused renders.

---

## 12. Games

### Asteroids (`/games/asteroids/`)

- Markup: `_includes/games_asteroids.liquid` (`canvas#photon-game`)
- Logic: `assets/js/games.js`
- Mouse-follow ship, collect photons, dodge asteroids
- Styles: `#photon-game` in `_custom.scss`

### Solo (`/games/solo/`)

Trick-taking card game (Wisconsin / 32-card Solo family). Four or more players; 5+ players sit some people out until the field shrinks.

| Piece                              | Path                                             |
| ---------------------------------- | ------------------------------------------------ |
| Page                               | `_pages/games_solo.md`                           |
| Shell + large inline CSS           | `_includes/games_solo.liquid`                    |
| Rules engine (pure, Node-testable) | `assets/js/solo/engine.js` → `window.SoloEngine` |
| Bot bidding and play               | `assets/js/solo/bots.js` → `window.SoloBots`     |
| Bot notes                          | `assets/js/solo/BOTS.md`                         |
| UI, audio, lobby, netcode, flags   | `assets/js/solo/table.js`                        |
| Engine tests                       | `assets/js/solo/engine.test.js` (Node `assert`)  |
| Face cards                         | `assets/img/solo/*.png`                          |
| Hub art                            | `assets/img/games/solo.jpg`                      |

Engine contracts include pass, frock, club-frock, nolo, wedding, solo, updibuck, grando, solo-du, grando-du. First to 26 points is out. Host is authoritative.

Networking (no app server):

1. `BroadcastChannel` named `solo-table-<code>` (same browser)
2. WebRTC data channels, Google STUN only
3. Fallback MQTT relay: load `mqtt@5.10.3` from unpkg, connect `wss://broker.emqx.io:8084/mqtt`, topic `coopersolo/v1/<code>`

Each lobby code is a separate channel. Multiple Solo games can run at the same time as long as they use different table codes. Hosts get a random 4-character code; guests join with `?table=CODE`. Keep this per-code isolation. Do not move every table onto one shared topic.

Treat the public MQTT broker as untrusted: anyone who can guess a table code can see relay traffic. Do not put secrets in Solo messages.

`table.js` is large (~4k lines): lobby, chat, jazz/music mix, per-player settings in `localStorage`, “Nonny” deck mode, assist/autosort, history, and host debug flags. Change rules in `engine.js` and extend `engine.test.js`. Change bot estimates and play in `bots.js`, and keep `BOTS.md` aligned. Change presentation/netcode in `table.js`. After rules changes, run `node assets/js/solo/engine.test.js` if Node is available.

Host debug mode stores flags in `localStorage` key `solo-debug-folder`. **Send to Cooper** posts the batch to FormSubmit at `https://formsubmit.co/ajax/csigrist@umass.edu`. That address is already activated; a new recipient address would need another FormSubmit activation click. A successful send requires JSON `success` of `true` or `"true"`. If the automatic send fails, the dialog copies the flags and opens a `mailto:csigrist@umass.edu` draft, and the flags stay in the folder until an automatic send works. After an activation failure, **Send to Cooper** opens the draft again until **Retry automatic send** succeeds.

Updibuck hands are face up only after the contract starts. A later bid must not keep showing the previous updibuck faces. The partner card is required only when its suit is led.

Solo play hides the site navbar (`body.solo-fill`). Keep that behavior when restyling.

### Adding a game

1. `_pages/games_<id>.md` with permalink `/games/<id>/`, `nav: false`
2. Include and/or JS under `_includes/` and `assets/js/`
3. Card in `_includes/games_hub.liquid` plus `assets/img/games/<id>.jpg`
4. Back link: `{% include games_back.liquid %}` or equivalent to `/games/`

---

## 13. Cursor effects and theme chrome

- Menu markup: `_includes/header.liquid` (`#fx-toggle`, `#fx-menu`)
- Logic: `assets/js/cursor-effects.js`, loaded from `_includes/scripts/misc.liquid` on every default page
- Persistence: `localStorage` key `cursor-effects`
- Effect ids: `sparkles`, `confetti`, `comet`, `fireflies`, `bubbles`, `orbit`, `glyphs`, `pixels`, `aurora`
- Overlay canvas `#fx-layer` is `pointer-events: none`, z-index 2000
- Styles: `.fx-*` in `_sass/_custom.scss`

Lecture pages do not load this menu (they skip `default`).

---

## 14. Helper scripts

`_tmp_cv_src/` is a misleading folder name. It does not generate the CV.

| Script               | Intended job                                                                               | Caveat                          |
| -------------------- | ------------------------------------------------------------------------------------------ | ------------------------------- |
| `extract_lecture.py` | Pull `SLIDES`/`TITLES` out of the standalone lecture HTML into `linear-regression-data.js` | Hardcoded `C:\CODE\Website\...` |
| `gen_game_art.py`    | Draw `asteroids.jpg` and `solo.jpg` with Pillow                                            | Same stale root; needs Pillow   |

This workspace is `C:\CODE\coopersigrist.github.io`. Fix paths before running.

---

## 15. Front-end conventions

- Inner pages use Bootstrap 4 + MDB from the theme (`_includes/head.liquid`)
- Utility classes from Bootstrap (`row`, `col-sm-*`) still work in Markdown/HTML
- Custom buttons/cards share `.home-nav-btn`
- Images: prefer `{% include figure.liquid path="assets/img/..." %}` so lazy-load / zoom / cache bust apply
- External links get `rel="external nofollow noopener"` and `target="_blank"` automatically
- MathJax 3 is global when `enable_math` is true
- Prettier: format Liquid/HTML/MD/JS after edits if Node is available (`npx prettier . --write`). CI will fail the check otherwise
- Do not edit vendored minified libraries (`bootstrap`, `mdb`, search/lit, distillpub) unless upgrading the theme on purpose

Sass import order in `assets/css/main.scss`: variables, themes, layout, base, distill, cv, tabs, typograms, **custom**, then icon fonts.

---

## 16. Leftover theme content and traps

Demo blog posts, projects, news, dropdown page, and extra CV PDFs have been removed. Do not restore them.

These unused theme leftovers can stay in the repo because they are not public pages:

- Einstein CV YAML/JSON
- `_data/repositories.yml` demo GitHub users/repos
- Theme docs, Lighthouse reports, Docker files, `readme_preview/`
- `CUSTOMIZE.md` is excluded in config but is **not present** in the repo

Traps:

- Research URL is `/publications/` while the nav label is Research
- Games child pages do not mark Games active
- `cv.liquid` ignores `page.cv_pdf`
- Default layout omits the footer; a one-word footer include remains
- `_config.yml` `include: ["_pages"]` must stay
- PurgeCSS runs only in the deploy workflow; local CSS can look different from production if a class is only constructed in JS. Solo/game class names that never appear in HTML/JS scanned by PurgeCSS can be stripped in production. After adding dynamic class names, confirm they appear in `_site` HTML or JS, or safelist them
- `jekyll-minifier` uglifies JS in production; keep Solo/lecture JS compatible with that (`harmony: true`)

---

## 17. Common tasks (checklist)

**Change the home blurb**  
`_pages/about.md` and `_config.yml` `description`.

**Change the headshot**  
Replace `assets/img/headshot.png` (same name) or update `profile.image` in `about.md`.

**Add a publication**  
BibTeX + preview image + CV HTML list + PDF CV.

**Update teaching history**  
`_includes/teaching_page.liquid` and matching CV sections.

**Add a lecture**  
See [§11](#11-lectures-manim-browser-player).

**Add a game**  
See [§12](#12-games).

**Add a navbar item**  
Header include + optional home button + new page. See [§10](#10-adding-a-new-top-level-page).

**Change accent color**  
`_sass/_variables.scss` / `_sass/_themes.scss`.

**Replace CV PDF**  
Copy `C:\PROFESSIONAL\Cooper_CV.pdf` over `assets/pdf/Cooper_CV.pdf`. Keep the filename or update `_layouts/cv.liquid`. Then sync HTML CV, Teaching, and BibTeX.

---

## 18. Verification

After a content or UI change, check at least:

1. `/` name, photo, blurb, home buttons
2. Navbar links and active states
3. The page you edited
4. Light and dark mode
5. A narrow viewport (navbar collapse, home grid, CV dates, teaching tabs, game cards)
6. If CV: download PDF and print preview
7. If Teaching/lectures: tab hashes and the lecture player (next/prev, beat menu)
8. If Solo: host lobby, and if netcode changed, a second browser/profile join
9. If CSS: production-like build if possible, because PurgeCSS only runs on deploy

Browser verification is required for UI work. If a local Jekyll server cannot run, say so and verify against the deployed site only after a requested push.

---

## 19. Settled decisions

1. Canonical CV: `C:\PROFESSIONAL\Cooper_CV.pdf`.
2. Demo `/blog/`, `/projects/`, and `/news/` URLs stay unpublished.
3. Resources stays in the navbar and off the home button grid. Games highlighting on child game pages stays as it is.
4. Solo keeps per-code MQTT/WebRTC isolation so multiple games can run at once.
5. Cursor loads `AGENTS.md` automatically. Always update `MAINTENANCE.md` (and `AGENTS.md` when needed) after site changes.
6. Preferred local preview: native Ruby 3.3 + Node.js LTS.

Still open: helper script paths in `_tmp_cv_src/` still point at `C:\CODE\Website`.
