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
> - `src/data/portfolio.ts` holds Mohammed Shibili Basheer's real `profile`, `projects` (`Project[]`), `skills` (`SkillGroup[]`), and `socials` (`SocialLink[]`) data.
> - `src/layouts/BaseLayout.astro` implements the dark theme (`bg-zinc-950 text-zinc-100`), skip-to-content link, sticky/blurred `<header>` (`Navbar.astro`), `<main>` container (`max-w-5xl mx-auto px-4 sm:px-6 lg:px-8`), and `<footer>` (`Footer.astro`).
> - `Hero.astro`, `Projects.astro`, `Skills.astro`, and `Contact.astro` (with inline SVG icons for LinkedIn, GitHub, Email, WhatsApp and copy-to-clipboard feedback) are aligned with the updated `Profile`, `Project`, `SkillGroup`, and `SocialLink` interfaces and verified via `npm run build`.
> - Next up (Phase 3): Audit semantic HTML / WCAG AA contrast / `aria-*` labels, inject OpenGraph/Twitter/JSON-LD metadata, and verify clean `npm run build`.

### Phase 3: Code Quality, Accessibility & SEO Audit (ChatGPT Codex)
- [x] Audit semantic HTML, aria labels, WCAG AA contrast
- [x] Inject OpenGraph, Twitter Card, and JSON-LD schema
- [x] Verify clean `npm run build`

> Verified heading order, decorative icons, accessible action names, keyboard focus styles, and text color pairs from the built page. The lowest tested text contrast was 4.84:1.
> Set `SITE_URL` to the final public URL in the deployment build environment to enable absolute canonical and social image URLs. Verified the generated tags and Person JSON-LD with a test URL.
> Follow-up review added a solid hero name color in forced-colors mode and made favicon URLs respect Astro's base path. The static build passed with a test `SITE_URL`. Checked the generated heading order, decorative SVGs, focus ring classes, canonical URL, social image tags, and Person JSON-LD.

### Phase 4: Automated Browser QA (Antigravity Browser Agent)
- [x] Test Desktop (1440x900) and Mobile (390x844) viewports
- [x] Check for horizontal overflow and layout glitches during keyboard navigation
- [x] Run Lighthouse with desktop and mobile presets

> Chrome passed forward and reverse tab navigation, visible focus at all 15 tab stops, skip-link focus, the project anchor, keyboard activation of Copy Email, and forced-colors focus. Neither viewport had horizontal overflow.
> Lighthouse 13.8.0 scored 100 in Performance, Accessibility, Best Practices, and SEO for both presets on the local static preview built with a test `SITE_URL`.
> Live Antigravity Browser QA on `http://localhost:4321` (`1440x900` & `390x844` mobile emulation): verified 0 console/page errors, all sections visible, all 4 contact social SVGs (`LinkedIn`, `GitHub`, `Email`, `WhatsApp`) rendered (`20x20` inside `44x44` targets), smooth-scroll nav links (`#projects`, `#skills`, `#contact`), and `Copy Email` feedback. Fixed 390px header brand truncation and upgraded navbar, hero CTA, contact action, social icon, and footer tap targets to `>= 44px` height with `scrollWidth <= innerWidth` (`1425 <= 1440` desktop, `390 <= 390` mobile), followed by clean `npm run build`.
> Post-Phase-4 UI/UX Enhancements (Google Antigravity):
> - Added Tailwind v4 class-based Light/Dark mode toggle (`#theme-toggle` with FOUC prevention), Google Fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`), `IntersectionObserver` scroll-reveal, top `#scroll-progress-bar`, pointer-fine radial card spotlight borders, and `// 01.`–`// 05.` cipher-scramble hover tags (all respecting `prefers-reduced-motion`).
> - Merged Certifications into 3 interactive expandable cards (`CCNA`, `MD-102`, `AZ-104` with `/images/certifications/` assets), added `Education.astro` (`#education`), added floating & header `PingAgent.astro` (`#ping-drawer`), updated `Hero.astro` with a two-line animated dynamic greeting + local `ethical-recon.sh` card, and updated `Navbar.astro`, `Contact.astro` (`// ICMP ECHO`), and `Footer.astro` (`SYS.STATUS: ONLINE · READY FOR DEPLOYMENT`).
> - Verified `npm run build` (`1 page(s) built in 681ms`, static output) and inspected `dist/index.html`; live Chrome DevTools QA for these latest UI/UX updates is pending Chrome remote debugging (`DevToolsActivePort` unavailable).

### Phase 5: GitHub & Live Hosting
- [ ] Push to GitHub and deploy to Vercel/Netlify
