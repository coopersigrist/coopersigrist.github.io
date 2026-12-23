# Agent instructions

This file is loaded automatically by Cursor at the start of a chat. It tells coding agents how to work in this repo.

`MAINTENANCE.md` is the full site guide: pages, content sources, lectures, games, deploy, and editing checklists. Read it before changing the site.

## Always update the docs

When you change the site, update the documentation in the same change:

1. Edit `MAINTENANCE.md` so it still matches the repo: routes, files, content sources, setup steps, and traps.
2. Edit this file if the always-on rules, source-of-truth files, or “do not” list changed.
3. Do this even for small content edits when a fact, filename, URL, or workflow changed.

Stale docs cause later agents to edit the wrong files.

## Source of truth

- Canonical CV: `C:\PROFESSIONAL\Cooper_CV.pdf`, copied to `assets/pdf/Cooper_CV.pdf`.
- HTML CV: `_includes/cv_content.liquid`. Keep it aligned with that PDF.
- Teaching copy: `_includes/teaching_page.liquid`. Keep overlapping facts aligned with the CV.
- Research list: `_bibliography/papers.bib`. Keep authors, titles, and awards aligned with the CV. Keep DOIs and preview images.
- Navbar: `_includes/header.liquid`. `nav: true` does not add a menu item.
- Home buttons: `_includes/home_buttons.liquid`. Resources stays in the navbar only.

## Do not

- Reintroduce al-folio demo blog posts, projects, news, or external Medium/Google feeds.
- Edit the generated `gh-pages` branch.
- Commit or push unless the user asks.
- Publish `AGENTS.md` or `MAINTENANCE.md`; both are excluded in `_config.yml`.

## Solo multiplayer

Each table is isolated by lobby code (`coopersolo/v1/<code>`). Multiple games can run at the same time. Keep that per-code isolation.

## Local preview

Preferred local stack on this Windows machine: Ruby 3.3 with DevKit, Bundler, and Node.js LTS. Then `bundle install` and `bundle exec jekyll serve` at `http://localhost:4000`. If a `.ipynb` remains under `assets/`, put the Python Scripts folder on `PATH` so `jupyter` resolves. Deploy still uses GitHub Actions.
