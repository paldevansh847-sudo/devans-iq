# DEVANS IQ — Brand Identity & Design System

> **Status:** Phase 0 Draft (Pending Approval)  
> **Tagline:** *"Intelligence Behind Every Conversation."*

---

## 1. Visual Identity & Color Tokens

| Token | Hex | Usage |
|---|---|---|
| `--bg-base` | `#080D18` | Primary application & marketing background |
| `--bg-surface` | `#111827` | Cards, sidebar, dashboard panels |
| `--bg-elevated` | `#182235` | Modals, dropdowns, hover states, active cards |
| `--accent-primary` | `#7C5CFC` | Primary CTAs, active nav indicators, focus rings |
| `--accent-secondary` | `#22D3EE` | Subtle highlights, status badges, data accents |
| `--text-primary` | `#F8FAFC` | Headings, primary body copy |
| `--text-muted` | `#94A3B8` | Secondary labels, helper text, table headers |
| `--border-subtle` | `rgba(248, 250, 252, 0.08)` | Crisp 1px hairlines |

---

## 2. Typography
- **Font Family:** `Inter` (or `Geist`), loaded cleanly with `font-display: swap`.
- **Scale:**
  - Marketing H1: `48px–64px` (`font-bold`, tight tracking `-0.02em`)
  - Dashboard H1: `24px` (`font-semibold`)
  - Section Title: `16px–18px` (`font-semibold`)
  - Body: `14px` (`leading-relaxed`)
  - Caption / Badge: `12px` (`font-medium`)

---

## 3. Design Principles
- **Restrained Dark SaaS:** High contrast, crisp 1px borders, subtle glassmorphism (`backdrop-blur-md`) only on floating headers/modals.
- **No Visual Noise:** Avoid excessive neon glows, rainbow gradients, or oversized cards.
- **Practicality First:** Dashboard remains lightweight; 3D (Three.js / R3F) is reserved selectively for the Marketing Hero.
- **Consistent Branding:** Shared tokens across Marketing Site, Dashboard, Embeddable Widget, and Email Templates.

---

## 4. Logo Direction
- **Concept:** Geometric monogram combining a clean speech-bubble contour with an abstract neural/IQ node (`D` + spark/node), rendered in `#7C5CFC` → `#22D3EE` subtle gradient on `#080D18`.
- **Note:** Name and domain legal clearance must be verified separately before commercial launch.

---

## 5. Module Specifications

### 5.1 Marketing Website
- Sticky Navbar (Logo, Features, How it Works, Pricing, FAQ, Login, Get Started CTA).
- Hero Section (Headline, subheadline, primary CTA, interactive 3D AI/conversation canvas in Phase 8).
- Product Demo, Features Grid, 3-Step How It Works, Use Cases, Pricing Tiers (configurable placeholders), FAQ Accordion, Footer.

### 5.2 Dashboard Shell
- **Left Sidebar (8 Modules):** Overview, My Chatbots, Knowledge Base, Conversations, Analytics, Integrations, Billing, Settings.
- **Top Bar:** Workspace switcher, user profile menu, quick "New Chatbot" CTA.
- **Empty States:** Clear, actionable empty states for new accounts (e.g., "Create your first chatbot").
