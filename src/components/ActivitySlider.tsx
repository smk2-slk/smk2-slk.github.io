import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ActivitySlide, DEFAULT_ACTIVITY_FALLBACK_MAP } from '../types/site';
import fallbackBriefingImg from '../assets/images/activity_safety_briefing_1798354597667.jpg';
import { ResolvedImage } from './ResolvedImage';

interface ActivitySliderProps {
  title: string;
  subtitle: string;
  slides: ActivitySlide[];
}

const AUTO_ADVANCE_MS = 6500;

export const ActivitySlider: React.FC<ActivitySliderProps> = ({ title, subtitle, slides }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;

  useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  useEffect(() => {
    if (count <= 1 || isPaused || isHovered) return;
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
  }, [count, isPaused, isHovered]);

  if (count === 0) return null;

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
      aria-label={title || 'Dokumentasi Kegiatan'}
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
        {/* Section Heading & Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#C8102E] tracking-[0.02em]">
              Galeri Kegiatan
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0B1426] tracking-tight text-balance">
              {title || 'Dokumentasi Kegiatan'}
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
            <div className="relative lg:col-span-8 aspect-[16/9] overflow-hidden bg-[#0B1426]">
              <div
                className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                style={{ transform: `translateX(-${activeIndex * 100}%)` }}
              >
                {slides.map((slide) => (
                  <div key={slide.id} className="w-full h-full shrink-0 relative">
                    <ResolvedImage
                      imageRef={slide.imageUrl}
                      fallbackSrc={getFallback(slide)}
                      alt={slide.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Clean Editorial Caption Column */}
            <div className="lg:col-span-4 flex flex-col justify-between p-6 sm:p-8 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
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

              {/* Clean Progress Indicators */}
              {count > 1 && (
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
        {count > 1 && (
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
    </section>
  );
};
