import React from 'react';

// Official BISNIESGO Living logo (static/brand, trimmed of transparent padding).
// `tone="light"` is the reversed ivory version for dark backgrounds.
type Variant = 'horizontal' | 'mark';
type Tone = 'color' | 'light';

interface BrandLogoProps {
  variant?: Variant;
  tone?: Tone;
  /** Tailwind height classes; width follows the logo's aspect ratio. */
  className?: string;
}

const SOURCES: Record<Variant, Record<Tone, { src: string; srcSet: string; ratio: number }>> = {
  horizontal: {
    color: { src: '/brand/logo-horizontal-480w.webp', srcSet: '/brand/logo-horizontal-480w.webp 1x, /brand/logo-horizontal-960w.webp 2x', ratio: 480 / 158 },
    light: { src: '/brand/logo-horizontal-reversed-480w.webp', srcSet: '/brand/logo-horizontal-reversed-480w.webp 1x, /brand/logo-horizontal-reversed-960w.webp 2x', ratio: 480 / 158 },
  },
  mark: {
    color: { src: '/brand/logo-mark-96w.webp', srcSet: '/brand/logo-mark-96w.webp 1x, /brand/logo-mark-192w.webp 2x', ratio: 96 / 106 },
    light: { src: '/brand/logo-mark-reversed-96w.webp', srcSet: '/brand/logo-mark-reversed-96w.webp 1x, /brand/logo-mark-reversed-192w.webp 2x', ratio: 96 / 106 },
  },
};

export function BrandLogo({ variant = 'horizontal', tone = 'color', className = 'h-10' }: BrandLogoProps) {
  const { src, srcSet, ratio } = SOURCES[variant][tone];
  return (
    <img
      src={src}
      srcSet={srcSet}
      alt="BISNIESGO Living"
      className={`${className} w-auto select-none`}
      style={{ aspectRatio: ratio }}
      decoding="async"
      draggable={false}
    />
  );
}
