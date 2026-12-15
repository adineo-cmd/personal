<div align="center">

# Personal

**A personal site that is also a working reference library.**

[![Live site](https://img.shields.io/badge/live-site-2ea44f?logo=githubpages&logoColor=white)](https://zenithal-409.github.io/personal/)
![Astro](https://img.shields.io/badge/Astro-BC52EE?logo=astro&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind-06B6D4?logo=tailwindcss&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![GitHub Actions](https://img.shields.io/badge/Actions-2088FF?logo=githubactions&logoColor=white)

[![Stars](https://img.shields.io/github/stars/zenithal-409/personal?style=flat&logo=github&label=stars)](https://github.com/zenithal-409/personal/stargazers) [![Last commit](https://img.shields.io/github/last-commit/zenithal-409/personal?style=flat)](https://github.com/zenithal-409/personal/commits)

[Live site](https://zenithal-409.github.io/personal/) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Features](#features) · [Follow me](#follow-me) · [Social automation](#social-automation)

</div>

---

Notes and writings sit next to the things I actually use: training logs,
martial-arts references, mobility systems, a mind/mental-models library,
photography, gear, a 100-goal list and a timeline.

Two build targets ship the same site: GitHub Pages and Neocities.

## Features

| | Feature | What it does |
| --- | --- | --- |
| ✍️ | **Writings and notes** | Long-form pieces and shorter field notes in Markdown. |
| 📚 | **Library** | 20,000+ tracked books, anime, manhwa/manga/manhua, movies, webseries, documentaries, cartoons and games — per-shelf statuses (Reading/Watching/Playing…), a genre dropdown with Top-150-per-genre charts, a Min-Rating filter, and real poster covers hotlinked from their source CDNs. |
| 🧭 | **Explore (archive)** | Body / Mind / Tools / Roots section cards that open the full page directly. |
| 🥋 | **Training library** | Martial arts, mobility, exercise and home-training references. |
| 🧠 | **Mind** | Mental models and the OmniMind reference set. |
| 🖼️ | **Life archive** | Real photos from the phone camera roll, gear, a family tree with connection lines, 100 goals and a timeline with a sticky year rail. |
| 🛠️ | **Projects** | Synced with the GitHub account — every public repo, with live-site links where they exist. |

## How it works

Content and data live apart from presentation:

1. Markdown in `src/content/` holds writings and notes.
2. Plain JS modules in `src/data/` hold structured reference material.
3. Astro routes in `src/pages/` render both through one layout.
4. `build:github` and `build:neocities` run the same Astro build with a
   deployment-specific target, fixing paths and robots.txt for each host.

A `tailwind.config.js` theme and a small component set keep the two targets
identical.

```mermaid
flowchart LR
  A[src/content Markdown] --> C[Astro routes]
  B[src/data JS modules] --> C
  C --> D{target}
  D -->|GitHub Pages| E[build:github]
  D -->|Neocities| F[build:neocities]
```

## Quick start

**Develop**

```bash
npm install
npm run dev
```

**Build for a host**

```bash
npm run build:github      # GitHub Pages
npm run build:neocities   # Neocities
```

## Project structure

```text
src/pages/       routes for every section
src/content/     Markdown writings and notes
src/data/        structured reference data
src/components/  shared chrome and cards
public/          images, fonts, robots variants
scripts/         GitHub Pages path fixer
```

## Follow me

- **GitHub** — [zenithal-409](https://github.com/zenithal-409) (main) · [zenithal-410](https://github.com/zenithal-410) (alt)
- **LinkedIn** — [aditya-yadav-cmd](https://www.linkedin.com/in/aditya-yadav-cmd/)
- **YouTube** — [@zenithal_409](https://www.youtube.com/@zenithal_409)
- **Instagram** — [@zenithal_409](https://www.instagram.com/zenithal_409)
- **X** — [@zenithal_409](https://x.com/zenithal_409)
- **Reddit** — [u/zenithal_409](https://www.reddit.com/user/zenithal_409)
- **Discord** — @zenithal_409
- **HackerEarth** — [theadityayadav107](https://www.hackerearth.com/@theadityayadav107/)
- **Unstop** — [adityyad40188](https://unstop.com/u/adityyad40188)
- **Devpost** — [theadityayadav107](https://devpost.com/theadityayadav107)
- **Personal site** — [GitHub Pages](https://zenithal-409.github.io/personal/) · [Neocities mirror](https://adineo.neocities.org/)

The same links live in the home-page hero and footer (`src/components/SocialLinks.astro`,
driven by `personalInfo.socials` in `src/data/content.js`).

## Social automation

[`scripts/social-post/`](scripts/social-post/) posts to **Discord, Reddit, X,
YouTube and Instagram** — built for the way I actually post (2–3 times a
month, on demand):

```bash
cp scripts/social-post/.env.example scripts/social-post/.env   # fill in keys (gitignored)
node scripts/social-post/post.mjs --dry-run --platform all --title "…" --text "…"
node scripts/social-post/post.mjs --platform discord,x --text "Shipped a thing"
```

- The OpenCode command [`.opencode/command/social-post.md`](.opencode/command/social-post.md)
  turns “post this to Discord and X” into: preview payloads → confirm → post → report links.
- The manual GitHub Actions workflow [`.github/workflows/social-post.yml`](.github/workflows/social-post.yml)
  runs the same script from repository secrets.
- Setup per platform (webhooks, OAuth tokens, Graph API) is documented in
  [`scripts/social-post/README.md`](scripts/social-post/README.md).

## Deployment

Every push to `main` builds the site and deploys it to both hosts:

- `.github/workflows/deploy-github-pages.yml` → https://zenithal-409.github.io/personal/
- `.github/workflows/neocities.yml` → the Neocities mirror (https://adineo.neocities.org/)
