# Master Execution Tracker (`PLAN.md`)

## Status Legend
- `[ ]` Pending
- `[/]` In Progress
- `[x]` Completed

### Phase 0: Setup & Governance
- [x] Initialise Git repository (`main`)
- [x] Configure `.gitignore`
- [x] Establish `AGENTS.md`, `CLAUDE.md`, and `PLAN.md`

### Phase 1: Tech Stack & Scaffolding (Google Antigravity)
- [x] Scaffold Astro project (static output mode, strict TypeScript)
- [x] Configure Tailwind CSS integration
- [x] Set up `src/styles/global.css` and component directories

> **Handoff Note (Antigravity → Claude Code):**
> Astro (`output: 'static'`, strict TypeScript) and Tailwind CSS v4 (`@tailwindcss/vite`) are configured and verified.
> - `src/layouts/BaseLayout.astro` imports `src/styles/global.css` (with `@layer base` smooth scrolling + reduced-motion fallback).
> - `src/data/portfolio.ts` exports strongly-typed `Profile`, `Project`, `Skill`, and `SocialLink` interfaces plus empty/placeholder exports ready to populate.
> - Scaffolded component shells in `src/components/`: `Navbar.astro`, `Hero.astro`, `Projects.astro`, `Skills.astro`, `Contact.astro`, and `Footer.astro`, wired into `src/pages/index.astro`.
> - Next up (Phase 2): Design and implement component layouts/tokens in Tailwind CSS, and populate `src/data/portfolio.ts`.

### Phase 2: UI Design & Content Integration (Reassigned from Claude Code → Google Antigravity)
- [x] Build `BaseLayout.astro`, `Hero.astro`, `Projects.astro`, `Skills.astro`, `Contact.astro`
- [x] Populate `src/data/portfolio.ts`

> **Handoff Note (Antigravity → ChatGPT Codex):**
> Phase 2 was reassigned to Antigravity and completed.
> - `src/data/portfolio.ts` exports strongly-typed `profile`, `projects`, `skills`, and `socials` populated with clear `{{TOKEN}}` placeholders.
> - `src/layouts/BaseLayout.astro` implements the dark theme (`bg-zinc-950 text-zinc-100`), skip-to-content link, sticky/blurred `<header>` (`Navbar.astro`), `<main>` container (`max-w-5xl mx-auto px-4 sm:px-6 lg:px-8`), and `<footer>` (`Footer.astro`).
> - Implemented `Hero.astro`, `Projects.astro`, `Skills.astro`, and `Contact.astro` (including copy-to-clipboard feedback and social icon links) and assembled in `src/pages/index.astro`.
> - Next up (Phase 3): Audit semantic HTML / WCAG AA contrast / `aria-*` labels, inject OpenGraph/Twitter/JSON-LD metadata, and verify clean `npm run build`.

### Phase 3: Code Quality, Accessibility & SEO Audit (ChatGPT Codex)
- [ ] Audit semantic HTML, aria labels, WCAG AA contrast
- [ ] Inject OpenGraph, Twitter Card, and JSON-LD schema
- [ ] Verify clean `npm run build`

### Phase 4: Automated Browser QA (Antigravity Browser Agent)
- [ ] Test Desktop (1440x900) and Mobile (390x844) viewports
- [ ] Fix overflow or layout glitches

### Phase 5: GitHub & Live Hosting
- [ ] Push to GitHub and deploy to Vercel/Netlify
