# Monerik Phase 3 Design Assets & Tokens (`src/`)

Direktori `src/assets/` dan `src/styles/` ini menyimpan seluruh aset visual final dan token desain Monerik yang telah dikunci dari Fase 3 (`desain/monerik-design-system.figcraft`), siap digunakan langsung saat proyek Angular diinisialisasi pada Fase 4.

## 1. Struktur Aset (`src/assets/`)

- **`src/assets/logo/`** (9 SVG Final — Geometri 3-Pillar M & Emerald Peak tidak diubah):
  - `monerik-mark-light.svg` — Logomark 48×48 Light (`#09090B` + `#059669`)
  - `monerik-mark-dark.svg` — Logomark 48×48 Dark (`#FFFFFF` + `#10B981`)
  - `monerik-mark-mono.svg` — Logomark 48×48 Monochrome Hitam (`#09090B`)
  - `monerik-mark-mono-white.svg` — Logomark 48×48 Monochrome Putih (`#FFFFFF`)
  - `monerik-lockup-light.svg` — Logo + Wordmark Light (`#09090B` + `#059669`)
  - `monerik-lockup-dark.svg` — Logo + Wordmark Dark (`#FFFFFF` + `#10B981`)
  - `monerik-lockup-mono.svg` — Logo + Wordmark Monochrome Hitam (`#09090B`, wajib untuk cetak PDF slip gaji)
  - `monerik-lockup-mono-white.svg` — Logo + Wordmark Monochrome Putih (`#FFFFFF`)
  - `monerik-app-icon.svg` — App Icon Badge 56×56 (`#09090B` rounded + `#FAFAFA` + `#10B981`, cocok untuk favicon/PWA)
- **`src/assets/icons/`** — 67 SVG ikon UI (`1.5px` monoline) + `icon-custom-offline.svg` & `@2x.png`.
- **`src/assets/illustrations/`** — 11 ilustrasi *empty/error/system state* (`SVG` + `@2x.png`).

## 2. Token Desain (`src/styles/`)

- **`src/styles/tokens.css`** — Seluruh CSS Custom Properties (Zinc `50–950`, Emerald `emerald-600` `#059669` & `emerald-700` `#047857`, Amber, Red, Blue; Light & Dark mode; `Plus Jakarta Sans` + `JetBrains Mono` dengan `tabular-nums`; spacing 4/8px, radius, elevation, & `@media print`).
- **`src/styles/fonts.css`** — Import font `Plus Jakarta Sans` & `JetBrains Mono` (Google Fonts aktif; catatan `@fontsource-variable` siap dipakai saat `npm install` di Fase 4).
- **`src/styles/tailwind-theme.css`** — Template `@theme` Tailwind CSS v4 siap disalin/di-import ke `src/styles.css` proyek Angular.
- **`src/styles/design-tokens.json`** — Referensi token terstruktur (JSON).

## 3. Catatan Integrasi Fase 4 (`angular.json`)

Saat menjalankan `ng new` pada Fase 4, pastikan `angular.json` mendaftarkan folder `src/assets` agar seluruh logo/ikon/ilustrasi dapat diakses pada path `/assets/...`:

```json
"assets": [
  { "glob": "**/*", "input": "public" },
  { "glob": "**/*", "input": "src/assets", "output": "assets" }
]
```
