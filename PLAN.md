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
>
> **Design System, Motion & Privacy Branch (`portfolio-privacy` — Uncommitted):**
> - Created [DESIGN.md](DESIGN.md) (Linear/Stripe-inspired tokens for Light/Dark palettes, typography scale, spacing rhythm, hairline borders, and motion timing) and synced `:root`/`.dark` tokens in `src/styles/global.css`.
> - Privacy cleanup on `portfolio-privacy`: updated firewall project copy, removed raw credential IDs/certification numbers/scan images (`public/images/certifications/`), added generic non-identifying SVGs in `public/badges/` (`ccna.svg`, `md-102.svg`, `az-104.svg`) with inline SVG `onerror` fallbacks and optional `verifyUrl` support, and updated `PingAgent.astro` (`"Certifications"` chip, zero IDs).
> - Installed `gsap` (`^3.15.1`) and `animejs` (`^5.0.1`): wired GSAP + ScrollTrigger section choreography in `BaseLayout.astro` (keeping Hero visible at LCP) and Anime.js v5 micro-interactions across `Hero.astro`, `Certifications.astro`, and `PingAgent.astro`, all gated by `prefers-reduced-motion: reduce`.
> - Verified `git diff --check`, `npm run build` (`1 page(s) built in 1.13s`), and `npm run preview` HTTP `200` responses; live Chrome DevTools QA (`1440x900` / `390x844` Light & Dark) could not run because `DevToolsActivePort` was unavailable.
> - **Cyberpunk Command Center Overhaul (`portfolio-privacy` — Uncommitted):**
>   - Overhauled dark palette to `#07090E` obsidian, `#00F0FF` cyan, `#00FF9D` emerald, and `#FF0055` alert-red with glassmorphic `.hud-panel` framing and subtle scanlines in `src/styles/global.css` + `src/layouts/BaseLayout.astro` (preserving crisp Light mode via `.dark`).
>   - Added `src/components/NetworkCanvas.astro` (full-bleed 3D-projected network topology & packet flow canvas with cursor parallax and `prefers-reduced-motion` static frame), `src/components/CliTerminal.astro` (`help`, `whoami`, `scan-network`, `show-scripts`, `certs`, `clear` grounded in real `portfolio.ts` data), and `src/components/PacketDefender.astro` (HTML5 Canvas mini-game with `BLOCK_FLOOD`, `DPI_FILTER`, `Intercept Threat`, Score, Blocked, Integrity %, and mode toggle).
>   - Upgraded `src/components/Certifications.astro` into the **Security Clearance Vault** with 3D pointer-tracking tilt physics, `scale(1.25)` badge lift, neon rim glow, floating/expandable HUD tooltip, and zero raw IDs; added live HUD status indicators (`SYSTEM STATUS: SECURE`, `AUTOMATION PIPELINE: ACTIVE`, live RTT/PKT/S telemetry) across `Navbar.astro`, `Hero.astro`, and `Footer.astro`.
>   - Verified `git diff --check`, `npm run build` (`1 page(s) built in 735ms`), `npm run preview` HTTP `200` responses, and `dist/` checks (zero removed IDs, zero invented Ansible/Terraform items); live Chrome DevTools QA (`1440x900` / `390x844`) could not run because `DevToolsActivePort` was unavailable.
> - **3D Anime / Command Center Overhaul (`portfolio-privacy` — Uncommitted):**
>   - Tuned obsidian `#06080D`, electric cyan `#00F0FF`, crimson alert `#FF0055`, and terminal-emerald `#00FF9D` tokens in `src/styles/global.css` + `src/layouts/BaseLayout.astro`, adding `.hud-chamfer` angled corners, `IntersectionObserver` staggered 3D card entrances (`html.io-ready`), cursor-reactive `perspective(1000px)` card tilt, `.hud-scanlines`, sweeping scan bars, pulsing `.hud-led` indicators, and holographic badge shimmer (`scale(1.28) translateZ(30px)`) in `src/components/Certifications.astro`.
>   - Added `src/components/SpeedDiagnostic.astro` (real `performance.now()` Ping & Jitter probing, animated Download/Upload/Peak Mbps & Packet Loss readouts, dual-arc SVG speedometer, plasma progress bars, and live `<canvas>` waveform) and replaced `BreachProtocol.astro` with `src/components/PacketInspector.astro` (Zero-Trust Packet Inspector mini-game covering plaintext Telnet `:23`, TLS `:443`, SYN flood, SQLi, SMB `:445`, and IPsec `:500` with 8s countdown bar, `[ ALLOW ]` / `[ DROP PORT ]` / `[ QUARANTINE ]` controls, 1-line SOC Analyst Intel explanations, Threat Score, and Uptime %).
>   - Built pure WebAudio synthesizer `src/scripts/cyberAudio.ts` + fixed top-right (`z-[9999]`) animated 4-bar equalizer icon (`#hud-audio-toggle`) in `src/layouts/BaseLayout.astro` (defaulting OFF until user interaction), plus updated `src/components/CliTerminal.astro` (`help`, `whoami`, `show-topology`, `run-ansible-audit` mapped to PowerShell/Python/Power Automate/Excel Power Query & compliance audits, `certs`, `clear` with animated line output & keystroke/sonar SFX).
>   - Verified `git diff --check` and `npm run build` (`1 page(s) built in 2.11s`) after edits; live Chrome DevTools QA (`1440x900` / `390x844`) was blocked because `DevToolsActivePort` was unavailable.

### Phase 5: GitHub & Live Hosting
- [ ] Push to GitHub and deploy to Vercel/Netlify
