# AGENTS.md - Rules of Engagement & Single Source of Truth

## Multi-Agent Architecture
- **Antigravity Agent:** Project scaffolding, architectural setup, headless browser QA.
- **Claude Code:** Component design, Tailwind layout, design-token implementation, content templating.
- **ChatGPT Codex:** Code refactoring, accessibility (a11y), SEO/OpenGraph injection, static build validation.

## Universal Project Constraints
1. **Tech Stack:** Astro (Static Site Generation), Tailwind CSS, TypeScript.
2. **Performance Budget:** 100/100 Lighthouse score across Performance, Accessibility, Best Practices, and SEO.
3. **No Unplanned Dependencies:** Do not install heavy client-side UI libraries (e.g., React, Vue) unless zero-JS vanilla Astro components cannot achieve the required functionality.
4. **Handoff Protocol:**
   - Always read `PLAN.md` before starting work.
   - Update `PLAN.md` checkboxes and notes immediately upon completion.
   - Verify uncommitted changes with `git status` before finishing a turn.
   - Do not overwrite existing components without explicit architectural rationale.
