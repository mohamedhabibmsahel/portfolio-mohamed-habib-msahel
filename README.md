# Portfolio — Mohamed Habib Msahel

Freelance portfolio with an explorable 3D town at `/town`, built with Next.js, deployed to GitHub Pages.

**Live:** https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel/

## Stack

Next.js (static export) · TypeScript · three.js · Framer Motion · Web Audio API

## Pages

- `/` and `/fr`: client-facing home page. Copy lives in `src/data/home.ts`.
  The 3D layer is `src/components/home/scenes.ts`: a phone (`devices.ts`) running small
  copies of the apps drawn on a canvas (`screens.ts`), with sample data only.
- `/projects`: case studies, from `src/data/case-studies.ts`.
- `/town`: the 3D town. Code in `src/world`, texts in `src/data/town.ts`, models built by
  the Blender scripts in `blender/` (`pip install bpy`). `/terminal`, its old address, redirects there.

The CVs are printed from `cv/cv-fr.html` and `cv/cv-en.html` with Chrome
(Print, Save as PDF, no margins) into `public/assets/`.

## Development

```bash
cd hacker-portfolio
npm ci
npm run dev
```

## Deployment

Pushing to `main` triggers `.github/workflows/deploy-nextjs.yml`, which builds
`hacker-portfolio` and publishes `hacker-portfolio/out` to GitHub Pages.

The site is served under the `/portfolio-mohamed-habib-msahel` base path, set in
`next.config.ts`. Raw `<img>` tags and Open Graph image paths do **not** get that
prefix automatically — write it out in full, as the existing asset paths do.
