
You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` in `@Component` decorator
- Prefer inline templates for small components
- Prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Use the `inject()` function instead of constructor injection

# Project Rules: Monerik App (Modern Precision Fintech)

## 1. Figcraft Design Synchronization (Primary Source of Truth)
- **ALWAYS check Figcraft first**: Before building or updating any UI page, layout, or component, inspect the connected Figcraft design tokens, frames, spacing, and visual hierarchy.
- **Follow Figcraft fidelity**: Match the exact layout structure, copywriting, color tokens, and component states defined in Figcraft while adhering to the technical rules below.

## 2. Tech Stack & Architecture
- Framework: Angular (Standalone Components, Angular Signals, control flow `@if` / `@switch` / `@for`).
- Styling: Tailwind CSS v4 (`@import "tailwindcss";` & `@theme` in `src/styles.css`).
- Backend/Data: Supabase.

## 3. Typography & Color Tokens
- Primary Sans Font: `Plus Jakarta Sans` (`font-sans`).
- Monospace Font: `JetBrains Mono` (`font-mono`).
- Color Tokens (sync exact hex values with Figcraft if customized, defaulting to Modern Precision Fintech):
  - Canvas background: `#fafafa` (`bg-fintech-canvas` / `zinc-50`)
  - Surface / Card: `#ffffff` (`bg-fintech-surface`)
  - Border: `#e4e4e7` (`border-fintech-border` / `border-zinc-200`)
  - Primary Ink: `#09090b` (`text-fintech-ink` / `zinc-950`)
  - Muted Text: `#71717a` (`text-fintech-muted` / `zinc-500`)
  - Primary Accent: `#059669` (`bg-fintech-accent` / `emerald-600`)
  - Danger / Error: `#dc2626` (`text-fintech-danger` / `red-600`)

## 4. Strict Visual Rules
- **Spacing Grid**: Strictly use multiples of 4px / 8px (`p-4`, `p-6`, `gap-4`, `gap-6`, `space-y-4`).
- **Borders & Elevation**: Use crisp 1px borders (`border border-zinc-200`). **NEVER** use purple-blue gradients or heavy drop shadows (`shadow-lg`, `shadow-xl`, `shadow-2xl` are forbidden).
- **Numeric Precision**: **ALWAYS** apply `font-mono tabular-nums` (or `.fintech-number`) to all Rupiah amounts (e.g., `Rp 12.500.000`) and masked account numbers (e.g., `•••• 4821`).

## 5. Mandatory 4 Screen States & Shared UI Components
Every data-driven page or view MUST implement and reuse the shared UI utilities in `src/app/shared/ui/` following the Figcraft aesthetic:
1. **Loading Skeleton**: Animated placeholder matching Figcraft layout proportions while fetching data from Supabase.
2. **Empty State + CTA**: Clean message explaining no data exists yet + primary action button (CTA).
3. **Error State + Retry ("Coba Lagi")**: Clear error banner/card with a retry button triggering re-fetch.
4. **Toast Feedback**: Global toast notification service + component for instant success/error action feedback.
