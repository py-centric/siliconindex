import React, { useState, useEffect } from 'react';
import {
  BlogCategory,
  BlogPost,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import {
  BLOG_CATEGORIES,
  estimateReadTimeMinutes,
  extractPlainExcerpt,
  generateBuildMarkdownSnippet,
  validateBlogPostInput,
} from '../utils/blog';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  FileText,
  Plus,
  Save,
  Eye,
  Code2,
  Columns,
  Cpu,
  Heading2,
  Bold,
  Quote,
  Terminal,
  List,
  CheckCircle2,
  ArrowLeft,
  Trash2,
  BookOpen,
} from 'lucide-react';

export interface SaveWorkspaceBlogPostInput {
  id?: string;
  title: string;
  subtitle: string;
  category: BlogCategory;
  author: string;
  authorRole: string;
  coverImage: string;
  markdownContent: string;
  pullQuote?: string;
  tags: string[];
  featured?: boolean;
  relatedProductId?: string;
}

interface BlogEditorViewProps {
  posts: BlogPost[];
  products: HardwareProduct[];
  activeBuild: PcBuildSelection;
  region: RegionCode;
  initialPostId?: string | null;
  onSavePost: (input: SaveWorkspaceBlogPostInput) => BlogPost;
  onDeletePost?: (postId: string) => void;
  onOpenInReader: (postId: string) => void;
  onBackToFeed: () => void;
}

const COVER_PRESETS = [
  {
    label: 'Liquid-Cooled GPU Test Bench',
    url: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=1400&q=85',
  },
  {
    label: 'Silicon Die & Circuitry Macro',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85',
  },
  {
    label: 'Custom Workstation Build',
    url: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=1400&q=85',
  },
  {
    label: 'Motherboard VRM & Heatsink',
    url: 'https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=1400&q=85',
  },
];

const DEFAULT_NEW_MARKDOWN = `## Build Architecture & Component Selection

Document your component choices, BIOS tuning parameters, and thermal observations using standard **Markdown** formatting.

| Component Slot | Selected Hardware | Notes |
| --- | --- | --- |
| Processor | AMD Ryzen 7 9800X3D | PBO2 All-Core -25 CO |
| Graphics Card | RTX 5080 / 5090 | Undervolted curve @ 925mV |

> "Consistent frame-time delivery and low VRM ripple matter more than synthetic peak clock speeds."

### Thermal & Acoustic Telemetry
- Ambient room temperature: \`22.0°C\`
- Peak loop delta under 4K stress test: \`11.4°C\`
- Sustained 12VHPWR rail voltage: \`12.08V\``;

export const BlogEditorView: React.FC<BlogEditorViewProps> = ({
  posts,
  products,
  activeBuild,
  region,
  initialPostId,
  onSavePost,
  onDeletePost,
  onOpenInReader,
  onBackToFeed,
}) => {
  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    initialPostId || null
  );
  const [editorMode, setEditorMode] = useState<'split' | 'write' | 'preview'>(
    'split'
  );

  // Form fields
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<BlogCategory>('Overclocking');
  const [author, setAuthor] = useState('Enthusiast Builder');
  const [authorRole, setAuthorRole] = useState('SiliconIndex Power User');
  const [coverImage, setCoverImage] = useState(COVER_PRESETS[0].url);
  const [relatedProductId, setRelatedProductId] = useState('');
  const [pullQuote, setPullQuote] = useState('');
  const [tagsInput, setTagsInput] = useState('Build Log, AM5, Overclocking');
  const [markdownContent, setMarkdownContent] = useState(DEFAULT_NEW_MARKDOWN);
  const [featured, setFeatured] = useState(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Load selected post into editor whenever selectedPostId or initialPostId changes
  const loadPostIntoForm = (post: BlogPost) => {
    setSelectedPostId(post.id);
    setTitle(post.title);
    setSubtitle(post.subtitle);
    setCategory(post.category);
    setAuthor(post.author);
    setAuthorRole(post.authorRole);
    setCoverImage(post.coverImage || COVER_PRESETS[0].url);
    setRelatedProductId(post.relatedProductId || post.relatedProductIds?.[0] || '');
    setPullQuote(post.pullQuote || '');
    setTagsInput((post.tags ?? [post.category, 'Build Log']).join(', '));
    setMarkdownContent(
      post.markdownContent ||
        post.body.map((p) => `${p}`).join('\n\n')
    );
    setFeatured(Boolean(post.featured));
    setErrorMsg(null);
    setSaveNotice(null);
  };

  const resetToNewPost = () => {
    setSelectedPostId(null);
    setTitle('');
    setSubtitle('');
    setCategory('Overclocking');
    setAuthor('Enthusiast Builder');
    setAuthorRole('SiliconIndex Power User');
    setCoverImage(COVER_PRESETS[0].url);
    setRelatedProductId('');
    setPullQuote('');
    setTagsInput('Build Log, Custom Loop, Telemetry');
    setMarkdownContent(DEFAULT_NEW_MARKDOWN);
    setFeatured(true);
    setErrorMsg(null);
    setSaveNotice(null);
  };

  useEffect(() => {
    if (initialPostId && initialPostId !== selectedPostId) {
      const match = posts.find((p) => p.id === initialPostId);
      if (match) {
        loadPostIntoForm(match);
      }
    }
  }, [initialPostId, selectedPostId, posts]);

  const appendMarkdownSnippet = (snippet: string) => {
    setMarkdownContent((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed}\n\n${snippet}` : snippet;
    });
    setSaveNotice(null);
  };

  const handleInsertBuildMarkdown = () => {
    const buildSnippet = generateBuildMarkdownSnippet(
      activeBuild,
      products,
      region
    );
    appendMarkdownSnippet(buildSnippet);
    setSaveNotice('Inserted active PC Builder specification table into Markdown.');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateBlogPostInput({
      title,
      subtitle,
      category,
      author,
      bodyText: markdownContent,
    });
    if (validationError) {
      setErrorMsg(validationError);
      setSaveNotice(null);
      return;
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const saved = onSavePost({
      id: selectedPostId || undefined,
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      author: author.trim(),
      authorRole: authorRole.trim() || 'SiliconIndex Contributor',
      coverImage,
      markdownContent: markdownContent.trim(),
      pullQuote: pullQuote.trim() || undefined,
      tags: parsedTags.length > 0 ? parsedTags : [category, 'Build Log'],
      featured,
      relatedProductId: relatedProductId || undefined,
    });

    setSelectedPostId(saved.id);
    setErrorMsg(null);
    setSaveNotice(
      `Saved "${saved.title}" to local workspace state (${saved.readTimeMinutes} min read).`
    );
  };

  const estimatedMinutes = estimateReadTimeMinutes(markdownContent);
  const wordCount = markdownContent
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return (
    <div className="space-y-6" data-testid="blog-editor-view">
      {/* Top Action Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToFeed}
            data-testid="editor-back-to-feed-btn"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" />
            Back to Blog Feed
          </button>

          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-indigo-400">
              MARKDOWN WORKSPACE STUDIO
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {selectedPostId
                ? `Editing: ${title || 'Untitled Post'}`
                : 'New Hardware Build Log & Markdown Dispatch'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Split / Write / Preview Segmented Switcher */}
          <div className="inline-flex rounded-xl bg-slate-950/90 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setEditorMode('split')}
              data-testid="editor-mode-split"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                editorMode === 'split'
                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              Split View
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('write')}
              data-testid="editor-mode-write"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                editorMode === 'write'
                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('preview')}
              data-testid="editor-mode-preview"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                editorMode === 'preview'
                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Live Preview
            </button>
          </div>

          {selectedPostId && (
            <button
              type="button"
              onClick={() => onOpenInReader(selectedPostId)}
              data-testid="editor-open-reader-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              View in Reader
            </button>
          )}
        </div>
      </div>

      {/* Main 12-Col Layout: Left Workspace Saved Posts Drawer (3 cols) + Right Markdown Studio (9 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Workspace Posts Sidebar (3 cols) */}
        <aside className="lg:col-span-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800/90 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 font-semibold">
                Workspace Posts ({posts.length})
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Stored locally in workspace state
              </p>
            </div>
            <button
              type="button"
              onClick={resetToNewPost}
              data-testid="editor-new-post-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Post
            </button>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {posts.map((post) => {
              const isSelected = selectedPostId === post.id;
              return (
                <div
                  key={post.id}
                  onClick={() => loadPostIntoForm(post)}
                  data-testid={`editor-select-post-${post.id}`}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-500/15 border-indigo-500/50 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                    <span>{post.category.toUpperCase()}</span>
                    {post.isUserAuthored ? (
                      <span className="text-emerald-400">AUTHORED</span>
                    ) : (
                      <span>EDITORIAL</span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-white mt-1 line-clamp-2 leading-snug">
                    {post.title}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1.5 flex items-center justify-between">
                    <span>{post.updatedAt || post.publishedAt}</span>
                    <span>{post.readTimeMinutes}m</span>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Markdown Editor & Preview Form (9 cols) */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-9 space-y-5"
          data-testid="blog-editor-form"
        >
          {errorMsg && (
            <div
              className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 font-medium"
              data-testid="blog-editor-error"
            >
              {errorMsg}
            </div>
          )}

          {saveNotice && (
            <div
              className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 font-medium flex flex-wrap items-center justify-between gap-3"
              data-testid="blog-editor-save-notice"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{saveNotice}</span>
              </div>
              {selectedPostId && (
                <button
                  type="button"
                  onClick={() => onOpenInReader(selectedPostId)}
                  data-testid="notice-open-reader-btn"
                  className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-500/40 font-mono text-[11px] cursor-pointer"
                >
                  Read Saved Article →
                </button>
              )}
            </div>
          )}

          {/* Post Metadata Grid */}
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/90 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label
                  htmlFor="blog-title-input"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Headline *
                </label>
                <input
                  id="blog-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Undervolting RTX 5090 on AM5: 450W Sweet Spot & Frame-Time Telemetry"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="blog-category-select"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Editorial Category *
                </label>
                <select
                  id="blog-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BlogCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  {BLOG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="blog-subtitle-input"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Deck / Subtitle *
              </label>
              <input
                id="blog-subtitle-input"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="One-sentence summary of your build methodology, thermal curves, or pricing analysis..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="blog-author-input"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Author Byline *
                </label>
                <input
                  id="blog-author-input"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="blog-cover-select"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Cover Photography
                </label>
                <select
                  id="blog-cover-select"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {COVER_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="blog-related-product"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Benchmarked Hardware SKU
                </label>
                <select
                  id="blog-related-product"
                  value={relatedProductId}
                  onChange={(e) => setRelatedProductId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">None linked</option>
                  {products.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name} ({prod.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="blog-tags-input"
                  className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5"
                >
                  Tags (comma-separated)
                </label>
                <input
                  id="blog-tags-input"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="AM5, RTX 5090, Build Log"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Markdown Formatting Toolbar + Editor/Preview Panes */}
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/90 overflow-hidden">
            {/* Formatting Toolbar */}
            <div className="px-4 py-2.5 bg-slate-950/80 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    appendMarkdownSnippet('## Section Heading')
                  }
                  title="Insert H2 Heading"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs cursor-pointer"
                >
                  <Heading2 className="w-3.5 h-3.5 text-indigo-400" />
                  H2
                </button>
                <button
                  type="button"
                  onClick={() =>
                    appendMarkdownSnippet('**Key Telemetry Observation:** ')
                  }
                  title="Insert Bold Emphasis"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs cursor-pointer"
                >
                  <Bold className="w-3.5 h-3.5 text-indigo-400" />
                  Bold
                </button>
                <button
                  type="button"
                  onClick={() =>
                    appendMarkdownSnippet(
                      '> "Highlight your primary thermal or frame-time takeaway here."'
                    )
                  }
                  title="Insert Pull Quote"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs cursor-pointer"
                >
                  <Quote className="w-3.5 h-3.5 text-indigo-400" />
                  Quote
                </button>
                <button
                  type="button"
                  onClick={() =>
                    appendMarkdownSnippet(
                      '- Sustained clock: `2,940 MHz`\n- Peak junction temp: `64.2°C`'
                    )
                  }
                  title="Insert Bullet List"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs cursor-pointer"
                >
                  <List className="w-3.5 h-3.5 text-indigo-400" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() =>
                    appendMarkdownSnippet(
                      '```telemetry\nPBO2_CURVE = -25 ALL_CORE\nVSOC_RAIL  = 1.185V\n1PCT_LOW   = 158.4 FPS\n```'
                    )
                  }
                  title="Insert Telemetry Code Block"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                  Telemetry Block
                </button>

                <button
                  type="button"
                  onClick={handleInsertBuildMarkdown}
                  data-testid="editor-insert-build-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                  Insert Active PC Build Markdown
                </button>
              </div>

              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                {wordCount} words · ~{estimatedMinutes} min read
              </div>
            </div>

            {/* Editor & Live Preview Grid */}
            <div
              className={`grid ${
                editorMode === 'split'
                  ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90'
                  : 'grid-cols-1'
              }`}
            >
              {(editorMode === 'split' || editorMode === 'write') && (
                <div className="p-4 bg-slate-950/60">
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="blog-markdown-input"
                      className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      Markdown Source (* supports ## headings, | tables |, &gt; quotes, ``` code)
                    </label>
                  </div>
                  <textarea
                    id="blog-markdown-input"
                    data-testid="blog-markdown-textarea"
                    rows={16}
                    value={markdownContent}
                    onChange={(e) => setMarkdownContent(e.target.value)}
                    placeholder="Write your hardware build log in Markdown..."
                    className="w-full p-3.5 rounded-xl bg-slate-950 border border-slate-800/90 text-xs sm:text-sm font-mono text-slate-100 leading-relaxed focus:outline-none focus:border-indigo-500 resize-y min-h-[360px]"
                  />
                </div>
              )}

              {(editorMode === 'split' || editorMode === 'preview') && (
                <div
                  className="p-5 bg-slate-950/30 max-h-[560px] overflow-y-auto"
                  data-testid="blog-editor-live-preview"
                >
                  <div className="text-[11px] font-mono uppercase tracking-wider text-indigo-300 mb-3 pb-2 border-b border-slate-800/80 flex items-center justify-between">
                    <span>LIVE MARKDOWN PREVIEW</span>
                    <span className="text-slate-500">
                      {extractPlainExcerpt(markdownContent, 48)}
                    </span>
                  </div>
                  <MarkdownRenderer markdown={markdownContent} />
                </div>
              )}
            </div>
          </div>

          {/* Bottom Save / Actions Bar */}
          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
              />
              <span>Pin to Featured Blog Carousel</span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              {selectedPostId && onDeletePost && (
                <button
                  type="button"
                  onClick={() => {
                    onDeletePost(selectedPostId);
                    resetToNewPost();
                  }}
                  data-testid="blog-delete-post-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Post
                </button>
              )}

              <button
                type="submit"
                data-testid="blog-save-workspace-btn"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-semibold text-xs transition-all cursor-pointer shadow-lg shadow-indigo-500/20"
              >
                <Save className="w-4 h-4" />
                {selectedPostId
                  ? 'Update Post in Workspace'
                  : 'Save Post to Workspace'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
