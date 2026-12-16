# Design System (`DESIGN.md`)

## 1. Visual Architecture (Matched to Reference Rhythm)
Built around the reference proportions, typography hierarchy, centered hero selection stage, 3D perspective carousel, asymmetric service/focus demonstrations, and stacked rounded-top sheets — re-themed cleanly in **Blue** with persistent **Dark** (default) and **Light** modes.

## 2. Color Tokens
| Token | Dark Mode (default `.dark`) | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg` | `#090D16` | `#F8FAFC` | Primary canvas & header backdrop |
| `--surface` | `#0F172A` | `#FFFFFF` | Cards, carousel panels, stacked sheets, Ping drawer |
| `--surface-elevated` | `#0B1220` | `#F1F5F9` | Nested previews, tags, inputs |
| `--accent` | `#38BDF8` | `#2563EB` | Interactive highlights, active nav dots, progress bar, focus rings |
| `--fg` | `#F8FAFC` | `#0F172A` | High-contrast display headings & primary copy |
| `--muted` | `#94A3B8` | `#475569` | Secondary labels & metadata |

## 3. Typography & Motion
- **Fonts:** `Poppins` (800 display), `Space Grotesk` (500–700 headings), `Manrope` (400–700 body/buttons), `JetBrains Mono` (400–600 technical eyebrows & counters), `Mrs Saint Delafield` (script overlap accents).
- **Motion Stack:** **Lenis** + **GSAP ScrollTrigger** synced via `gsap.ticker`, staggered hero reveal, cycling role focus, magnetic pill hover, 3D carousel perspective transitions, cursor-tracking card spotlights/tilt, and full `prefers-reduced-motion: reduce` support.
