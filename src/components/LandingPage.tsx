import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Award,
  BookOpen,
  Building2,
  ClipboardCheck,
  FileCheck2,
  Mail,
  MapPin,
  Maximize2,
  Menu,
  Newspaper,
  Trophy,
  X,
} from 'lucide-react';
import {
  ActivitySlide,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteNewsItem,
  SitePublicationItem,
} from '../types/site';
import { safeExternalUrl } from '../utils/safeUrl';
import { ResolvedImage } from './ResolvedImage';
import { ActivitySlider } from './ActivitySlider';
import { OrgchartDiagram } from './OrgchartDiagram';
import { LockedPdfPanel } from './LockedPdfPanel';

interface LandingPageProps {
  config: SiteConfig;
  apps: SiteAppItem[];
  activities: ActivitySlide[];
  news: SiteNewsItem[];
  achievements: SiteAchievementItem[];
  publications: SitePublicationItem[];
  isLoadingConfig: boolean;
}

interface AppCardProps {
  indexLabel: string;
  app: SiteAppItem;
}

const AppCard: React.FC<AppCardProps> = ({ indexLabel, app }) => {
  const validUrl = safeExternalUrl(app.url);
  const isAvailable = app.active && Boolean(validUrl);
  const isAudit = app.id.includes('audit') || app.title.toLowerCase().includes('audit');
  const Icon = isAudit ? ClipboardCheck : FileCheck2;

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-xl p-6 sm:p-7 transition-all duration-200 hover:border-[#0B1426]/30 hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
            isAudit ? 'bg-[#C8102E]/10 text-[#C8102E]' : 'bg-[#0B1426]/8 text-[#0B1426]'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 pt-0.5">
          {app.category && <span className="font-medium text-slate-600">{app.category}</span>}
          {app.category && <span aria-hidden="true">·</span>}
          <span className="font-mono tabular-nums text-[#C8102E] font-medium">{indexLabel}</span>
        </div>
      </div>

      <h3 className="mt-4 font-display text-lg sm:text-xl font-bold text-[#0B1426] tracking-tight">
        {app.title}
      </h3>

      <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
        {app.description || 'Akses aplikasi kerja resmi PT. SKS Listrik Kalimantan.'}
      </p>

      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        {isAvailable && validUrl ? (
          <a
            href={validUrl}
            target={app.openInNewTab ? '_blank' : '_self'}
            rel={app.openInNewTab ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] text-white text-sm font-medium hover:bg-[#172540] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{app.buttonLabel || 'Buka Aplikasi'}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 text-slate-500 text-sm font-medium cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <span>Tautan belum diatur</span>
          </button>
        )}

        {isAvailable && validUrl ? (
          <span className="text-xs text-slate-400 font-mono truncate max-w-[190px]">
            {validUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
          </span>
        ) : (
          <span className="text-xs text-slate-400">Belum dihubungkan</span>
        )}
      </div>
    </article>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  config,
  apps,
  activities,
  news,
  achievements,
  publications,
  isLoadingConfig,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orgchartZoomOpen, setOrgchartZoomOpen] = useState(false);
  const [selectedNews, setSelectedNews] = useState<SiteNewsItem | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<SiteAchievementItem | null>(null);

  useEffect(() => {
    if (!orgchartZoomOpen && !selectedNews && !selectedAchievement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrgchartZoomOpen(false);
        setSelectedNews(null);
        setSelectedAchievement(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orgchartZoomOpen, selectedNews, selectedAchievement]);

  const navItems = [
    { label: 'Beranda', href: '#beranda' },
    { label: 'Visi & Misi', href: '#visi-misi' },
    { label: 'Orgchart', href: '#orgchart' },
    { label: 'Pencapaian', href: '#pencapaian' },
    { label: 'Berita', href: '#berita' },
    { label: 'Kegiatan', href: '#kegiatan' },
    { label: 'Aplikasi', href: '#aplikasi' },
    { label: 'Research & Publication', href: '#research' },
    { label: 'Profil & Kontak', href: '#kontak' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#0B1426]">
      {/* Top Corporate Stripe & Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="h-1 w-full esdm-ribbon" aria-hidden="true" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-4">
          {/* Zone 1: Company & ESDM logos + brand wordmark pinned top-left */}
          <a
            href="#beranda"
            className="flex items-center gap-2 sm:gap-2.5 shrink-0"
            aria-label={`${config.brandTitle} — ${config.companyName}`}
          >
            <img
              src="./assets/sks-esdm-logos.png"
              alt={`${config.companyName} dan Kementerian ESDM`}
              className="h-5 sm:h-6 lg:h-6 xl:h-7 w-auto object-contain select-none shrink-0"
              draggable={false}
            />
            <span className="h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />
            <span className="font-display text-sm sm:text-base lg:text-[15px] xl:text-lg font-bold tracking-tight text-[#0B1426] whitespace-nowrap shrink-0">
              {config.brandTitle}
            </span>
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-[12px] xl:text-[13px] font-medium text-slate-600 ml-auto"
            aria-label="Navigasi utama"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="py-1 border-b-2 border-transparent hover:border-[#C8102E] hover:text-[#0B1426] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Mobile & tablet menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            className="lg:hidden border-t border-slate-200 bg-white px-5 py-3 flex flex-col gap-1"
            aria-label="Navigasi seluler"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B1426] border-b border-slate-100 last:border-b-0"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      {/* Optional Corporate Announcement / Agenda Strip */}
      {config.announcementEnabled && config.announcementText.trim().length > 0 && (() => {
        const annHref = safeExternalUrl(config.announcementUrl);
        return (
          <div className="bg-[#0B1426] text-white border-b border-[#172540]">
            <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm text-center text-slate-100 tracking-[0.01em]">
              {config.announcementLabel.trim() && (
                <span className="font-mono text-[11px] font-semibold text-[#EAB308] uppercase tracking-wider shrink-0">
                  {config.announcementLabel.trim()}
                </span>
              )}
              <span>{config.announcementText.trim()}</span>
              {annHref && (
                <a
                  href={annHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#EAB308] hover:text-amber-300 underline underline-offset-4 decoration-[#EAB308]/50 hover:decoration-amber-300 whitespace-nowrap shrink-0"
                >
                  <span>{config.announcementLinkLabel.trim() || 'Lihat Detail'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        );
      })()}

      <main className="flex-1">
        {/* Hero Section */}
        <section id="beranda" className="bg-white border-b border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Content Column */}
              <div className="lg:col-span-6 flex flex-col justify-center">
                {config.heroKicker && (
                  <p className="text-xs sm:text-sm font-medium text-[#C8102E] tracking-[0.01em]">
                    {config.heroKicker}
                    {config.facilityLabel ? ` · ${config.facilityLabel}` : ''}
                  </p>
                )}

                <h1
                  className="mt-3 font-display font-bold text-[#0B1426] leading-[1.12] tracking-tight text-balance"
                  style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)' }}
                >
                  {config.heroTitle}
                </h1>

                <p className="mt-5 text-[15px] sm:text-base text-slate-600 leading-[1.7] max-w-[54ch]">
                  {config.heroSubtitle}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-5">
                  <a
                    href="#aplikasi"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{config.heroCtaLabel}</span>
                    <ArrowDown className="w-4 h-4 shrink-0" />
                  </a>

                  <a
                    href="#kegiatan"
                    className="text-sm font-medium text-slate-700 hover:text-[#0B1426] underline underline-offset-4 decoration-slate-300 hover:decoration-[#C8102E] transition-colors whitespace-nowrap shrink-0"
                  >
                    Lihat kegiatan
                  </a>
                </div>
              </div>

              {/* Right Hero Media Column */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[280px] sm:min-h-[340px] lg:min-h-[420px] lg:h-full aspect-[16/9] lg:aspect-auto rounded-xl overflow-hidden bg-slate-200 border border-slate-200">
                  <ResolvedImage
                    imageRef={config.heroImageUrl}
                    alt={config.heroCaption || config.companyName}
                    isLoading={isLoadingConfig}
                    version={config.updatedAt?.getTime()}
                    className="w-full h-full object-cover"
                    fallbackNode={<div className="w-full h-full bg-slate-200" aria-hidden="true" />}
                  />

                  {!isLoadingConfig && config.heroImageUrl.trim().length > 0 && (
                    <>
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-[#0B1426]/80 via-[#0B1426]/15 to-transparent pointer-events-none"
                        aria-hidden="true"
                      />
                      {config.heroCaption && (
                        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                          <div>
                            <p className="text-xs font-medium text-[#EAB308] tracking-[0.01em]">
                              {config.companyName}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-white tracking-[0.01em]">
                              {config.heroCaption}
                            </p>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Visi, Misi & Sasaran MK3/K2LE (Static Locked PDF) */}
        <section id="visi-misi" className="bg-[#F5F7FA] border-b border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-[0.02em]">
                  {config.visionKicker.trim() && (
                    <span className="text-[#C8102E]">{config.visionKicker.trim()}</span>
                  )}
                  {config.visionKicker.trim() && (
                    <span className="text-slate-300" aria-hidden="true">·</span>
                  )}
                  <span className="font-mono text-[#0B1426] font-medium">QOSHE 2026</span>
                </div>
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
                  {config.visionTitle.trim() || 'Visi, Misi & Sasaran MK3/K2LE'}
                </h2>
              </div>
              {config.visionSubtitle.trim() && (
                <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                  {config.visionSubtitle}
                </p>
              )}
            </div>

            <div className="mt-8">
              <LockedPdfPanel
                pdfUrl="./assets/aistudio/QOSHE_2026_11a07f50.pdf"
                title="Kebijakan & Sasaran QOSHE (MK3/K2LE) 2026"
                documentMeta="Tumbang Kajuei, 01 Januari 2026"
                defaultPage={2}
                tabs={[
                  {
                    pageNumber: 2,
                    label: 'Visi, Misi & Komitmen',
                    caption: 'Kebijakan Mutu, K3, K2, Lingkungan & Energi (MK3/K2LE) — ID & EN',
                  },
                  {
                    pageNumber: 1,
                    label: 'Sasaran MK3/K2LE 2026',
                    caption: 'Sasaran Tahunan Sistem Manajemen Terintegrasi PT. SKS Listrik Kalimantan',
                  },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 1. Orgchart Section */}
        <section id="orgchart" className="bg-white border-b border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-[0.02em]">
                  {config.orgchartKicker.trim() && (
                    <span className="text-[#C8102E]">{config.orgchartKicker.trim()}</span>
                  )}
                  {config.orgchartKicker.trim() && config.orgchartPeriod.trim() && (
                    <span className="text-slate-300" aria-hidden="true">·</span>
                  )}
                  {config.orgchartPeriod.trim() && (
                    <span className="font-mono text-[#0B1426] font-medium">
                      {config.orgchartPeriod.trim()}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
                  {config.orgchartTitle || 'Struktur Organisasi SMK2'}
                </h2>
              </div>
              {config.orgchartDescription.trim() && (
                <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                  {config.orgchartDescription}
                </p>
              )}
            </div>

            <div className="mt-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-8">
              {isLoadingConfig ? (
                <div className="min-h-[320px] w-full bg-white" aria-hidden="true" />
              ) : config.orgchartImageUrl.trim() ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setOrgchartZoomOpen(true)}
                    className="group relative block w-full overflow-hidden rounded-lg border border-slate-200 bg-white cursor-zoom-in"
                    aria-label="Perbesar bagan struktur organisasi"
                  >
                    <ResolvedImage
                      imageRef={config.orgchartImageUrl}
                      alt={`${config.orgchartTitle} ${config.orgchartPeriod}`}
                      isLoading={isLoadingConfig}
                      version={config.updatedAt?.getTime()}
                      className="w-full h-auto max-h-[640px] object-contain mx-auto bg-white"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1426]/85 text-white text-xs font-medium opacity-90 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Perbesar</span>
                    </span>
                  </button>
                  {config.orgchartNote.trim() && (
                    <p className="mt-4 text-center font-mono text-xs text-slate-500">
                      {config.orgchartNote}
                    </p>
                  )}
                </div>
              ) : (
                <OrgchartDiagram
                  companyName={config.companyName}
                  note={config.orgchartNote}
                  members={config.orgchartMembers}
                />
              )}
            </div>
          </div>
        </section>

        {/* 2. Pencapaian Section */}
        <section id="pencapaian" className="bg-[#0B1426] text-white border-b border-[#172540] scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-white/10">
              <div className="max-w-xl">
                {config.achievementsSectionKicker.trim() && (
                  <p className="text-xs font-semibold text-[#EAB308] tracking-[0.02em]">
                    {config.achievementsSectionKicker.trim()}
                  </p>
                )}
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                  {config.achievementsSectionTitle.trim() || 'Pencapaian & Penghargaan'}
                </h2>
              </div>
              {config.achievementsSectionSubtitle.trim() && (
                <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
                  {config.achievementsSectionSubtitle}
                </p>
              )}
            </div>

            {isLoadingConfig ? (
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="bg-[#111D35] border border-white/10 rounded-xl overflow-hidden"
                    aria-hidden="true"
                  >
                    <div className="aspect-[4/3] w-full bg-[#060C18]" />
                    <div className="p-5 h-[132px]" />
                  </div>
                ))}
              </div>
            ) : achievements.length === 0 ? (
              <div className="mt-8 py-12 px-6 text-center bg-[#111D35] border border-white/10 rounded-xl">
                <Trophy className="w-8 h-8 text-[#EAB308]/80 mx-auto" />
                <p className="mt-3 text-sm font-medium text-white">
                  Belum ada data pencapaian ditambahkan.
                </p>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {achievements.map((item) => {
                  const isSubroto = item.title.toLowerCase().includes('subroto');
                  const Icon = isSubroto ? Trophy : Award;
                  const hasPhoto = Boolean(item.imageUrl.trim());
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col bg-[#111D35] border border-white/10 rounded-xl overflow-hidden hover:border-[#EAB308]/40 transition-colors"
                    >
                      {hasPhoto ? (
                        <button
                          type="button"
                          onClick={() => setSelectedAchievement(item)}
                          className="group relative aspect-[4/3] w-full overflow-hidden bg-[#060C18] cursor-zoom-in"
                          aria-label={`Perbesar foto ${item.title}`}
                        >
                          <ResolvedImage
                            imageRef={item.imageUrl}
                            alt={item.title}
                            isLoading={isLoadingConfig}
                            version={item.updatedAt?.getTime()}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B1426]/85 text-white text-[11px] font-medium opacity-90 group-hover:opacity-100">
                            <Maximize2 className="w-3 h-3" />
                            <span>Lihat</span>
                          </span>
                        </button>
                      ) : (
                        <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#0E1A33] via-[#132242] to-[#081020] flex flex-col items-center justify-center gap-3 px-6 text-center border-b border-white/5">
                          <div className="w-12 h-12 rounded-xl bg-[#EAB308]/15 border border-[#EAB308]/30 flex items-center justify-center">
                            <Icon className="w-6 h-6 text-[#EAB308]" />
                          </div>
                          <span className="text-xs font-medium text-slate-300/80">
                            {item.category || 'Penghargaan'}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          {item.category && (
                            <span className="text-[#EAB308] font-medium">{item.category}</span>
                          )}
                          {item.category && item.year && <span aria-hidden="true">·</span>}
                          {item.year && (
                            <span className="font-mono text-white font-medium tabular-nums">
                              {item.year}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-display text-lg font-bold text-white tracking-tight leading-snug">
                          {item.title}
                        </h3>

                        {item.issuer && (
                          <p className="mt-0.5 text-xs font-medium text-slate-300">
                            {item.issuer}
                          </p>
                        )}

                        {item.description && (
                          <p className="mt-2.5 text-sm text-slate-300/90 leading-relaxed line-clamp-3">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 3. Berita & Publikasi Eksternal Section */}
        <section id="berita" className="bg-[#F5F7FA] border-b border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
              <div className="max-w-xl">
                {config.newsSectionKicker.trim() && (
                  <p className="text-xs font-semibold text-[#C8102E] tracking-[0.02em]">
                    {config.newsSectionKicker.trim()}
                  </p>
                )}
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
                  {config.newsSectionTitle.trim() || 'Berita & Publikasi Eksternal'}
                </h2>
              </div>
              {config.newsSectionSubtitle.trim() && (
                <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                  {config.newsSectionSubtitle}
                </p>
              )}
            </div>

            {isLoadingConfig ? (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <div className="aspect-[16/10] w-full bg-slate-100" aria-hidden="true" />
                    <div className="p-6 h-[168px]" aria-hidden="true" />
                  </div>
                ))}
              </div>
            ) : news.length === 0 ? (
              <div className="mt-8 py-12 px-6 text-center bg-white border border-slate-200 rounded-xl">
                <Newspaper className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Belum ada berita eksternal dipublikasikan.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Liputan media, rilis resmi, dan kegiatan sosial akan tampil di sini setelah diperbarui oleh admin.
                </p>
              </div>
            ) : (
              <div
                className={`mt-8 grid grid-cols-1 gap-6 ${
                  news.length === 1
                    ? 'max-w-2xl'
                    : news.length === 2
                      ? 'md:grid-cols-2'
                      : 'md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {news.map((item) => (
                  <article
                    key={item.id}
                    className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors hover:border-slate-300"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <ResolvedImage
                        imageRef={item.imageUrl}
                        alt={item.title}
                        isLoading={isLoadingConfig}
                        version={item.updatedAt?.getTime()}
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                        fallbackNode={
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B1426] to-[#172540] text-slate-300">
                            <Newspaper className="w-8 h-8 text-[#EAB308]" />
                            <span className="text-xs font-medium tracking-wide">
                              {item.category || 'Publikasi Eksternal'}
                            </span>
                          </div>
                        }
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {item.category && (
                          <span className="font-semibold text-[#C8102E]">{item.category}</span>
                        )}
                        {item.category && item.dateLabel && <span aria-hidden="true">·</span>}
                        {item.dateLabel && (
                          <span className="font-mono">{item.dateLabel}</span>
                        )}
                      </div>
                      <h3 className="mt-2 font-display text-lg font-bold text-[#0B1426] leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      {item.summary && (
                        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed line-clamp-3 flex-1">
                          {item.summary}
                        </p>
                      )}
                      <div className="mt-5 pt-4 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setSelectedNews(item)}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1426] hover:text-[#C8102E] transition-colors cursor-pointer"
                        >
                          <span>Baca selengkapnya</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Activity Photo Slider Section */}
        <ActivitySlider
          kicker={config.activitiesSectionKicker}
          title={config.activitiesSectionTitle}
          subtitle={config.activitiesSectionSubtitle}
          slides={activities}
          isLoading={isLoadingConfig}
        />

        {/* Dynamic Employee Applications Section */}
        <section id="aplikasi" className="bg-[#F5F7FA] border-t border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
              <div className="max-w-xl">
                {config.appsSectionKicker.trim() && (
                  <p className="text-xs font-semibold text-[#C8102E] tracking-[0.02em]">
                    {config.appsSectionKicker.trim()}
                  </p>
                )}
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
                  {config.appsSectionTitle.trim() || 'Aplikasi & Alat Bantu Kerja Karyawan'}
                </h2>
              </div>
              <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                {isLoadingConfig
                  ? 'Memuat daftar aplikasi terbaru...'
                  : config.appsSectionSubtitle}
              </p>
            </div>

            {isLoadingConfig ? (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 h-[212px]"
                    aria-hidden="true"
                  />
                ))}
              </div>
            ) : apps.length === 0 ? (
              <div className="mt-8 py-12 px-6 text-center bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
                Belum ada aplikasi aktif saat ini.
              </div>
            ) : (
              <div
                className={`mt-8 grid grid-cols-1 gap-5 ${
                  apps.length === 1
                    ? 'max-w-2xl'
                    : apps.length >= 3
                      ? 'md:grid-cols-2 lg:grid-cols-3'
                      : 'md:grid-cols-2'
                }`}
              >
                {apps.map((app, idx) => (
                  <AppCard
                    key={app.id}
                    indexLabel={String(idx + 1).padStart(2, '0')}
                    app={app}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Research & Publication Section */}
        <section id="research" className="bg-white border-t border-slate-200 scroll-mt-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
              <div className="max-w-xl">
                {config.publicationsSectionKicker.trim() && (
                  <p className="text-xs font-semibold text-[#C8102E] tracking-[0.02em]">
                    {config.publicationsSectionKicker.trim()}
                  </p>
                )}
                <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
                  {config.publicationsSectionTitle.trim() || 'Research & Publication'}
                </h2>
              </div>
              {config.publicationsSectionSubtitle.trim() && (
                <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                  {config.publicationsSectionSubtitle}
                </p>
              )}
            </div>

            {isLoadingConfig ? (
              <div className="mt-8 border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="px-5 py-4 h-[60px]" aria-hidden="true" />
                ))}
              </div>
            ) : publications.length === 0 ? (
              <div className="mt-8 py-12 px-6 text-center bg-[#F5F7FA] border border-slate-200 rounded-xl">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Belum ada daftar publikasi yang ditampilkan.
                </p>
              </div>
            ) : (
              <div className="mt-8 border border-slate-200 rounded-xl bg-white overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#F5F7FA] border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th scope="col" className="w-14 px-4 py-3 text-center">
                        No
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Judul Paper
                      </th>
                      <th scope="col" className="w-24 px-4 py-3 text-center whitespace-nowrap">
                        Tahun
                      </th>
                      <th scope="col" className="w-28 px-4 py-3 text-center whitespace-nowrap">
                        Tautan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {publications.map((pub, idx) => {
                      const validUrl = safeExternalUrl(pub.url);
                      return (
                        <tr
                          key={pub.id}
                          className="hover:bg-slate-50/80 transition-colors align-middle"
                        >
                          <td className="px-4 py-4 text-center font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="px-4 py-4 text-sm sm:text-[15px] font-medium text-[#0B1426] leading-snug">
                            {pub.title}
                          </td>
                          <td className="px-4 py-4 text-center font-mono text-xs sm:text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                            {pub.year?.trim() || '—'}
                          </td>
                          <td className="px-4 py-4 text-center">
                            {validUrl ? (
                              <a
                                href={validUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0B1426] hover:bg-[#0B1426] hover:text-white text-xs font-semibold text-[#0B1426] transition-colors whitespace-nowrap"
                              >
                                <span>Lihat</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled
                                title="Tautan belum diatur oleh admin"
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-100 bg-slate-50 text-xs font-medium text-slate-400 cursor-not-allowed whitespace-nowrap"
                              >
                                <span>Lihat</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Merged Corporate Profile & Contact Footer (2 clean rows, no duplication) */}
      <footer id="kontak" className="bg-[#0B1426] text-slate-300 scroll-mt-16">
        <div id="profil" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-14 scroll-mt-16">
          {/* Row 1: Operational Metrics Strip */}
          {config.metrics.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-white/10">
              {config.metrics.map((metric, idx) => (
                <div key={`${metric.label}-${idx}`}>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-sm text-slate-400 leading-snug">{metric.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Row 2: Unified Profile & Contact + Navigation + Apps */}
          <div
            className={`${
              config.metrics.length > 0 ? 'pt-8' : ''
            } grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-8 border-b border-white/10`}
          >
            <div className="md:col-span-6">
              <div className="flex items-center gap-3">
                <div className="bg-white rounded-md px-2 py-1 shrink-0">
                  <img
                    src="./assets/sks-mark.png"
                    alt={config.companyName}
                    className="h-6 w-auto object-contain select-none"
                    draggable={false}
                  />
                </div>
                <span className="font-display text-base font-bold text-white tracking-[0.01em]">
                  {config.companyName}
                </span>
              </div>

              <h2 className="mt-4 font-display text-lg font-bold text-white tracking-tight text-balance">
                {config.governanceTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-xl">
                {config.governanceBody}
              </p>

              <div className="mt-4 space-y-2 text-sm text-slate-400">
                {config.facilityLabel && (
                  <p className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#EAB308] shrink-0" />
                    <span>{config.facilityLabel}</span>
                  </p>
                )}
                {config.contactAddress && (
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#EAB308] shrink-0 mt-0.5" />
                    <span>{config.contactAddress}</span>
                  </p>
                )}
                {config.contactEmail && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#EAB308] shrink-0" />
                    <a
                      href={`mailto:${config.contactEmail}`}
                      className="hover:text-white transition-colors"
                    >
                      {config.contactEmail}
                    </a>
                  </p>
                )}
              </div>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold text-white tracking-[0.02em]">Navigasi</h3>
              <ul className="mt-4 space-y-2 text-sm">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className="text-slate-400 hover:text-white transition-colors">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-semibold text-white tracking-[0.02em]">Aplikasi &amp; Portal</h3>
              <ul className="mt-4 space-y-2 text-sm">
                {apps.slice(0, 6).map((app) => {
                  const href = safeExternalUrl(app.url);
                  return (
                    <li key={app.id}>
                      {href ? (
                        <a
                          href={href}
                          target={app.openInNewTab ? '_blank' : '_self'}
                          rel={app.openInNewTab ? 'noopener noreferrer' : undefined}
                          className="text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
                        >
                          <span>{app.title}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-slate-500">{app.title}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
            <p>{config.footerNote}</p>
            <p>PT. SKS Listrik Kalimantan · Kementerian ESDM</p>
          </div>
        </div>
      </footer>

      {/* Orgchart Lightbox Modal (for uploaded custom image) */}
      {orgchartZoomOpen && config.orgchartImageUrl.trim() && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Struktur Organisasi"
          onClick={() => setOrgchartZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setOrgchartZoomOpen(false)}
            className="absolute top-4 right-4 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-5xl w-full bg-white rounded-xl p-3 sm:p-5 max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <ResolvedImage
              imageRef={config.orgchartImageUrl}
              alt={`${config.orgchartTitle} ${config.orgchartPeriod}`}
              version={config.updatedAt?.getTime()}
              className="w-full h-auto object-contain mx-auto"
            />
          </div>
        </div>
      )}

      {/* Berita Reader Modal */}
      {selectedNews && (() => {
        const extHref = safeExternalUrl(selectedNews.externalUrl);
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="news-modal-title"
            onClick={() => setSelectedNews(null)}
          >
            <article
              className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto animate-fade-slide"
              onClick={(e) => e.stopPropagation()}
            >
              {selectedNews.imageUrl && (
                <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                  <ResolvedImage
                    imageRef={selectedNews.imageUrl}
                    alt={selectedNews.title}
                    version={selectedNews.updatedAt?.getTime()}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {selectedNews.category && (
                      <span className="font-semibold text-[#C8102E]">{selectedNews.category}</span>
                    )}
                    {selectedNews.category && selectedNews.dateLabel && (
                      <span aria-hidden="true">·</span>
                    )}
                    {selectedNews.dateLabel && (
                      <span className="font-mono">{selectedNews.dateLabel}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNews(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                    aria-label="Tutup berita"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h3
                  id="news-modal-title"
                  className="mt-2 font-display text-2xl font-bold text-[#0B1426] leading-tight"
                >
                  {selectedNews.title}
                </h3>

                {selectedNews.summary && (
                  <p className="mt-4 text-[15px] font-medium text-slate-700 leading-relaxed">
                    {selectedNews.summary}
                  </p>
                )}

                {selectedNews.content && (
                  <div className="mt-4 text-sm sm:text-[15px] text-slate-600 leading-[1.8] whitespace-pre-line">
                    {selectedNews.content}
                  </div>
                )}

                <div className="mt-7 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  {extHref ? (
                    <a
                      href={extHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold transition-colors"
                    >
                      <span>Buka Tautan Sumber</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedNews(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </article>
          </div>
        );
      })()}

      {/* Pencapaian Photo Lightbox */}
      {selectedAchievement && selectedAchievement.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={selectedAchievement.title}
          onClick={() => setSelectedAchievement(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedAchievement(null)}
            className="absolute top-4 right-4 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-3xl w-full bg-[#0B1426] border border-white/15 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-black flex items-center justify-center max-h-[70vh] overflow-hidden">
              <ResolvedImage
                imageRef={selectedAchievement.imageUrl}
                alt={selectedAchievement.title}
                version={selectedAchievement.updatedAt?.getTime()}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="p-5">
              <p className="text-xs text-[#EAB308] font-medium">
                {[selectedAchievement.category, selectedAchievement.year].filter(Boolean).join(' · ')}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-white">
                {selectedAchievement.title}
              </h3>
              {selectedAchievement.issuer && (
                <p className="mt-0.5 text-xs text-slate-300">{selectedAchievement.issuer}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
