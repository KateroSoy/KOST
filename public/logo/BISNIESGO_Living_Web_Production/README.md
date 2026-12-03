# BISNIESGO Living — Production Web Brand Pack

This folder is structured so you can copy `public/brand` directly into a production website.

## Recommended use

- Header / navbar: `/brand/logo-horizontal.webp`
- Hero or centered brand lockup: `/brand/logo-stacked.webp`
- Compact UI / mobile header: `/brand/logo-mark.webp`
- Dark background: `/brand/logo-horizontal-reversed.webp`
- Browser favicon: `/brand/favicon.ico`
- iOS home screen: `/brand/apple-touch-icon.png`
- PWA: `/brand/icon-192.png`, `/brand/icon-512.png`, `/brand/icon-maskable-512.png`
- Open Graph: `/brand/og-image.jpg`
- Twitter/X card: `/brand/twitter-card.jpg`
- Manifest: `/brand/site.webmanifest`
- Brand tokens / sizing helpers: `/brand/brand.css`

## HTML example

```html
<img
  src="/brand/logo-horizontal.webp"
  alt="BISNIESGO Living"
  width="290"
  height="102"
  decoding="async"
/>
```

For the logo above the fold, add `fetchpriority="high"`. For logos below the fold, add `loading="lazy"`.

## Next.js

Copy `examples/BisniesgoLivingLogo.tsx` into your components folder and merge
`examples/nextjs-metadata.ts` into your root layout metadata.

## Brand colors

- Forest: `#0F4D46`
- Olive: `#6B7F56`
- Sage: `#A7B899`
- Warm Sand: `#DCC9A6`
- Ivory: `#FAF8F1`

## Production note

These web assets are prepared from the approved BISNIESGO Living brand board and optimized for digital use.
For very large physical signage, legal trademark master artwork, embroidery, or offset print,
commission a manually rebuilt vector master (SVG/PDF/EPS) rather than enlarging raster artwork.
