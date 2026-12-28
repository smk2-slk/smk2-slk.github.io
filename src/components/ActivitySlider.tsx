import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from 'lucide-react';
import { ActivitySlide, DEFAULT_ACTIVITY_FALLBACK_MAP } from '../types/site';
import fallbackBriefingImg from '../assets/images/activity_safety_briefing_1798354597667.jpg';
import { ResolvedImage } from './ResolvedImage';

interface ActivitySliderProps {
  title: string;
  subtitle: string;
  slides: ActivitySlide[];
  isLoading?: boolean;
}

const AUTO_ADVANCE_MS = 6500;

export const ActivitySlider: React.FC<ActivitySliderProps> = ({
  title,
  subtitle,
  slides,
  isLoading = false,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;

  useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  useEffect(() => {
    if (count <= 1 || isPaused || isHovered || lightboxOpen || isLoading) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [count, isPaused, isHovered, lightboxOpen, isLoading]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (count > 1 && e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + count) % count);
      } else if (count > 1 && e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % count);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, count]);

  if (!isLoading && count === 0) return null;

  const currentSlide = slides[activeIndex] || slides[0];
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (delta > 50) goPrev();
    else if (delta < -50) goNext();
    touchStartX.current = null;
  };

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const getFallback = (slide: ActivitySlide) =>
    slide.fallbackAsset || DEFAULT_ACTIVITY_FALLBACK_MAP[slide.id] || fallbackBriefingImg;

  return (
    <section
      id="kegiatan"
      className="bg-white border-t border-slate-200 scroll-mt-16"
      aria-label={title || 'Dokumentasi Kegiatan Internal'}
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
        {/* Section Heading & Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#C8102E] tracking-[0.02em]">
              Kegiatan Internal
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
              {title === 'Dokumentasi Kegiatan' ? 'Dokumentasi Kegiatan Internal' : title || 'Dokumentasi Kegiatan Internal'}
            </h2>
            {subtitle && (
              <p className="mt-2.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {count > 1 && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs text-slate-500 tabular-nums mr-1">
                {pad2(activeIndex + 1)} / {pad2(count)}
              </span>

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Lanjutkan slide otomatis' : 'Jeda slide otomatis'}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0B1426] transition-colors cursor-pointer"
              >
                {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={goPrev}
                aria-label="Foto sebelumnya"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0B1426] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={goNext}
                aria-label="Foto berikutnya"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#0B1426] text-white hover:bg-[#172540] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {/* Main Carousel Stage */}
        <div
          className="mt-8 bg-[#F5F7FA] border border-slate-200 rounded-xl overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          role="region"
          aria-roledescription="carousel"
          aria-label="Slider foto kegiatan"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Sliding Image Viewport */}
            <div className="relative lg:col-span-8 aspect-[16/9] overflow-hidden bg-slate-100 group">
              {isLoading ? (
                <div className="w-full h-full bg-slate-100" aria-hidden="true" />
              ) : (
                <>
                  <div
                    className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{ transform: `translateX(-${activeIndex * 100}%)` }}
                  >
                    {slides.map((slide) => (
                      <div key={slide.id} className="w-full h-full shrink-0 relative bg-slate-100">
                        <ResolvedImage
                          imageRef={slide.imageUrl}
                          fallbackSrc={getFallback(slide)}
                          alt={slide.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={`Perbesar foto: ${currentSlide.title}`}
                    className="absolute inset-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EAB308]"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Perbesar tampilan foto"
                    className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1426]/80 hover:bg-[#0B1426] text-white text-xs font-medium backdrop-blur-sm transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Perbesar</span>
                  </button>
                </>
              )}
            </div>

            {/* Clean Editorial Caption Column */}
            <div className="lg:col-span-4 flex flex-col justify-between p-6 sm:p-8 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
              {isLoading ? (
                <div className="w-full h-full min-h-[140px]" aria-hidden="true" />
              ) : (
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                    {pad2(activeIndex + 1)}
                  </span>
                  {currentSlide.dateLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{currentSlide.dateLabel}</span>
                    </>
                  )}
                </div>

                <h3 className="mt-3 font-display text-xl sm:text-2xl font-bold text-[#0B1426] leading-snug tracking-tight text-balance">
                  {currentSlide.title}
                </h3>

                {currentSlide.description && (
                  <p className="mt-3.5 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                    {currentSlide.description}
                  </p>
                )}
              </div>
              )}

              {/* Clean Progress Indicators */}
              {!isLoading && count > 1 && (
                <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Pilih foto">
                    {slides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === activeIndex}
                        aria-label={`Tampilkan foto ${idx + 1}: ${slide.title}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === activeIndex
                            ? 'w-6 bg-[#0B1426]'
                            : 'w-2 bg-slate-300 hover:bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>

                  <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                    Geser atau klik panah
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Thumbnail Strip for Quick Jump */}
        {!isLoading && count > 1 && (
          <div
            className={`mt-5 grid gap-3 ${
              count <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
            }`}
          >
            {slides.map((slide, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`group text-left rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0B1426] ring-1 ring-[#0B1426]'
                      : 'border-slate-200 hover:border-slate-400 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                    <ResolvedImage
                      imageRef={slide.imageUrl}
                      fallbackSrc={getFallback(slide)}
                      alt={slide.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-2.5 py-2 bg-white">
                    <p className="text-xs font-medium text-[#0B1426] truncate">
                      {pad2(idx + 1)}. {slide.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Fullscreen Preview Modal */}
      {lightboxOpen && !isLoading && count > 0 && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-center items-center bg-[#060C18]/95 backdrop-blur-sm p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau foto: ${currentSlide.title}`}
          onClick={() => setLightboxOpen(false)}
        >
          {/* Top bar */}
          <div
            className="w-full max-w-6xl flex items-center justify-between gap-4 pb-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-300">
              <span className="font-mono font-semibold text-[#EAB308] tabular-nums">
                {pad2(activeIndex + 1)} / {pad2(count)}
              </span>
              {currentSlide.dateLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{currentSlide.dateLabel}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Tutup pratinjau"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Tutup</span>
            </button>
          </div>

          {/* Stage */}
          <div
            className="relative w-full max-w-6xl flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {count > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Foto sebelumnya"
                className="hidden sm:inline-flex absolute left-3 z-10 w-11 h-11 items-center justify-center rounded-full bg-[#0B1426]/80 hover:bg-[#0B1426] text-white border border-white/15 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="w-full max-h-[72vh] aspect-[16/9] bg-[#0B1426] rounded-xl overflow-hidden border border-white/10 flex items-center justify-center">
              <ResolvedImage
                imageRef={currentSlide.imageUrl}
                fallbackSrc={getFallback(currentSlide)}
                alt={currentSlide.title}
                className="w-full h-full object-contain bg-[#0B1426]"
              />
            </div>

            {count > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Foto berikutnya"
                className="hidden sm:inline-flex absolute right-3 z-10 w-11 h-11 items-center justify-center rounded-full bg-[#0B1426]/80 hover:bg-[#0B1426] text-white border border-white/15 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Caption & mobile nav */}
          <div
            className="w-full max-w-4xl pt-4 text-center text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base sm:text-xl font-bold text-white">
              {currentSlide.title}
            </h3>
            {currentSlide.description && (
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentSlide.description}
              </p>
            )}
            {count > 1 && (
              <div className="mt-4 flex sm:hidden items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto sebelumnya"
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Foto berikutnya"
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
