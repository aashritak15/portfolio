# Aashrita: portfolio

My personal site: About, Work, Quotes, and Contact on one page. It is built with
[Astro](https://astro.build), Tailwind CSS v4, and strict TypeScript, and it compiles to static
HTML, CSS, and JavaScript with no server.

## Requirements

- Node.js 22.23.4 or later (Astro 7 requires it). Check with `node -v`.
- npm 9.6.5 or later.

## Run it locally

```sh
npm install
npm run dev
```

The dev server starts at <http://localhost:4321> and reloads the page when you save a file.

Astro 7 runs the dev server in the background, so the command returns your terminal prompt
right away. The server keeps running until you stop it:

```sh
npx astro dev status   # is it running, and on which port?
npx astro dev logs     # show its output
npx astro dev stop     # stop it
```

## Build and preview

```sh
npm run build
npm run preview
```

`npm run build` does two things in order:

1. `astro check` type-checks every `.astro` and `.ts` file. If it finds a type error, the
   build stops.
2. `astro build` writes the finished site to `dist/`.

`npm run preview` serves `dist/` locally, so you can check the production build before you
deploy it.

## Edit the content

All content lives in `src/`. You do not need to touch any component to add a project or a quote.

| What | Where | How |
| --- | --- | --- |
| Projects | `src/content/work/*.md` | Add one Markdown file per project (see below). |
| Quotes | `src/content/quotes.json` | Add an object to the array. Each `id` must be unique. |
| Email and social links | `src/data/site.ts` | Set `href` to the full URL. A link with `href: null` shows as "(TODO)". |
| Bio | `src/components/About.astro` | Replace the TODO paragraph. |

### Add a project

Create a file such as `src/content/work/my-project.md`:

```md
---
title: 'My Project'
year: 2026
description: 'One line on what it does and what I built.'
tech: ['TypeScript', 'React']
links:
  - { label: 'GitHub', href: 'https://github.com/<you>/<repo>' }
  - { label: 'Live', href: 'https://example.com' }
image: ./images/my-project.png   # optional: hover preview on desktop
order: 1                         # optional: lower numbers appear first
---
```

A Zod schema in `src/content.config.ts` checks every file. A missing field, a wrong type, or
an invalid URL stops the build with an error that names the file and the field. Projects
without `order` appear after the ordered ones, newest `year` first.

### Add a quote

```json
{ "id": "feynman-1", "text": "The quote.", "author": "Author Name", "source": "Optional book or talk" }
```

## Remaining TODOs

The site shows each of these as visible "TODO" text until you replace it:

- [ ] Bio in `src/components/About.astro`
- [ ] Projects: replace the two `todo-*.md` stubs in `src/content/work/`
- [ ] Quotes: replace the two stubs in `src/content/quotes.json`
- [ ] GitHub, LinkedIn, Instagram, and X URLs in `src/data/site.ts`
- [ ] The production URL in `astro.config.mjs` (`site`), after the first deploy

## Deploy to Vercel

Vercel detects Astro automatically and needs no configuration file.

**Option A: from GitHub (recommended, because every push then redeploys the site)**

1. Put the project in a Git repository and push it to GitHub. This folder is not a Git
   repository yet, so start with `git init`.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Check the settings Vercel fills in: Framework Preset **Astro**, Build Command
   `npm run build`, Output Directory `dist`.
4. Choose **Deploy**.

**Option B: from the terminal**

```sh
npx vercel          # preview deployment
npx vercel --prod   # production deployment
```

`npx` downloads the Vercel command-line tool for this command only. It is not added to the
project's dependencies. The first run asks you to log in and to link the folder to a Vercel
project.

After the first deploy, set `site` in `astro.config.mjs` to the production URL.

## Tune the wordmark

The large "Aashrita" is a `<canvas>` drawn by `src/scripts/wordmark.ts`. An `<h1>` with the
same text stays underneath for screen readers.

| To change | Edit |
| --- | --- |
| Bar width and spacing | `BAR` and `PITCH` in `src/scripts/wordmark.ts` |
| Fade-back time after hover | `FADE_MS` (milliseconds) |
| Ragged edge of the hover brush | `EDGE_NOISE` (0 gives a clean circle) |
| Brush size | `brushRadius()` |
| Padding and soft edge around the letters | `PAD_EM` (a fraction of the font size) |
| Bar and hover colors, Day and Night | `--wordmark-*` variables in `src/styles/global.css` |
| Size and letter spacing | the `wordmark` utility in `src/styles/global.css` |

If you change the font size or letter spacing, re-measure the word's width. The comment
above the `wordmark` utility explains how the size is calculated.

Users with "reduce motion" turned on see a static blue version of the wordmark with no hover
animation.
