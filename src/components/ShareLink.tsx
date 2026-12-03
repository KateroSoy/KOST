import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, LinkSimple, ShareNetwork, WhatsappLogo, X } from '@phosphor-icons/react';

/** Public address of a property website: a real, indexable URL (not a hash route). */
export const publicSiteUrl = (slugOrId: string): string =>
  `${window.location.origin}/p/${encodeURIComponent(slugOrId)}`;

/** Same address without the protocol, for display. */
export const publicSiteLabel = (slugOrId: string): string =>
  `${window.location.host}/p/${slugOrId}`;

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is unavailable on plain-http origins and some in-app browsers.
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
};

const useCopied = () => {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  return { copied, copy };
};

const whatsappShareUrl = (name: string, url: string) =>
  `https://wa.me/?text=${encodeURIComponent(`${name}\n${url}`)}`;

/** Owner-facing bar: the website's address with copy, WhatsApp-share and open actions. */
export function ShareLinkBar({ slug, name, published }: { slug: string; name: string; published: boolean }) {
  const { copied, copy } = useCopied();
  const url = publicSiteUrl(slug);

  return (
    <div className="bg-white p-3 sm:p-4 rounded-2xl border border-[rgba(23,59,48,0.12)] shadow-sm flex flex-col md:flex-row md:items-center gap-3">
      <div className="min-w-0 flex-1">
        <span className="text-[10px] font-bold text-[#6E746F] uppercase tracking-wider flex items-center gap-1.5">
          <LinkSimple weight="bold" className="h-3 w-3" /> Alamat website Anda
          {!published && <span className="normal-case tracking-normal bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded-full">Belum dipublikasikan</span>}
        </span>
        <a href={url} target="_blank" rel="noreferrer" className="block font-mono text-sm font-bold text-[#173B30] truncate hover:underline">
          {publicSiteLabel(slug)}
        </a>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => copy(url)}
          className="px-3 py-2 rounded-xl bg-[#173B30] hover:bg-[#0f2720] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {copied ? <Check weight="bold" className="h-3.5 w-3.5" /> : <Copy weight="duotone" className="h-3.5 w-3.5" />}
          {copied ? 'Tersalin' : 'Salin link'}
        </button>
        <a
          href={whatsappShareUrl(name, url)}
          target="_blank"
          rel="noreferrer"
          className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <WhatsappLogo weight="fill" className="h-3.5 w-3.5" /> Bagikan
        </a>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="px-3 py-2 rounded-xl border border-[rgba(23,59,48,0.25)] text-[#173B30] hover:bg-[#FBF9F5] text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <ArrowUpRight weight="bold" className="h-3.5 w-3.5" /> Buka
        </a>
      </div>
    </div>
  );
}

/** Visitor-facing floating share button on a property's public page. */
export function PublicShareButton({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const { copied, copy } = useCopied();
  // The address bar already holds the canonical /p/{slug} URL; drop tracking/query noise.
  const currentUrl = () => `${window.location.origin}${window.location.pathname}`;

  const handleClick = async () => {
    // The native sheet is the right tool on phones; on desktop it hides WhatsApp, so show our menu.
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: name, text: name, url: currentUrl() });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === 'AbortError') return;
      }
    }
    setOpen(v => !v);
  };

  const itemClass = 'w-full px-3 py-2.5 rounded-xl text-xs font-bold text-[#171A18] hover:bg-black/5 flex items-center gap-2 cursor-pointer text-left';

  return (
    <div className="fixed left-4 bottom-4 z-40 print:hidden">
      {open && (
        <div className="mb-2 w-56 bg-white rounded-2xl shadow-2xl border border-black/10 p-1.5">
          <div className="flex items-center justify-between px-3 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E746F]">Bagikan halaman ini</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="text-[#6E746F] hover:text-[#171A18] cursor-pointer">
              <X weight="bold" className="h-3.5 w-3.5" />
            </button>
          </div>
          <a href={whatsappShareUrl(name, currentUrl())} target="_blank" rel="noreferrer" className={itemClass}>
            <WhatsappLogo weight="fill" className="h-4 w-4 text-emerald-600" /> WhatsApp
          </a>
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl())}`} target="_blank" rel="noreferrer" className={itemClass}>
            <ShareNetwork weight="duotone" className="h-4 w-4 text-blue-600" /> Facebook
          </a>
          <button type="button" onClick={() => copy(currentUrl())} className={itemClass}>
            {copied ? <Check weight="bold" className="h-4 w-4 text-emerald-600" /> : <Copy weight="duotone" className="h-4 w-4" />}
            {copied ? 'Link tersalin' : 'Salin link'}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={handleClick}
        aria-label="Bagikan halaman ini"
        className="h-11 px-4 rounded-full bg-white text-[#171A18] shadow-lg border border-black/10 text-xs font-bold flex items-center gap-2 hover:bg-[#F5F1E8] cursor-pointer transition-colors"
      >
        <ShareNetwork weight="duotone" className="h-4 w-4" /> Bagikan
      </button>
    </div>
  );
}
