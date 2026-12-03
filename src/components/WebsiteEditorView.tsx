import React, { useState, useEffect } from 'react';
import { Globe, Eye, FloppyDisk, CheckCircle, ArrowUpRight, Palette, Stack, FileText, MagnifyingGlass, CaretDown, CaretUp, DeviceMobile, Monitor, Images, Plus, Trash, PencilSimple, Warning, SpinnerGap, Bed, TextAlignLeft, SquareSplitHorizontal, Rows } from '@phosphor-icons/react';
import { Property, WebsiteConfig, Room, WebsiteCustomSection, CustomSectionLayout } from '../types';
import { generateId } from '../utils';
import { ImageGalleryField, SingleImageField } from './ImageUploadField';
import { ShareLinkBar, publicSiteLabel } from './ShareLink';

interface WebsiteEditorViewProps {
  property: Property;
  rooms: Room[];
  websiteConfig: WebsiteConfig;
  onUpdateConfig: (config: WebsiteConfig) => Promise<boolean>;
  onPreviewLive: (propId: string) => void;
}

type EditorTab = 'design' | 'media' | 'sections' | 'content' | 'domain' | 'seo';

const LAYOUTS: { id: CustomSectionLayout; label: string; icon: React.ElementType }[] = [
  { id: 'image-left', label: 'Gambar kiri', icon: SquareSplitHorizontal },
  { id: 'image-right', label: 'Gambar kanan', icon: SquareSplitHorizontal },
  { id: 'image-top', label: 'Gambar atas', icon: Rows },
  { id: 'text-only', label: 'Teks saja', icon: TextAlignLeft },
];

const MAX_CUSTOM_SECTIONS = 12;

const inputClass = 'w-full bg-white border border-[rgba(23,59,48,0.15)] rounded-xl px-3.5 py-2.5 text-xs text-[#171A18] focus:outline-none focus:ring-2 focus:ring-[#173B30]';

// Older saved configs predate the media fields.
const withMediaDefaults = (config: WebsiteConfig): WebsiteConfig => ({
  ...config,
  heroImage: config.heroImage ?? null,
  gallery: config.gallery ?? [],
  customSections: config.customSections ?? [],
  seoTitle: config.seoTitle ?? '',
  seoDescription: config.seoDescription ?? '',
});

export function WebsiteEditorView({
  property,
  rooms,
  websiteConfig,
  onUpdateConfig,
  onPreviewLive
}: WebsiteEditorViewProps) {

  const [activeTab, setActiveTab] = useState<EditorTab>('design');
  const seoDefaultTitle = `${property.name} — ${property.type}${property.city ? ` di ${property.city}` : ''} | BISNIESGO Living`;
  const seoDefaultDescription = property.description || websiteConfig.subheadline || websiteConfig.aboutText;
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');

  // Local draft state
  const [config, setConfig] = useState<WebsiteConfig>(() => withMediaDefaults(websiteConfig));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState('');
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  // Sync draft state if active property or websiteConfig changes
  useEffect(() => {
    setConfig(withMediaDefaults(websiteConfig));
  }, [websiteConfig]);

  const isDirty = JSON.stringify(config) !== JSON.stringify(withMediaDefaults(websiteConfig));
  const customSections = config.customSections || [];
  const gallery = config.gallery || [];

  const handleSave = async () => {
    if (saveState === 'saving') return;
    const missing = [
      !config.headline.trim() && 'Headline',
      !config.subheadline.trim() && 'Subheadline',
      !config.aboutText.trim() && 'Tentang properti',
    ].filter(Boolean);
    if (missing.length > 0) {
      setSaveState('error');
      setSaveError(`${missing.join(', ')} wajib diisi di tab Konten.`);
      return;
    }
    setSaveState('saving');
    setSaveError('');
    const ok = await onUpdateConfig(config);
    if (ok) {
      setSaveState('saved');
      setTimeout(() => setSaveState(s => (s === 'saved' ? 'idle' : s)), 2500);
    } else {
      setSaveState('error');
      setSaveError('Perubahan gagal disimpan. Periksa koneksi lalu coba lagi.');
    }
  };

  const toggleSection = (id: string) => {
    setConfig({ ...config, sections: config.sections.map(s => (s.id === id ? { ...s, enabled: !s.enabled } : s)) });
  };

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const newSections = [...config.sections];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newSections.length) return;
    [newSections[index], newSections[targetIndex]] = [newSections[targetIndex], newSections[index]];
    setConfig({ ...config, sections: newSections });
  };

  // ─── Custom sections ─────────────────────────────────────────────────────
  const setCustomSections = (next: WebsiteCustomSection[]) => setConfig({ ...config, customSections: next });

  const addCustomSection = () => {
    if (customSections.length >= MAX_CUSTOM_SECTIONS) return;
    const section: WebsiteCustomSection = {
      id: generateId('sec'),
      title: 'Judul seksi baru',
      body: '',
      image: null,
      layout: 'image-left',
      enabled: true,
      buttonLabel: null,
      buttonUrl: null,
    };
    setCustomSections([...customSections, section]);
    setExpandedSectionId(section.id);
  };

  const updateCustomSection = (id: string, changes: Partial<WebsiteCustomSection>) => {
    setCustomSections(customSections.map(s => (s.id === id ? { ...s, ...changes } : s)));
  };

  const moveCustomSection = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= customSections.length) return;
    const next = [...customSections];
    [next[index], next[target]] = [next[target], next[index]];
    setCustomSections(next);
  };

  const removeCustomSection = (id: string) => {
    setCustomSections(customSections.filter(s => s.id !== id));
    if (expandedSectionId === id) setExpandedSectionId(null);
  };

  const heroPreview = config.heroImage || property.coverImage || rooms.find(r => r.images?.[0])?.images?.[0];
  const galleryEnabled = config.sections.find(s => s.id === 'gallery')?.enabled !== false;
  const visibleCustomSections = customSections.filter(s => s.enabled && (s.title || s.body || s.image));

  const tabs: { id: EditorTab; label: string; icon: React.ElementType }[] = [
    { id: 'design', label: 'Desain', icon: Palette },
    { id: 'media', label: 'Media', icon: Images },
    { id: 'sections', label: 'Seksi', icon: Stack },
    { id: 'content', label: 'Konten', icon: FileText },
    { id: 'domain', label: 'Domain', icon: Globe },
    { id: 'seo', label: 'SEO', icon: MagnifyingGlass },
  ];

  const SaveButton = ({ compact = false }: { compact?: boolean }) => (
    <button
      onClick={handleSave}
      disabled={saveState === 'saving'}
      className={`rounded-xl bg-[#173B30] text-[#F5F1E8] hover:bg-[#0f2720] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md disabled:opacity-70 ${
        compact ? 'px-4 py-3' : 'px-5 py-2.5'
      }`}
    >
      {saveState === 'saving'
        ? <SpinnerGap className="h-3.5 w-3.5 animate-spin" />
        : <FloppyDisk weight="duotone" className="h-3.5 w-3.5" />}
      {saveState === 'saving' ? 'Menyimpan...' : 'Simpan Perubahan'}
    </button>
  );

  return (
    <div className="space-y-6">

      {/* Top Action & Breadcrumb Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] shadow-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#6E746F] mb-1 min-w-0">
            <span className="shrink-0">Website Pengelola</span>
            <span>/</span>
            <span className="text-[#173B30] font-bold truncate">{property.name}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#171A18] font-editorial flex items-center gap-2 flex-wrap">
            Editor Website Properti
            {isDirty && (
              <span className="text-[10px] font-bold font-sans bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">
                Belum disimpan
              </span>
            )}
          </h2>
          <p className="text-xs text-[#6E746F]">
            Atur tampilan, foto, dan seksi website publik Anda tanpa koding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            onClick={() => onPreviewLive(property.id)}
            className="px-4 py-2.5 rounded-xl border border-[rgba(23,59,48,0.25)] text-[#173B30] hover:bg-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <ArrowUpRight weight="duotone" className="h-3.5 w-3.5" /> Buka Website Publik
          </button>
          <SaveButton />
        </div>
      </div>

      <ShareLinkBar slug={websiteConfig.subdomain || property.id} name={property.name} published={websiteConfig.isPublished} />

      {saveState === 'saved' && (
        <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle weight="duotone" className="h-4 w-4 text-emerald-700 shrink-0" />
          Pengaturan website berhasil disimpan dan langsung diterapkan ke website publik!
        </div>
      )}
      {saveState === 'error' && saveError && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
          <Warning weight="duotone" className="h-4 w-4 shrink-0" /> {saveError}
        </div>
      )}

      {/* Main 2-Column Workspace: Controls (Left) and Live Interactive Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Left Column: Editor Controls & Tabs */}
        <div className="lg:col-span-5 space-y-4 min-w-0">

          {/* Navigation Tabs — scrolls sideways on narrow phones */}
          <div className="bg-[#FBF9F5] p-1.5 rounded-2xl border border-[rgba(23,59,48,0.10)] flex sm:grid sm:grid-cols-6 gap-1 overflow-x-auto hide-scrollbar shadow-sm">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-w-[64px] flex-1 py-2 px-1 rounded-xl text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#173B30] text-[#F5F1E8] shadow-sm'
                    : 'text-[#6E746F] hover:text-[#171A18] hover:bg-white/60'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab: Desain & Template */}
          {activeTab === 'design' && (
            <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-5 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-[#171A18]">Pilih Template Tampilan</h3>
                <p className="text-xs text-[#6E746F] mt-0.5">
                  Semua template memakai data kamar, foto, dan seksi yang sama secara otomatis.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  { id: 'align', name: 'ALIGN', desc: 'Boutique & Coliving. Warm ivory, deep forest green, tipografi editorial tenang, foto megah.', badge: 'Coliving & Villa' },
                  { id: 'urban', name: 'URBAN', desc: 'Modern City. Bersih, praktis, kontras tegas, prioritas ketersediaan kamar cepat.', badge: 'Kost & Apartemen' },
                  { id: 'serene', name: 'SERENE', desc: 'Retreat & Nature. Batu hangat, sage green, galeri foto suasana yang menenangkan.', badge: 'Bali & Villa Alam' },
                  { id: 'sander', name: 'SANDER HOUSE', desc: 'Ultra Modern & Luxury. Tipografi masif, layout clean & architectural, overlay kaca.', badge: 'Eksklusif & Premium' },
                  { id: 'hearthly', name: 'HEARTHLY', desc: 'Minimalist Brutalist. Bold typography, high contrast, staggered imagery, editorial flow.', badge: 'Modern & Artistic' },
                ].map(t => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setConfig({ ...config, templateId: t.id as WebsiteConfig['templateId'] })}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      config.templateId === t.id
                        ? 'bg-white border-[#173B30] shadow-md ring-2 ring-[#173B30]/20'
                        : 'bg-white/60 border-zinc-200 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-[#171A18]">{t.name}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[rgba(23,59,48,0.08)] text-[#173B30]">
                        {t.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E746F] mt-1.5 leading-relaxed">{t.desc}</p>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[rgba(23,59,48,0.08)] space-y-3">
                <label className="block text-xs font-bold text-[#171A18]">Warna Aksen Primer</label>
                <div className="flex items-center gap-3 flex-wrap">
                  {['#173B30', '#315A49', '#18181B', '#B89A68', '#0F2F38'].map(color => (
                    <button
                      key={color}
                      onClick={() => setConfig({ ...config, accentColor: color })}
                      style={{ backgroundColor: color }}
                      aria-label={`Warna ${color}`}
                      className={`h-8 w-8 rounded-full border-2 transition-all cursor-pointer ${
                        config.accentColor === color ? 'border-black scale-110 shadow-md' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab: Media (hero + gallery) */}
          {activeTab === 'media' && (
            <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-6 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-[#171A18]">Foto Website</h3>
                <p className="text-xs text-[#6E746F] mt-0.5">
                  Foto otomatis dikompres agar website tetap cepat dibuka di HP.
                </p>
              </div>

              <SingleImageField
                label="Gambar Utama (Hero Banner)"
                hint="Tampil besar di bagian paling atas website dan sebagai sampul di katalog. Rekomendasi rasio lebar 16:9."
                value={config.heroImage}
                placeholder={property.coverImage}
                onChange={(url) => setConfig({ ...config, heroImage: url })}
              />

              <div className="pt-4 border-t border-[rgba(23,59,48,0.08)]">
                <ImageGalleryField
                  label="Galeri Foto"
                  hint="Foto suasana: lobi, dapur bersama, taman, akses jalan. Foto pertama tampil paling besar."
                  images={gallery}
                  onChange={(next) => setConfig({ ...config, gallery: next })}
                  max={24}
                  coverLabel="Utama"
                />
                {!galleryEnabled && gallery.length > 0 && (
                  <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                    Seksi Galeri sedang disembunyikan. Aktifkan di tab Seksi agar tampil di website.
                  </p>
                )}
              </div>

              <p className="text-[11px] text-[#6E746F] bg-white rounded-xl border border-[rgba(23,59,48,0.08)] p-3 flex gap-2">
                <Bed weight="duotone" className="h-4 w-4 text-[#173B30] shrink-0" />
                Foto tiap kamar diatur dari menu Kamar → Edit Kamar.
              </p>
            </div>
          )}

          {/* Tab: Seksi & Urutan + Seksi Kustom */}
          {activeTab === 'sections' && (
            <div className="space-y-4">
              <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#171A18]">Seksi Kustom</h3>
                    <p className="text-xs text-[#6E746F] mt-0.5">
                      Tambahkan blok sendiri — promo, aturan kost, akses lokasi, cerita properti — lengkap dengan gambar dan tombol.
                    </p>
                  </div>
                  <span className="text-[10px] text-[#6E746F] shrink-0">{customSections.length}/{MAX_CUSTOM_SECTIONS}</span>
                </div>

                {customSections.length === 0 && (
                  <div className="text-center py-6 px-4 rounded-xl border border-dashed border-[rgba(23,59,48,0.25)] bg-white text-xs text-[#6E746F]">
                    Belum ada seksi kustom.
                  </div>
                )}

                <div className="space-y-2.5">
                  {customSections.map((section, idx) => {
                    const expanded = expandedSectionId === section.id;
                    return (
                      <div key={section.id} className={`rounded-xl bg-white border transition-all ${expanded ? 'border-[#173B30] shadow-md' : 'border-[rgba(23,59,48,0.10)]'}`}>
                        <div className="flex items-center gap-2 p-2.5">
                          <div className="h-10 w-10 rounded-lg bg-[#F5F1E8] overflow-hidden shrink-0 flex items-center justify-center text-[#A8B7A1]">
                            {section.image && section.layout !== 'text-only'
                              ? <img src={section.image} alt="" className="w-full h-full object-cover" />
                              : <TextAlignLeft weight="duotone" className="h-5 w-5" />}
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedSectionId(expanded ? null : section.id)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <span className={`block text-xs font-bold truncate ${section.enabled ? 'text-[#171A18]' : 'text-zinc-400 line-through'}`}>
                              {section.title || 'Tanpa judul'}
                            </span>
                            <span className="block text-[10px] text-[#6E746F] truncate">
                              {LAYOUTS.find(l => l.id === section.layout)?.label}{section.enabled ? '' : ' • disembunyikan'}
                            </span>
                          </button>
                          <div className="flex items-center shrink-0">
                            <button type="button" onClick={() => moveCustomSection(idx, -1)} disabled={idx === 0} aria-label="Naikkan" className="p-1.5 text-zinc-400 hover:text-[#171A18] disabled:opacity-30 cursor-pointer">
                              <CaretUp weight="bold" className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => moveCustomSection(idx, 1)} disabled={idx === customSections.length - 1} aria-label="Turunkan" className="p-1.5 text-zinc-400 hover:text-[#171A18] disabled:opacity-30 cursor-pointer">
                              <CaretDown weight="bold" className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setExpandedSectionId(expanded ? null : section.id)} aria-label="Edit seksi" className={`p-1.5 rounded-lg cursor-pointer ${expanded ? 'text-[#173B30] bg-[#F5F1E8]' : 'text-zinc-500 hover:text-[#173B30]'}`}>
                              <PencilSimple weight="duotone" className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {expanded && (
                          <div className="border-t border-[rgba(23,59,48,0.08)] p-3 sm:p-4 space-y-4 text-xs">
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <span className="font-bold text-[#171A18]">Tampilkan di website</span>
                              <input
                                type="checkbox"
                                checked={section.enabled}
                                onChange={() => updateCustomSection(section.id, { enabled: !section.enabled })}
                                className="h-4 w-4 accent-[#173B30] cursor-pointer"
                              />
                            </label>

                            <div>
                              <label className="block font-bold text-[#171A18] mb-1">Judul</label>
                              <input
                                type="text"
                                maxLength={191}
                                value={section.title}
                                onChange={(e) => updateCustomSection(section.id, { title: e.target.value })}
                                placeholder="Contoh: Aturan & Fasilitas Bersama"
                                className={inputClass}
                              />
                            </div>

                            <div>
                              <label className="block font-bold text-[#171A18] mb-1">Isi Teks</label>
                              <textarea
                                rows={5}
                                maxLength={5000}
                                value={section.body}
                                onChange={(e) => updateCustomSection(section.id, { body: e.target.value })}
                                placeholder="Tulis deskripsi. Baris baru akan dipertahankan."
                                className={`${inputClass} resize-y`}
                              />
                            </div>

                            <div>
                              <span className="block font-bold text-[#171A18] mb-1.5">Tata Letak</span>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {LAYOUTS.map(layout => (
                                  <button
                                    key={layout.id}
                                    type="button"
                                    onClick={() => updateCustomSection(section.id, { layout: layout.id })}
                                    className={`py-2 px-2 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                      section.layout === layout.id
                                        ? 'bg-[#173B30] text-[#F5F1E8] border-[#173B30]'
                                        : 'bg-white text-[#6E746F] border-[rgba(23,59,48,0.15)] hover:text-[#171A18]'
                                    }`}
                                  >
                                    <layout.icon weight="duotone" className={`h-4 w-4 ${layout.id === 'image-right' ? '-scale-x-100' : ''}`} />
                                    {layout.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {section.layout !== 'text-only' && (
                              <SingleImageField
                                label="Gambar Seksi"
                                aspect={section.layout === 'image-top' ? 'aspect-[21/9]' : 'aspect-[4/3]'}
                                value={section.image}
                                onChange={(url) => updateCustomSection(section.id, { image: url })}
                              />
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block font-bold text-[#171A18] mb-1">Teks Tombol <span className="font-normal text-[#6E746F]">(opsional)</span></label>
                                <input
                                  type="text"
                                  maxLength={60}
                                  value={section.buttonLabel || ''}
                                  onChange={(e) => updateCustomSection(section.id, { buttonLabel: e.target.value || null })}
                                  placeholder="Contoh: Lihat di Maps"
                                  className={inputClass}
                                />
                              </div>
                              <div>
                                <label className="block font-bold text-[#171A18] mb-1">Link Tombol</label>
                                <input
                                  type="url"
                                  value={section.buttonUrl || ''}
                                  onChange={(e) => updateCustomSection(section.id, { buttonUrl: e.target.value || null })}
                                  placeholder="https://..."
                                  className={inputClass}
                                />
                              </div>
                            </div>
                            {section.buttonUrl && !/^(https?:\/\/|mailto:|tel:|#)/i.test(section.buttonUrl) && (
                              <p className="text-[11px] text-rose-700">Link harus diawali https://, mailto:, atau tel:</p>
                            )}

                            <div className="flex justify-between items-center pt-1">
                              <button
                                type="button"
                                onClick={() => removeCustomSection(section.id)}
                                className="px-3 py-2 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash weight="bold" className="h-3.5 w-3.5" /> Hapus Seksi
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedSectionId(null)}
                                className="px-3 py-2 rounded-lg border border-[rgba(23,59,48,0.20)] text-[11px] font-bold text-[#173B30] cursor-pointer"
                              >
                                Selesai
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={addCustomSection}
                  disabled={customSections.length >= MAX_CUSTOM_SECTIONS}
                  className="w-full py-3 rounded-xl border-2 border-dashed border-[rgba(23,59,48,0.25)] text-[#173B30] text-xs font-bold hover:bg-white hover:border-[#173B30] transition-all flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <Plus weight="bold" className="h-4 w-4" /> Tambah Seksi Kustom
                </button>
              </div>

              <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-4 shadow-sm">
                <div>
                  <h3 className="text-sm font-bold text-[#171A18]">Seksi Bawaan</h3>
                  <p className="text-xs text-[#6E746F] mt-0.5">
                    Aktifkan atau sembunyikan seksi standar template.
                  </p>
                </div>

                <div className="space-y-2">
                  {config.sections.map((sec, idx) => (
                    <div key={sec.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white border border-[rgba(23,59,48,0.08)] text-xs">
                      <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.enabled}
                          onChange={() => toggleSection(sec.id)}
                          className="h-4 w-4 accent-[#173B30] cursor-pointer shrink-0"
                        />
                        <span className={`font-semibold truncate ${sec.enabled ? 'text-[#171A18]' : 'text-zinc-400 line-through'}`}>
                          {sec.name}
                        </span>
                      </label>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => moveSection(idx, 'up')} disabled={idx === 0} aria-label="Naikkan" className="p-1 text-zinc-400 hover:text-[#171A18] disabled:opacity-30 cursor-pointer">
                          <CaretUp weight="duotone" className="h-4 w-4" />
                        </button>
                        <button onClick={() => moveSection(idx, 'down')} disabled={idx === config.sections.length - 1} aria-label="Turunkan" className="p-1 text-zinc-400 hover:text-[#171A18] disabled:opacity-30 cursor-pointer">
                          <CaretDown weight="duotone" className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab: Konten & Teks */}
          {activeTab === 'content' && (
            <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-4 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-[#171A18]">Edit Judul & Salinan Teks</h3>
                <p className="text-xs text-[#6E746F] mt-0.5">
                  Sesuaikan pesan sambutan utama pada banner properti.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Headline Utama *</label>
                <input
                  type="text"
                  value={config.headline}
                  onChange={(e) => setConfig({ ...config, headline: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Deskripsi Pendukung (Subheadline) *</label>
                <textarea
                  rows={3}
                  value={config.subheadline}
                  onChange={(e) => setConfig({ ...config, subheadline: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Tentang Properti *</label>
                <textarea
                  rows={4}
                  value={config.aboutText}
                  onChange={(e) => setConfig({ ...config, aboutText: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Nomor WhatsApp Concierge / Pengelola</label>
                <input
                  type="tel"
                  value={config.whatsappDirect}
                  onChange={(e) => setConfig({ ...config, whatsappDirect: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {/* Tab: Domain */}
          {activeTab === 'domain' && (
            <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-5 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-[#171A18]">Alamat Domain Website</h3>
                <p className="text-xs text-[#6E746F] mt-0.5">
                  Setiap properti punya alamat website sendiri yang bisa langsung dibagikan dan muncul di Google.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-[rgba(23,59,48,0.10)] space-y-2">
                <span className="text-[10px] font-bold text-[#A8B7A1] uppercase tracking-wider block">
                  Alamat Website
                </span>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[#6E746F] shrink-0">{window.location.host}/p/</span>
                  <input
                    type="text"
                    value={config.subdomain}
                    onChange={(e) => setConfig({ ...config, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                    className="flex-1 min-w-0 bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs font-bold text-[#173B30]"
                  />
                </div>
                <span className="text-[11px] text-emerald-700 flex items-center gap-1">
                  <CheckCircle weight="duotone" className="h-3 w-3" /> Alamat aktif dengan HTTPS. Gunakan nama pendek yang mudah diingat, lalu simpan.
                </span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-[rgba(23,59,48,0.10)] space-y-2">
                <span className="text-[10px] font-bold text-[#A8B7A1] uppercase tracking-wider block">
                  Custom Domain Sendiri (Opsional)
                </span>
                <input
                  type="text"
                  placeholder="Contoh: kostanda.com"
                  value={config.customDomain || ''}
                  onChange={(e) => setConfig({ ...config, customDomain: e.target.value || undefined })}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs text-[#171A18]"
                />
                <p className="text-[10px] text-[#6E746F] leading-relaxed">
                  Arahkan CNAME DNS domain Anda ke <code>host.bisniesgo.id</code> untuk menghubungkan domain pribadi.
                </p>
              </div>
            </div>
          )}

          {/* Tab: SEO */}
          {activeTab === 'seo' && (
            <div className="bg-[#FBF9F5] p-4 sm:p-5 rounded-2xl border border-[rgba(23,59,48,0.10)] space-y-4 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-[#171A18]">Optimasi Mesin Pencari (SEO)</h3>
                <p className="text-xs text-[#6E746F] mt-0.5">
                  Bantu calon penghuni menemukan kost atau villa Anda melalui pencarian Google.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Judul di Google</label>
                <input
                  type="text"
                  maxLength={120}
                  value={config.seoTitle || ''}
                  placeholder={seoDefaultTitle}
                  onChange={(e) => setConfig({ ...config, seoTitle: e.target.value })}
                  className={inputClass}
                />
                <p className="text-[10px] text-[#6E746F] mt-1">
                  {(config.seoTitle || '').length}/60 karakter disarankan. Sebut jenis hunian dan kota, misalnya "Kost Putri AC di Balikpapan".
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#171A18] mb-1">Deskripsi di Google</label>
                <textarea
                  rows={3}
                  maxLength={320}
                  value={config.seoDescription || ''}
                  placeholder={seoDefaultDescription}
                  onChange={(e) => setConfig({ ...config, seoDescription: e.target.value })}
                  className={inputClass}
                />
                <p className="text-[10px] text-[#6E746F] mt-1">
                  {(config.seoDescription || '').length}/160 karakter disarankan. Kosongkan untuk memakai deskripsi otomatis.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-[rgba(23,59,48,0.10)]">
                <span className="text-[10px] font-bold text-[#A8B7A1] uppercase tracking-wider block mb-2">Pratinjau hasil pencarian</span>
                <span className="block text-[11px] text-[#4d5156] truncate">{publicSiteLabel(config.subdomain)}</span>
                <span className="block text-base text-[#1a0dab] leading-snug truncate">{config.seoTitle?.trim() || seoDefaultTitle}</span>
                <span className="block text-xs text-[#4d5156] leading-relaxed line-clamp-2">{config.seoDescription?.trim() || seoDefaultDescription}</span>
              </div>

              <ul className="text-[11px] text-[#6E746F] leading-relaxed list-disc pl-4 space-y-1">
                <li>Isi kota, alamat, fasilitas, dan harga kamar: semuanya dipakai Google dan asisten AI untuk menjawab pencarian.</li>
                <li>Website Anda otomatis masuk sitemap dan dikirim ke mesin pencari setiap kali disimpan.</li>
              </ul>
            </div>
          )}

        </div>

        {/* Right Column: Live Interactive Preview Frame */}
        <div className="lg:col-span-7 space-y-3 min-w-0 lg:sticky lg:top-4">

          <div className="flex items-center justify-between gap-2 px-1 sm:px-2">
            <div className="flex items-center gap-2 text-xs text-[#6E746F] min-w-0">
              <Eye weight="duotone" className="h-4 w-4 text-[#173B30] shrink-0" />
              <span className="font-bold text-[#171A18] shrink-0">Live Preview</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline font-mono text-[11px] truncate">{publicSiteLabel(config.subdomain)}</span>
            </div>

            <div className="hidden sm:flex items-center bg-white p-1 rounded-xl border border-[rgba(23,59,48,0.10)] shrink-0">
              <button
                onClick={() => setDeviceMode('desktop')}
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${deviceMode === 'desktop' ? 'bg-[#173B30] text-white shadow-sm' : 'text-[#6E746F]'}`}
                title="Tampilan Desktop"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setDeviceMode('mobile')}
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${deviceMode === 'mobile' ? 'bg-[#173B30] text-white shadow-sm' : 'text-[#6E746F]'}`}
                title="Tampilan HP (Mobile)"
              >
                <DeviceMobile weight="duotone" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Scaled Preview Frame */}
          <div className={`transition-all duration-300 mx-auto rounded-3xl overflow-hidden border border-[rgba(23,59,48,0.18)] shadow-2xl bg-white ${
            deviceMode === 'mobile' ? 'sm:max-w-sm' : 'w-full'
          }`}>

            <div className="bg-[#173B30] text-[#F5F1E8] px-4 py-2 text-[10px] font-mono flex items-center justify-between gap-2">
              <span className="truncate">https://{publicSiteLabel(config.subdomain)}</span>
              <span className="text-emerald-300 uppercase font-bold shrink-0">{config.templateId}</span>
            </div>

            <div className="p-4 sm:p-6 space-y-5 bg-[#F5F1E8] max-h-[640px] overflow-y-auto">

              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(23,59,48,0.10)]">
                <span className="font-bold text-sm truncate" style={{ color: config.accentColor }}>{property.name}</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded-full shrink-0">
                  {rooms.filter(r => r.status === 'Kosong').length} Kamar Tersedia
                </span>
              </div>

              <div className="space-y-2">
                <span className="text-[10px] font-bold text-[#A8B7A1] uppercase tracking-wider block">
                  {property.type}{property.city ? ` di ${property.city}` : ''}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#171A18] font-editorial leading-tight break-words">
                  {config.headline || 'Headline belum diisi'}
                </h3>
                <p className="text-xs text-[#6E746F] leading-relaxed break-words">{config.subheadline}</p>
              </div>

              <div className="rounded-2xl overflow-hidden aspect-[16/9] shadow-sm bg-white">
                {heroPreview ? (
                  <img src={heroPreview} alt={property.name} className="w-full h-full object-cover" />
                ) : (
                  <button type="button" onClick={() => setActiveTab('media')} className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#A8B7A1] hover:text-[#173B30] cursor-pointer">
                    <Images weight="duotone" className="h-8 w-8" />
                    <span className="text-[11px] font-bold">Unggah gambar utama</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-[#171A18] block">Pilihan Kamar</span>
                {rooms.length === 0 ? (
                  <p className="text-[11px] text-[#6E746F] bg-white rounded-xl border border-dashed border-[rgba(23,59,48,0.2)] p-3 text-center">
                    Belum ada kamar. Tambahkan dari menu Kamar agar tampil di sini.
                  </p>
                ) : (
                  <div className={`grid gap-2.5 text-xs ${deviceMode === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {rooms.slice(0, 4).map(r => (
                      <div key={r.id} className="bg-white rounded-xl border border-[rgba(23,59,48,0.10)] overflow-hidden">
                        <div className="aspect-[16/9] bg-zinc-100">
                          {r.images?.[0] && <img src={r.images[0]} alt={r.number} className="w-full h-full object-cover" />}
                        </div>
                        <div className="p-3">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${r.status === 'Kosong' ? 'text-emerald-800 bg-emerald-50' : 'text-zinc-600 bg-zinc-100'}`}>
                            {r.status === 'Kosong' ? 'Tersedia' : 'Terisi'}
                          </span>
                          <h5 className="font-bold mt-1 text-[#171A18] truncate">{r.number} — {r.type}</h5>
                          <p className="text-[11px] font-extrabold mt-0.5" style={{ color: config.accentColor }}>
                            Rp {(r.pricePerMonth || r.price).toLocaleString('id-ID')} / bln
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {visibleCustomSections.map(section => {
                const showImage = section.image && section.layout !== 'text-only';
                const sideBySide = showImage && deviceMode === 'desktop' && section.layout !== 'image-top';
                return (
                  <div key={section.id} className={`bg-white rounded-xl border border-[rgba(23,59,48,0.10)] p-3 gap-3 ${sideBySide ? 'sm:grid sm:grid-cols-2 sm:items-center' : 'space-y-3'}`}>
                    {showImage && (
                      <div className={`rounded-lg overflow-hidden aspect-[4/3] ${sideBySide && section.layout === 'image-right' ? 'sm:order-2' : ''} ${sideBySide ? 'mb-3 sm:mb-0' : ''}`}>
                        <img src={section.image!} alt="" className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className={`min-w-0 ${!showImage ? 'text-center' : ''}`}>
                      {section.title && <h4 className="text-sm font-bold text-[#171A18] font-editorial break-words">{section.title}</h4>}
                      {section.body && <p className="text-[11px] text-[#6E746F] mt-1 whitespace-pre-line line-clamp-4 break-words">{section.body}</p>}
                      {section.buttonLabel && section.buttonUrl && (
                        <span className="inline-block mt-2 px-3 py-1.5 rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: config.accentColor }}>
                          {section.buttonLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {galleryEnabled && gallery.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-[#171A18] block">Galeri</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {gallery.slice(0, 6).map((src, i) => (
                      <div key={`${src}-${i}`} className={`rounded-lg overflow-hidden bg-zinc-100 ${i === 0 ? 'col-span-2 row-span-2' : ''} aspect-square`}>
                        <img src={src} alt="" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                  {gallery.length > 6 && <p className="text-[10px] text-[#6E746F]">+{gallery.length - 6} foto lainnya</p>}
                </div>
              )}

            </div>
          </div>

        </div>

      </div>

      {/* Mobile: keep Save reachable after scrolling through long editors */}
      {isDirty && (
        <div className="lg:hidden fixed bottom-24 right-4 z-40 animate-in fade-in duration-200">
          <SaveButton compact />
        </div>
      )}

    </div>
  );
}
