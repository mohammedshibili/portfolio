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
- [ ] Scaffold Astro project (static output mode, strict TypeScript)
- [ ] Configure Tailwind CSS integration
- [ ] Set up `src/styles/global.css` and component directories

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
