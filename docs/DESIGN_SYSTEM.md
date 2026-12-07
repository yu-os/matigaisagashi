# Design System — おえかき まちがいさがし (Picture-Book Atelier)

Grounded in `.agents/skills/frontend-design/SKILL.md` and `.agents/skills/ui-ux-pro-max/SKILL.md` (`Educational App`: Storytelling-Driven + Tactile Clay/Picture-Book UI + Micro-interactions).

## 1. Aesthetic Direction
- **Theme**: Warm picture-book atelier (*えほん の アトリエ*) — clean watercolor-paper surfaces that frame children's illustrations like mounted gallery prints, paired with tactile crayon-bright action buttons.
- **Restraint**: Let the children's artwork be the visual star. Keep surrounding UI crisp, uncluttered, and calm so kids focus effortlessly on spotting differences.
- **No generic AI tells**:
  - Avoid cold `#0B0B0B` / `#F4F1EA` / `#D97757` defaults, generic indigo-purple gradients, or ALL-CAPS eyebrow labels.
  - Never use emojis as UI icons; use crisp rounded SVG icons (`lucide-react`) and custom hand-drawn SVG accents (circles, hanamaru stamp, stars).

## 2. Color Tokens
| Token | Hex | Role |
|---|---|---|
| `--bg-paper` | `#FFFBF2` | Main warm watercolor-paper canvas |
| `--bg-card` | `#FFFFFF` | Picture-book stage card & modal surface |
| `--bg-parchment` | `#FDF6E9` | Subtle secondary surface / parent panel |
| `--ink-primary` | `#3A2E28` | Warm charcoal-brown text (high contrast >= 10:1 on `#FFFBF2`) |
| `--ink-muted` | `#6E5D54` | Secondary labels / captions (>= 5.5:1 on `#FFFBF2`) |
| `--accent-coral` | `#FF6B57` | Primary CTA, found circles, hanamaru stamp |
| `--accent-sun` | `#FFC947` | Stars, hint spotlight, warm highlights |
| `--accent-meadow` | `#4EC58B` | Success / found confirmation / safe save action |
| `--accent-sky` | `#4DA8FF` | Zoom, info, Gem guide accents |
| `--border-soft` | `#EADFD0` | Tactile card borders (2px–3px warm edge) |

## 3. Typography
- **Display & UI**: `'M PLUS Rounded 1c', 'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic UI', sans-serif`
- **Scale & Hierarchy**:
  - Child-facing screens (`Home`, `Play`, `Clear`): **100% ひらがな** (with stage titles displayed as entered, sample in ひらがな).
  - Parent-facing screens (`Create`, `Adjust`, `GemGuide`, `おとなメニュー`): clear everyday Japanese with concise helper text.
  - Tabular numbers (`tabular-nums`) for star counts and optional timer.

## 4. Layout & Interaction Principles
- **Touch Targets**: All child buttons ≥ `48px × 48px` (primary CTAs `52px–56px`), generous `>= 8px` gaps, `touch-action: manipulation` on UI buttons and `touch-action: none` on zoomable canvas pairs.
- **Responsive Play Layout**:
  - Landscape (`md:` / wide viewport or `aspect-ratio > 1`): 2 pictures side-by-side in a single `100dvh` workspace with zero page scroll.
  - Portrait mobile: 2 pictures stacked top-and-bottom cleanly within `100dvh`.
- **Tactile Clay/Book Borders & Motion**:
  - Tactile 2px–3px warm border + soft bottom lip (`box-shadow: 0 4px 0 #EADFD0`) on interactive storybook buttons that depress on `:active` (`translateY(2px)`).
  - Motion answers user taps immediately (< 100ms feedback): hand-drawn SVG circle stroke animation, sparkle pop, gentle `おしい！` horizontal wobble (never punitive), bouncy `はなまる！` stamp.
  - Respect `prefers-reduced-motion: reduce`.
- **Accessibility**:
  - Visible keyboard focus rings (`focus-visible:ring-3`).
  - `aria-label` on all icon-only controls (`おと`, `ヒント`, `ズーム`, `もどる`).
  - Color is never the sole indicator (stars + numbers, icons + labels).
