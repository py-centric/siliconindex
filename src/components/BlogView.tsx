import React, { useState, useMemo } from 'react';
import {
  BlogCategory,
  BlogPost,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import {
  BLOG_CATEGORIES,
  filterAndSortBlogPosts,
} from '../utils/blog';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import { BlogCarousel } from './BlogCarousel';
import { BlogEditorView, SaveWorkspaceBlogPostInput } from './BlogEditorView';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  BookOpen,
  Search,
  Clock,
  Heart,
  ArrowLeft,
  ArrowUpRight,
  Cpu,
  Edit3,
  LayoutGrid,
  FileCode2,
  Sparkles,
} from 'lucide-react';

interface BlogViewProps {
  posts: BlogPost[];
  products: HardwareProduct[];
  activeBuild: PcBuildSelection;
  region: RegionCode;
  userHandle?: string;
  likedPostIds: string[];
  onLikePost: (postId: string) => void;
  onSaveWorkspacePost: (input: SaveWorkspaceBlogPostInput) => BlogPost;
  onDeleteWorkspacePost: (postId: string) => void;
  onSelectProduct: (productId: string) => void;
  onSwitchToCatalogue: () => void;
}

export const BlogView: React.FC<BlogViewProps> = ({
  posts,
  products,
  activeBuild,
  region,
  likedPostIds,
  onLikePost,
  onSaveWorkspacePost,
  onDeleteWorkspacePost,
  onSelectProduct,
  onSwitchToCatalogue,
}) => {
  const [viewMode, setViewMode] = useState<'feed' | 'editor'>('feed');
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'authored' | BlogCategory
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredPosts = useMemo(
    () => filterAndSortBlogPosts(posts, selectedCategory, searchQuery),
    [posts, selectedCategory, searchQuery]
  );

  const authoredCount = useMemo(
    () => posts.filter((p) => p.isUserAuthored).length,
    [posts]
  );

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) || null,
    [posts, activePostId]
  );

  const leadPost = useMemo(() => {
    if (filteredPosts.length === 0) return null;
    return filteredPosts.find((p) => p.featured) || filteredPosts[0];
  }, [filteredPosts]);

  const secondaryPosts = useMemo(() => {
    if (!leadPost) return [];
    return filteredPosts.filter((p) => p.id !== leadPost.id).slice(0, 2);
  }, [filteredPosts, leadPost]);

  const archivePosts = useMemo(() => {
    if (!leadPost) return [];
    const excluded = new Set([
      leadPost.id,
      ...secondaryPosts.map((s) => s.id),
    ]);
    return filteredPosts.filter((p) => !excluded.has(p.id));
  }, [filteredPosts, leadPost, secondaryPosts]);

  const handleOpenPostInReader = (postId: string) => {
    setActivePostId(postId);
    setViewMode('feed');
  };

  const handleOpenPostInEditor = (postId?: string | null) => {
    setEditingPostId(postId || null);
    setActivePostId(null);
    setViewMode('editor');
  };

  const renderProductLinkCard = (productId?: string) => {
    if (!productId) return null;
    const product = products.find((p) => p.id === productId);
    if (!product) return null;
    const bestOffer = getBestOffer(product);

    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelectProduct(product.id);
        }}
        data-testid={`blog-linked-product-${product.id}`}
        className="mt-4 p-3.5 rounded-2xl bg-slate-900/80 border border-indigo-500/25 hover:border-indigo-400/50 transition-all cursor-pointer flex items-center justify-between gap-3 group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-indigo-300">
              Benchmarked Hardware · {product.category.toUpperCase()}
            </div>
            <div className="text-sm font-semibold text-white truncate group-hover:text-indigo-200 transition-colors">
              {product.name}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-mono font-semibold text-emerald-300 tabular-nums">
            {formatCurrency(bestOffer.totalPrice, region)}
          </span>
          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8" data-testid="blog-view">
      {/* Masthead & Workspace Switcher Bar (Catalogue <-> Personal Tech Blog Feed <-> Blog Editor) */}
      <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/65 border border-slate-800/80 backdrop-blur-2xl shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-indigo-400 mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>SILICON DISPATCH · PERSONAL TECH BLOG &amp; LAB JOURNAL</span>
              <span className="text-slate-600">·</span>
              <span className="text-emerald-400">
                {authoredCount} WORKSPACE AUTHORED
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Silicon Dispatch &amp; Build Log Studio
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-2xl leading-relaxed">
              Long-form silicon engineering dispatches, personal Markdown build logs, thermal VRM telemetry, and regional retail price-performance briefs.
            </p>
          </div>

          {/* Primary Switchers: Hardware Catalogue <-> Blog Feed <-> Markdown Blog Editor */}
          <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
            <button
              type="button"
              onClick={onSwitchToCatalogue}
              data-testid="switch-to-catalogue-btn"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-950/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
              Switch to Hardware Catalogue
            </button>

            <div
              className="inline-flex rounded-2xl bg-slate-950/90 p-1 border border-slate-800"
              role="tablist"
              aria-label="Blog workspace mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'feed'}
                onClick={() => {
                  setViewMode('feed');
                }}
                data-testid="blog-mode-feed"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'feed'
                    ? 'bg-indigo-500 text-slate-950 shadow-md shadow-indigo-500/20'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Blog Feed ({posts.length})
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'editor'}
                onClick={() => handleOpenPostInEditor(editingPostId)}
                data-testid="blog-mode-editor"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'editor'
                    ? 'bg-indigo-500 text-slate-950 shadow-md shadow-indigo-500/20'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Blog Editor (Markdown)
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs & Search (Shown when in Blog Feed mode) */}
        {viewMode === 'feed' && (
          <div className="pt-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setActivePostId(null);
                }}
                data-testid="blog-cat-all"
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                All Dispatches ({posts.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('authored');
                  setActivePostId(null);
                }}
                data-testid="blog-cat-authored"
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  selectedCategory === 'authored'
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                My Authored Posts ({authoredCount})
              </button>

              {BLOG_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    setActivePostId(null);
                  }}
                  data-testid={`blog-cat-${category
                    .toLowerCase()
                    .replace(/\s+/g, '-')}`}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    selectedCategory === category
                      ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                      : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActivePostId(null);
                }}
                data-testid="blog-search-input"
                placeholder="Search Markdown posts, tags..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/60"
              />
            </div>
          </div>
        )}
      </div>

      {/* MODE 1: MARKDOWN BLOG EDITOR VIEW */}
      {viewMode === 'editor' ? (
        <BlogEditorView
          posts={posts}
          products={products}
          activeBuild={activeBuild}
          region={region}
          initialPostId={editingPostId}
          onSavePost={(input) => {
            const saved = onSaveWorkspacePost(input);
            setEditingPostId(saved.id);
            return saved;
          }}
          onDeletePost={(postId) => {
            onDeleteWorkspacePost(postId);
            if (editingPostId === postId) {
              setEditingPostId(null);
            }
          }}
          onOpenInReader={(postId) => {
            handleOpenPostInReader(postId);
          }}
          onBackToFeed={() => setViewMode('feed')}
        />
      ) : activePost ? (
        /* MODE 2: LONG-FORM ARTICLE READER VIEW (WITH MARKDOWN RENDERING) */
        <article
          className="rounded-3xl bg-slate-900/70 border border-slate-800/90 backdrop-blur-2xl overflow-hidden shadow-2xl"
          data-testid="blog-article-reader"
        >
          {/* Reader Top Navigation Bar */}
          <div className="px-6 sm:px-10 py-4 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActivePostId(null)}
              data-testid="blog-reader-back-btn"
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-indigo-400" />
              Back to Blog Feed
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-mono text-slate-400">
                {activePost.category.toUpperCase()} · {activePost.publishedAt} ·{' '}
                {activePost.readTimeMinutes} MIN READ
              </span>

              <button
                type="button"
                onClick={() => handleOpenPostInEditor(activePost.id)}
                data-testid="reader-edit-markdown-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-xs font-medium transition-all cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                Edit Markdown in Studio
              </button>

              <button
                type="button"
                onClick={() => onLikePost(activePost.id)}
                data-testid={`blog-like-btn-${activePost.id}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                  likedPostIds.includes(activePost.id)
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 ${
                    likedPostIds.includes(activePost.id)
                      ? 'fill-rose-400 text-rose-400'
                      : ''
                  }`}
                />
                {activePost.likes}
              </button>
            </div>
          </div>

          {/* Cover Hero */}
          <div className="relative h-64 sm:h-80 w-full bg-slate-950 overflow-hidden">
            {!failedImages[activePost.id] ? (
              <img
                src={activePost.coverImage}
                alt={activePost.title}
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [activePost.id]: true }))
                }
                className="w-full h-full object-cover object-center opacity-80"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center">
                <BookOpen className="w-14 h-14 text-indigo-400/40" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
          </div>

          {/* Editorial Content Column */}
          <div className="px-6 sm:px-12 py-8 max-w-4xl mx-auto">
            <div className="text-xs font-mono uppercase tracking-widest text-indigo-400 mb-3">
              {activePost.category} · BY {activePost.author.toUpperCase()} (
              {activePost.authorRole})
              {activePost.updatedAt ? ` · UPDATED ${activePost.updatedAt}` : ''}
            </div>

            <h2
              className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight"
              data-testid="reader-article-title"
            >
              {activePost.title}
            </h2>

            <p className="text-base sm:text-lg text-slate-300 mt-3 leading-relaxed">
              {activePost.subtitle}
            </p>

            {renderProductLinkCard(
              activePost.relatedProductId || activePost.relatedProductIds?.[0]
            )}

            {/* Pull Quote Callout */}
            {activePost.pullQuote && (
              <blockquote className="my-8 pl-5 border-l-2 border-indigo-400 py-1">
                <p className="text-lg sm:text-xl font-medium text-indigo-100 italic leading-relaxed">
                  “{activePost.pullQuote}”
                </p>
              </blockquote>
            )}

            {/* Rendered Markdown Body */}
            <div className="mt-8">
              <MarkdownRenderer
                markdown={
                  activePost.markdownContent ||
                  activePost.body.join('\n\n')
                }
              />
            </div>

            {/* Footer Metadata */}
            <div className="mt-10 pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
              <div>
                TAGS: {(activePost.tags ?? [activePost.category, 'Hardware Lab']).join(' · ')}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenPostInEditor(activePost.id)}
                  className="text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  Edit Markdown Source
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setActivePostId(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  ← Return to All Dispatches
                </button>
              </div>
            </div>
          </div>
        </article>
      ) : (
        /* MODE 3: BLOG FEED COMPONENT (CAROUSEL + 3-TIER EDITORIAL HIERARCHY) */
        <div className="space-y-8" data-testid="blog-feed-component">
          {/* Featured Blog & Build Logs Carousel */}
          <BlogCarousel
            posts={posts}
            products={products}
            onReadPost={(postId) => handleOpenPostInReader(postId)}
            onEditPost={(postId) => handleOpenPostInEditor(postId)}
          />

          {filteredPosts.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/50 border border-slate-800/80 text-center">
              <BookOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-white">
                No dispatches match your current filter
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Try clearing your search query, switching categories, or authoring a new Markdown build post.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Tier 1: Lead Editorial Story */}
              {leadPost && (
                <section
                  data-testid={`blog-lead-card-${leadPost.id}`}
                  className="rounded-3xl bg-slate-900/65 border border-slate-800/90 overflow-hidden shadow-xl hover:border-slate-700/90 transition-all"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    <div
                      onClick={() => setActivePostId(leadPost.id)}
                      className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-slate-950 overflow-hidden cursor-pointer group"
                    >
                      {!failedImages[leadPost.id] ? (
                        <img
                          src={leadPost.coverImage}
                          alt={leadPost.title}
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [leadPost.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500 opacity-85"
                        />
                      ) : (
                        <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center">
                          <BookOpen className="w-14 h-14 text-indigo-400/40" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                      <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs font-mono text-slate-300">
                        <span>
                          LEAD DISPATCH · {leadPost.category.toUpperCase()}
                          {leadPost.isUserAuthored ? ' · AUTHORED' : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-400" />
                          {leadPost.readTimeMinutes} MIN READ
                        </span>
                      </div>
                    </div>

                    <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-mono text-slate-400 mb-2">
                          {leadPost.publishedAt} · {leadPost.author}
                        </div>
                        <h2
                          onClick={() => setActivePostId(leadPost.id)}
                          className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug hover:text-indigo-200 transition-colors cursor-pointer"
                        >
                          {leadPost.title}
                        </h2>
                        <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                          {leadPost.subtitle}
                        </p>
                        <p className="text-xs text-slate-400 mt-3 leading-relaxed line-clamp-3">
                          {leadPost.excerpt}
                        </p>

                        {renderProductLinkCard(
                          leadPost.relatedProductId || leadPost.relatedProductIds?.[0]
                        )}
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActivePostId(leadPost.id)}
                            data-testid={`blog-read-btn-${leadPost.id}`}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                          >
                            Read Full Article
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                          <span className="text-slate-700">·</span>
                          <button
                            type="button"
                            onClick={() => handleOpenPostInEditor(leadPost.id)}
                            data-testid={`blog-edit-btn-${leadPost.id}`}
                            className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 hover:text-indigo-300 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit Markdown
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onLikePost(leadPost.id)}
                          data-testid={`blog-like-btn-${leadPost.id}`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer ${
                            likedPostIds.includes(leadPost.id)
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-slate-950/70 text-slate-400 hover:text-white border border-slate-800'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              likedPostIds.includes(leadPost.id)
                                ? 'fill-rose-400 text-rose-400'
                                : ''
                            }`}
                          />
                          {leadPost.likes}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Tier 2: Secondary 2-Column Editorial Feature Grid */}
              {secondaryPosts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {secondaryPosts.map((post) => (
                    <article
                      key={post.id}
                      data-testid={`blog-card-${post.id}`}
                      className="rounded-3xl bg-slate-900/60 border border-slate-800/80 overflow-hidden flex flex-col justify-between hover:border-slate-700 transition-all"
                    >
                      <div>
                        <div
                          onClick={() => setActivePostId(post.id)}
                          className="relative h-48 bg-slate-950 overflow-hidden cursor-pointer group"
                        >
                          {!failedImages[post.id] ? (
                            <img
                              src={post.coverImage}
                              alt={post.title}
                              onError={() =>
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [post.id]: true,
                                }))
                              }
                              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 opacity-80"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-slate-900 to-slate-950 flex items-center justify-center">
                              <BookOpen className="w-10 h-10 text-slate-700" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-300">
                            <span>
                              {post.category.toUpperCase()}
                              {post.isUserAuthored ? ' · AUTHORED' : ''}
                            </span>
                            <span>{post.readTimeMinutes} MIN READ</span>
                          </div>
                        </div>

                        <div className="p-6">
                          <div className="text-xs font-mono text-slate-400 mb-1.5">
                            {post.publishedAt} · {post.author}
                          </div>
                          <h3
                            onClick={() => setActivePostId(post.id)}
                            className="text-xl font-bold text-white tracking-tight leading-snug hover:text-indigo-200 transition-colors cursor-pointer"
                          >
                            {post.title}
                          </h3>
                          <p className="text-xs text-slate-300 mt-2 leading-relaxed line-clamp-2">
                            {post.subtitle}
                          </p>
                          {renderProductLinkCard(
                            post.relatedProductId || post.relatedProductIds?.[0]
                          )}
                        </div>
                      </div>

                      <div className="px-6 py-4 bg-slate-950/40 border-t border-slate-800/70 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setActivePostId(post.id)}
                            data-testid={`blog-read-btn-${post.id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                          >
                            Read Dispatch
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-slate-700">·</span>
                          <button
                            type="button"
                            onClick={() => handleOpenPostInEditor(post.id)}
                            data-testid={`blog-edit-btn-${post.id}`}
                            className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 hover:text-indigo-300 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onLikePost(post.id)}
                          data-testid={`blog-like-btn-${post.id}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                            likedPostIds.includes(post.id)
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              likedPostIds.includes(post.id)
                                ? 'fill-rose-400 text-rose-400'
                                : ''
                            }`}
                          />
                          {post.likes}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Tier 3: Compact Archive & Technical Notes Index */}
              {archivePosts.length > 0 && (
                <div className="rounded-3xl bg-slate-900/50 border border-slate-800/80 overflow-hidden">
                  <div className="px-6 py-4 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      Archive &amp; Lab Notes Index ({archivePosts.length})
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500">
                      CHRONOLOGICAL LOG
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/70">
                    {archivePosts.map((post) => (
                      <div
                        key={post.id}
                        data-testid={`blog-archive-row-${post.id}`}
                        className="p-5 sm:px-6 hover:bg-slate-800/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div
                          onClick={() => setActivePostId(post.id)}
                          className="space-y-1 cursor-pointer min-w-0 flex-1"
                        >
                          <div className="text-[11px] font-mono text-slate-400">
                            {post.publishedAt} · {post.category.toUpperCase()} ·{' '}
                            {post.author} · {post.readTimeMinutes} MIN READ
                          </div>
                          <h4 className="text-base font-semibold text-white hover:text-indigo-200 transition-colors">
                            {post.title}
                          </h4>
                          <p className="text-xs text-slate-400 line-clamp-1">
                            {post.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenPostInEditor(post.id)}
                            data-testid={`blog-edit-btn-${post.id}`}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-300 border border-slate-800 cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3 text-indigo-400" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivePostId(post.id)}
                            data-testid={`blog-read-btn-${post.id}`}
                            className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-xs font-medium text-indigo-200 cursor-pointer"
                          >
                            Read →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
