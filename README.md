# Tanvir Hossain Ovi | Personal and Research Site

Personal academic portfolio for Tanvir Hossain Ovi, an EEG and brain-computer
interface researcher. Built with Next.js (App Router), TypeScript, Tailwind CSS v4,
and Framer Motion.

Live site: https://tanvir-hossain-ovi.me

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

## Project structure

- `src/app/(site)/`: pages for Home, Research, Experience, About, and Contact.
- `src/components/`: UI components, grouped by page where relevant.
- `src/content/site.json`: every word, link, number and photo on the site. Edit it from the site editor at `/admin` (see [ADMIN.md](ADMIN.md)) or by hand.
- `src/lib/data.ts`: typed shortcuts into that content for the components.
- `src/app/admin/`, `src/app/api/admin/`, `src/components/admin/`: the site editor.
- `public/images/`: portrait and experiment setup photos.
- `public/docs/`: downloadable CV PDF.
- `public/brain-surface.bin`: the detailed MRI-derived hero envelope (see Credits).
- `public/video/`: optimized Higgsfield neural-dive video and poster.

## The hero brain

The home hero renders a translucent neural brain with `three.js` and
`@react-three/fiber` (`src/components/home/NeuralBrain.tsx`). Both pial
hemispheres, the cerebellum and brainstem retain approximately 149,000 triangles.
Smooth Fresnel shading and fine cortical points preserve the folded outline
without an opaque surface. `NeuralSignalNetwork.tsx` adds eight traveling
impulses, curved trails and node-arrival flashes. The lower brainstem is
lengthened for a clear medullary silhouette; this is a stylized illustration,
not a clinical model or measured neural activity.

On desktop the brain opens large and centred, rotates, then glides right and
shrinks into its resting position. The copy and reading-column scrim enter only
after the 3D scene is ready, with a timeout fallback for unavailable graphics.
Pointer tilt and ambient rotation remain active after the opening.
Geometry is served in a compact binary file, with its format documented in
`public/brain-surface.LICENSE.txt`. The old point-cloud asset remains for history
but is no longer loaded.

The render loop pauses outside the viewport and in background tabs. Phones use
a lower pixel ratio and a dedicated stage below the copy so the brain stays
visible without overlapping the text. If the mesh or WebGL cannot load, an SVG signal field is
shown; visitors who prefer reduced motion receive that static alternative.

The "Inside the work" scene uses the existing Higgsfield Cinema Studio Pro
video, with separate desktop and mobile encodes. The scroll journey spans
two viewport heights on desktop (300svh total minus the 100svh stage), and
1.8 on mobile. Seeks are serialized and the current target
is approached with time-based easing. Reduced motion displays all four stages
as normal text, without loading the video.

## Credits

The 3D brain geometry (`public/brain-surface.bin` and `public/brain-points.json`) is derived from the
**"Brain for Blender"** mesh by **Anderson M. Winkler** (brainder.org), a real
human brain reconstructed from MRI.

- Source: https://brainder.org/research/brain-for-blender/
- License: Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0),
  https://creativecommons.org/licenses/by-sa/3.0/
- Both derived geometry files are made available under CC BY-SA 3.0.
  See their adjacent LICENSE.txt files for attribution and processing details.

## Contact form

The contact form posts to Formspree (https://formspree.io). To enable email delivery:

1. Create a free form at formspree.io and copy its form ID.
2. Copy `.env.local.example` to `.env.local`.
3. Set `NEXT_PUBLIC_FORMSPREE_ID` to your form ID.
4. Restart the dev server.

Until this is configured, submitting the form opens the visitor's email client with a
pre-filled message instead, so the form is never broken.

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Go to https://vercel.com/new and import the repository.
3. Vercel detects Next.js automatically. Click Deploy.
4. Add `NEXT_PUBLIC_FORMSPREE_ID` under Project Settings, Environment Variables, so the
   contact form can send email.

Every push to the `main` branch redeploys the site automatically.

## Domain

The site answers at two addresses:

| Address | Cost | Role |
|---|---|---|
| **https://tanvir-hossain-ovi.me** | paid, Namecheap, expires 3 July 2027 | main address while it is renewed |
| **https://tanvir-hossain-ovi.vercel.app** | free | always works, same pages |

A domain that has lapsed shows Namecheap's parking page and cannot send anybody
anywhere, so the move to the free address happens before that. `src/lib/site-url.ts`
reads the expiry date from the .me registry once a day. When the date is less than
45 days away and the domain has not been renewed:

- visitors on the .me address are sent to the same page on the free address
  (`src/components/DomainHandover.tsx`);
- canonical links, share cards, the sitemap and structured data switch to the free
  address, which gives search engines six weeks to follow;
- a small service worker (`/sw.js`, `src/app/sw.js/route.ts`) keeps doing this for
  people who have visited before, even after the domain has stopped working.

**Renewing the domain undoes all of it within a day, with no change here.** Update
`RECORDED_EXPIRY` in `src/lib/site-url.ts` after a renewal; it is only used when the
registry cannot be reached. Use the free address wherever a link cannot be changed
later, such as a PDF.

To move to another paid domain, change the site address in the admin panel
(Search and sharing) and the expiry date in that file.

## Build

```bash
npm run build
npm run start
```
