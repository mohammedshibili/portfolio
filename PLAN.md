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

### Phase 2: UI Design & Content Integration (Claude Code)
- [ ] Build `BaseLayout.astro`, `Hero.astro`, `Projects.astro`, `Skills.astro`, `Contact.astro`
- [ ] Populate `src/data/portfolio.ts`

### Phase 3: Code Quality, Accessibility & SEO Audit (ChatGPT Codex)
- [ ] Audit semantic HTML, aria labels, WCAG AA contrast
- [ ] Inject OpenGraph, Twitter Card, and JSON-LD schema
- [ ] Verify clean `npm run build`

### Phase 4: Automated Browser QA (Antigravity Browser Agent)
- [ ] Test Desktop (1440x900) and Mobile (390x844) viewports
- [ ] Fix overflow or layout glitches

### Phase 5: GitHub & Live Hosting
- [ ] Push to GitHub and deploy to Vercel/Netlify
