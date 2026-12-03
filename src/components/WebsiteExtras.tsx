import React, { useEffect, useState } from 'react';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import { WebsiteConfig, WebsiteCustomSection } from '../types';

export type SiteTheme = 'align' | 'urban' | 'serene' | 'sander' | 'hearthly';

/* =========================================================================
 * Room photo carousel — used by every template's room cards.
 * ========================================================================= */
interface RoomPhotoCarouselProps {
  images?: string[];
  fallback: string;
  alt: string;
  imgClassName?: string;
}

export function RoomPhotoCarousel({ images, fallback, alt, imgClassName = 'w-full h-full object-cover' }: RoomPhotoCarouselProps) {
  const photos = images && images.length > 0 ? images : [fallback];
  const [index, setIndex] = useState(0);
  const current = Math.min(index, photos.length - 1);

  // Cards are often clickable (open booking) — arrows must not trigger that.
  const step = (e: React.MouseEvent, delta: number) => {
    e.stopPropagation();
    e.preventDefault();
    setIndex((current + delta + photos.length) % photos.length);
  };

  return (
    <div className="relative w-full h-full group/photos">
      <img src={photos[current]} alt={alt} className={imgClassName} loading="lazy" />
      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => step(e, -1)}
            aria-label="Foto sebelumnya"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/85 backdrop-blur text-zinc-900 shadow-md flex items-center justify-center sm:opacity-0 sm:group-hover/photos:opacity-100 transition-opacity cursor-pointer"
          >
            <CaretLeft weight="bold" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => step(e, 1)}
            aria-label="Foto berikutnya"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/85 backdrop-blur text-zinc-900 shadow-md flex items-center justify-center sm:opacity-0 sm:group-hover/photos:opacity-100 transition-opacity cursor-pointer"
          >
            <CaretRight weight="bold" className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex gap-1.5 pointer-events-none">
            {photos.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === current ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* =========================================================================
 * Gallery + owner-authored custom sections, styled to match each template.
 * ========================================================================= */
const THEMES: Record<SiteTheme, {
  wrap: string; eyebrow: string; heading: string; body: string; button: string; imageRadius: string; container: string;
}> = {
  align: {
    container: 'max-w-[1400px] mx-auto px-4 sm:px-6',
    wrap: 'bg-[#F7F6F2] text-[#1A2521]',
    eyebrow: 'text-[10px] tracking-[0.2em] font-bold text-[#6D7772] uppercase',
    heading: 'font-editorial text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight',
    body: 'text-sm sm:text-base text-[#6D7772] leading-relaxed',
    button: 'bg-[#153428] text-white rounded-full hover:bg-[#0c2018]',
    imageRadius: 'rounded-3xl',
  },
  urban: {
    container: 'max-w-7xl mx-auto px-4 sm:px-6',
    wrap: 'bg-white text-zinc-900',
    eyebrow: 'text-xs font-mono uppercase tracking-widest text-zinc-400',
    heading: 'text-3xl sm:text-4xl font-black tracking-tighter uppercase',
    body: 'text-sm sm:text-base text-zinc-500 leading-relaxed',
    button: 'bg-black text-white rounded-lg uppercase tracking-widest hover:bg-zinc-800',
    imageRadius: 'rounded-2xl',
  },
  serene: {
    container: 'max-w-[1200px] mx-auto px-4 sm:px-6',
    wrap: 'bg-[#FAF8F5] text-[#315A49]',
    eyebrow: 'text-xs font-bold tracking-widest text-[#4A7055] uppercase',
    heading: 'font-editorial text-3xl sm:text-4xl text-[#234335]',
    body: 'text-sm sm:text-base text-[#8B9A89] leading-relaxed',
    button: 'bg-[#4A7055] text-white rounded-full hover:bg-[#315A49]',
    imageRadius: 'rounded-[2.5rem]',
  },
  sander: {
    container: 'w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12',
    wrap: 'bg-[#F0F2F5] text-black',
    eyebrow: 'text-xs uppercase tracking-widest text-zinc-500',
    heading: 'text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight',
    body: 'text-sm sm:text-base text-zinc-500 leading-relaxed',
    button: 'bg-black text-white rounded-full uppercase tracking-widest hover:bg-zinc-800',
    imageRadius: 'rounded-3xl',
  },
  hearthly: {
    container: 'max-w-[1600px] mx-auto px-6 sm:px-12',
    wrap: 'bg-white text-black',
    eyebrow: 'text-[10px] font-bold tracking-widest uppercase text-black/50',
    heading: 'text-3xl sm:text-5xl font-black tracking-tighter uppercase leading-none',
    body: 'text-sm font-medium leading-relaxed text-black/80',
    button: 'bg-black text-white uppercase tracking-widest hover:bg-white hover:text-black hover:shadow-[0_0_0_2px_black_inset]',
    imageRadius: 'rounded-none',
  },
};

const sectionEnabled = (config: WebsiteConfig | undefined, id: string) =>
  config?.sections?.find(s => s.id === id)?.enabled !== false;

interface WebsiteExtraSectionsProps {
  theme: SiteTheme;
  websiteConfig?: WebsiteConfig;
}

export function WebsiteExtraSections({ theme, websiteConfig }: WebsiteExtraSectionsProps) {
  const t = THEMES[theme];
  const gallery = sectionEnabled(websiteConfig, 'gallery') ? (websiteConfig?.gallery || []) : [];
  const customSections = (websiteConfig?.customSections || []).filter(s => s.enabled && (s.title || s.body || s.image));
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') setLightbox(i => (i === null ? i : (i + 1) % gallery.length));
      if (e.key === 'ArrowLeft') setLightbox(i => (i === null ? i : (i - 1 + gallery.length) % gallery.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, gallery.length]);

  if (gallery.length === 0 && customSections.length === 0) return null;

  return (
    <div className={`${t.wrap} w-full`}>
      {customSections.map(section => (
        <React.Fragment key={section.id}><CustomSectionBlock section={section} theme={theme} /></React.Fragment>
      ))}

      {gallery.length > 0 && (
        <section id="gallery" className={`${t.container} py-16 sm:py-24`}>
          <div className="mb-8 sm:mb-10">
            <p className={`${t.eyebrow} mb-2`}>Galeri</p>
            <h2 className={t.heading}>Lihat suasananya.</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-[140px] sm:auto-rows-[200px] gap-2 sm:gap-4">
            {gallery.map((src, i) => (
              <button
                key={`${src}-${i}`}
                type="button"
                onClick={() => setLightbox(i)}
                className={`relative overflow-hidden group cursor-zoom-in ${t.imageRadius} ${
                  i === 0 ? 'col-span-2 row-span-2' : ''
                }`}
                aria-label={`Buka foto ${i + 1}`}
              >
                <img src={src} alt={`Galeri ${i + 1}`} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </button>
            ))}
          </div>
        </section>
      )}

      {lightbox !== null && gallery[lightbox] && (
        <div className="fixed inset-0 z-[300] bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)} role="dialog" aria-modal="true">
          <button type="button" onClick={() => setLightbox(null)} aria-label="Tutup" className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer">
            <X weight="bold" className="h-5 w-5" />
          </button>
          {gallery.length > 1 && (
            <>
              <button type="button" aria-label="Sebelumnya" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox - 1 + gallery.length) % gallery.length); }} className="absolute left-3 sm:left-6 h-11 w-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer">
                <CaretLeft weight="bold" className="h-5 w-5" />
              </button>
              <button type="button" aria-label="Berikutnya" onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % gallery.length); }} className="absolute right-3 sm:right-6 h-11 w-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer">
                <CaretRight weight="bold" className="h-5 w-5" />
              </button>
            </>
          )}
          <img src={gallery[lightbox]} alt={`Galeri ${lightbox + 1}`} onClick={(e) => e.stopPropagation()} className="max-h-[85vh] max-w-full object-contain rounded-lg shadow-2xl" />
          <span className="absolute bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold text-white/70">{lightbox + 1} / {gallery.length}</span>
        </div>
      )}
    </div>
  );
}

function CustomSectionBlock({ section, theme }: { section: WebsiteCustomSection; theme: SiteTheme }) {
  const t = THEMES[theme];
  const hasImage = Boolean(section.image) && section.layout !== 'text-only';
  const button = section.buttonLabel && section.buttonUrl ? (
    <a
      href={section.buttonUrl}
      target={section.buttonUrl.startsWith('http') ? '_blank' : undefined}
      rel="noreferrer"
      className={`inline-flex items-center px-6 py-3 text-xs font-bold transition-all ${t.button}`}
    >
      {section.buttonLabel}
    </a>
  ) : null;

  const text = (
    <div className={`space-y-4 min-w-0 ${!hasImage ? 'max-w-3xl mx-auto text-center' : ''}`}>
      {section.title && <h2 className={`${t.heading} break-words`}>{section.title}</h2>}
      {section.body && <p className={`${t.body} whitespace-pre-line break-words`}>{section.body}</p>}
      {button && <div className="pt-2">{button}</div>}
    </div>
  );

  if (!hasImage) {
    return <section className={`${t.container} py-14 sm:py-20`}>{text}</section>;
  }

  const image = (
    <div className={`overflow-hidden ${t.imageRadius} ${section.layout === 'image-top' ? 'aspect-[21/9]' : 'aspect-[4/3]'}`}>
      <img src={section.image!} alt={section.title || ''} loading="lazy" className="w-full h-full object-cover" />
    </div>
  );

  if (section.layout === 'image-top') {
    return (
      <section className={`${t.container} py-14 sm:py-20 space-y-8`}>
        {image}
        {text}
      </section>
    );
  }

  return (
    <section className={`${t.container} py-14 sm:py-20`}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-14 items-center">
        {/* On phones the image always comes first; on wider screens the layout picks the side. */}
        <div className={section.layout === 'image-right' ? 'md:order-2' : ''}>{image}</div>
        <div className={section.layout === 'image-right' ? 'md:order-1' : ''}>{text}</div>
      </div>
    </section>
  );
}
