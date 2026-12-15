# DESIGN.md — Engineering Design System

A precision, low-noise design system tailored for enterprise networking, firewall security, cloud infrastructure, M365 endpoint engineering, and IT automation. Inspired by the structural clarity of Linear and Stripe technical documentation.

---

## 1. Visual Principles
- **Signal over Noise:** Crisp `1px` hairline borders, high-contrast zinc neutrals, and restrained emerald/teal operational accents. Zero decorative neon-purple gradients or redundant UI chrome.
- **Technical Authenticity:** Monospace CLI prefixes (`// 01.`–`// 05.`), terminal identifiers (`shibili@netsec:~$`, `ethical-recon.sh`), and diagnostic tooling (`Ping`) mirror real operational workflows.
- **Accessibility First:** WCAG 2.1 AA contrast (`>= 4.5:1` normal text, `>= 3:1` UI graphics) enforced across both Light and Dark themes, paired with `focus-visible:ring-2` indicators and `>= 44px` mobile touch targets.

---

## 2. Color Tokens

| Token Role | Light Mode (`:root`) | Dark Mode (`.dark`) | Contrast Notes |
| --- | --- | --- | --- |
| **Canvas (`--surface-canvas`)** | `#fafafa` (`zinc-50`) | `#09090b` (`zinc-950`) | Primary page backdrop |
| **Card Surface (`--surface-card`)** | `#ffffff` (`white`) | `rgba(24, 24, 27, 0.45)` (`zinc-900/45`) | Elevated hairline cards |
| **Inset Surface (`--surface-inset`)** | `#f4f4f5` (`zinc-100`) | `#09090b` (`zinc-950`) | Badges, code wells, inputs |
| **Hairline Border (`--border-hairline`)** | `#e4e4e7` (`zinc-200`) | `#27272a` (`zinc-800`) | `1px` structural dividers |
| **Primary Text (`--text-primary`)** | `#18181b` (`zinc-900`) | `#f4f4f5` (`zinc-100`) | `> 16:1` on canvas |
| **Secondary Text (`--text-secondary`)** | `#52525b` (`zinc-600`) | `#a1a1aa` (`zinc-400`) | `>= 6.7:1` WCAG AA safe |
| **Primary Accent (`--accent-primary`)** | `#047857` (`emerald-700`) | `#10b981` / `#34d399` (`emerald-500/400`) | Buttons, active indicators |
| **Secondary Accent (`--accent-teal`)** | `#0f766e` (`teal-700`) | `#2dd4bf` (`teal-400`) | CLI tags, issuer labels, badges |

---

## 3. Typography Scale

| Role | Token | Font Family | Usage |
| --- | --- | --- | --- |
| **Display** | `--font-display` | `Space Grotesk` | `h1` (`2rem`–`3.15rem`), `h2` (`1.5rem`–`1.875rem`), `h3` (`1.125rem`) |
| **Body** | `--font-sans` | `Inter` | Prose (`1rem`–`1.125rem`), card descriptions (`0.875rem`), `1.6` leading |
| **Technical** | `--font-mono` | `JetBrains Mono` | `// 01.` section tags (`0.75rem`), terminal prompt, skill badges, `Ping` logs |

---

## 4. Spacing Rhythm & Layout Grid
- **Max Container Width:** `max-w-5xl` (`1024px`) with `px-4 sm:px-6 lg:px-8` gutters.
- **Section Cadence:** `py-16 sm:py-20` separated by `1px` `border-t` hairlines and `scroll-padding-top` (`7.5rem` mobile, `5rem` `md+`) for sticky header clearance.
- **Asymmetric & Structured Grids:**
  - **Hero:** `12`-column asymmetric split (`lg:col-span-7` intro + `lg:col-span-5` `ethical-recon.sh` terminal card).
  - **Projects:** Indexed `2`-column catalog (`grid-cols-1 md:grid-cols-2`, `gap-6`).
  - **Skills:** `3`-column capability matrix (`sm:grid-cols-2 lg:grid-cols-3`, `gap-6`).
  - **Certifications:** `3`-column unified credential cards (`lg:grid-cols-3`, `gap-6`) with `64×64` badges.
  - **Education & Contact:** Horizontal split row (`sm:flex-row`) and centered `max-w-2xl` ICMP Echo card.

---

## 5. Hairline Border & Spotlight Hierarchy
- **Base Card:** `1px solid` hairline (`border-zinc-200 dark:border-zinc-800`), `rounded-xl` (`12px`), `shadow-xs` in Light mode.
- **Hover Spotlight (`.card-glow`):** Guarded for `(hover: hover) and (pointer: fine)`; renders a `1.5px` masked radial-gradient border illumination tracking `--mouse-x` / `--mouse-y` with `-2px` Y-elevation.

---

## 6. Motion Timing Curves & Reduced Motion
- **Scroll Choreography (GSAP + ScrollTrigger):** `power3.out`, `0.55s` duration, `0.06s` stagger, GPU-only `y: 18` + `opacity`, `once: true`, `clearProps: 'transform,opacity'`. Never hides above-the-fold Hero LCP or blocks no-JS rendering.
- **Micro-Interactions (Anime.js v5):**
  - Greeting entrance & recon terminal decrypt: `outExpo` / `outCubic` (`240ms`–`520ms`, `85ms` stagger).
  - Certification badge pulse & panel reveal: `outCubic` / `outBack` (`240ms`–`320ms`).
  - Ping drawer open/close & chat bubbles: `outExpo` (`240ms` open, `160ms` close).
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Checked via `gsap.matchMedia()` and `window.matchMedia(...)` in all scripts plus CSS fallbacks; disables all transforms, scrambles, and transitions immediately.
