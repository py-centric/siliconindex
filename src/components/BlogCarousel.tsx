import React, { useState } from 'react';
import { BlogPost, HardwareProduct } from '../types/hardware';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Edit3,
  Cpu,
  Clock,
  Sparkles,
} from 'lucide-react';

interface BlogCarouselProps {
  posts: BlogPost[];
  products: HardwareProduct[];
  onReadPost: (postId: string) => void;
  onEditPost: (postId: string) => void;
}

export const BlogCarousel: React.FC<BlogCarouselProps> = ({
  posts,
  products,
  onReadPost,
  onEditPost,
}) => {
  // Prioritize featured or user-authored posts first, up to 5 slides
  const carouselPosts = React.useMemo(() => {
    const featured = posts.filter((p) => p.featured || p.isUserAuthored);
    const others = posts.filter((p) => !p.featured && !p.isUserAuthored);
    return [...featured, ...others].slice(0, 5);
  }, [posts]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (carouselPosts.length === 0) {
    return null;
  }

  const safeIndex = activeIndex >= carouselPosts.length ? 0 : activeIndex;
  const activeSlide = carouselPosts[safeIndex];
  const primaryProductId =
    activeSlide.relatedProductId || activeSlide.relatedProductIds?.[0];
  const linkedProduct = primaryProductId
    ? products.find((p) => p.id === primaryProductId)
    : undefined;

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev <= 0 ? carouselPosts.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev >= carouselPosts.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <section
      className="relative rounded-3xl overflow-hidden border border-slate-800/90 bg-slate-900/60 backdrop-blur-2xl shadow-2xl"
      data-testid="blog-featured-carousel"
    >
      {/* Top Carousel Header Bar */}
      <div className="px-5 py-3 border-b border-slate-800/80 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-indigo-300 font-semibold">
            Featured Dispatches &amp; Build Logs Carousel
          </span>
          {activeSlide.isUserAuthored && (
            <span className="text-[11px] font-mono text-emerald-400">
              · WORKSPACE AUTHORED
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Dot Indicators */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Carousel slides">
            {carouselPosts.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                data-testid={`blog-carousel-dot-${idx}`}
                aria-label={`Slide ${idx + 1}: ${slide.title}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'w-6 bg-indigo-400'
                    : 'w-2 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <span
            className="text-xs font-mono tabular-nums text-slate-400"
            data-testid="blog-carousel-counter"
          >
            {safeIndex + 1} / {carouselPosts.length}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              data-testid="blog-carousel-prev"
              aria-label="Previous featured blog post"
              className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              data-testid="blog-carousel-next"
              aria-label="Next featured blog post"
              className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Carousel Slide Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Visual Frame (7 cols) */}
        <div
          onClick={() => onReadPost(activeSlide.id)}
          className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-slate-950 overflow-hidden cursor-pointer group"
        >
          {!failedImages[activeSlide.id] ? (
            <img
              src={activeSlide.coverImage}
              alt={activeSlide.title}
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [activeSlide.id]: true }))
              }
              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 opacity-85"
            />
          ) : (
            <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center p-8">
              <Cpu className="w-16 h-16 text-indigo-400/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />

          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300">
            <span>
              {activeSlide.category.toUpperCase()} · {activeSlide.publishedAt}
            </span>
            <span className="inline-flex items-center gap-1.5 text-indigo-200">
              <Clock className="w-3.5 h-3.5" />
              {activeSlide.readTimeMinutes} MIN READ
            </span>
          </div>
        </div>

        {/* Editorial Details (5 cols) */}
        <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between bg-slate-900/75">
          <div>
            <div className="text-xs font-mono text-slate-400 mb-2">
              {activeSlide.author} · {activeSlide.authorRole}
            </div>

            <h3
              onClick={() => onReadPost(activeSlide.id)}
              data-testid="blog-carousel-active-title"
              className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug hover:text-indigo-200 transition-colors cursor-pointer"
            >
              {activeSlide.title}
            </h3>

            <p className="text-sm text-slate-300 mt-2.5 leading-relaxed line-clamp-3">
              {activeSlide.subtitle}
            </p>

            {linkedProduct && (
              <div className="mt-4 pt-3 border-t border-slate-800/70 text-xs font-mono text-indigo-300 flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">
                   BENCHMARKED SKU: {linkedProduct.name}
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onReadPost(activeSlide.id)}
              data-testid={`carousel-read-${activeSlide.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-semibold text-xs transition-all cursor-pointer shadow-md shadow-indigo-500/20"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Read Dispatch
            </button>

            <button
              type="button"
              onClick={() => onEditPost(activeSlide.id)}
              data-testid={`carousel-edit-${activeSlide.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-xs font-medium transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
              Edit in Markdown Editor
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
