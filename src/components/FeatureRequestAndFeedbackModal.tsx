import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  MessageSquarePlus,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  INITIAL_FEATURE_REQUESTS,
  INITIAL_USER_FEEDBACK,
  validateAndCreateFeatureRequest,
  validateAndCreateFeedback,
  type FeatureRequestArea,
  type FeatureRequestItem,
  type FeatureRequestPriority,
  type FeedbackCategory,
  type UserFeedbackItem,
} from '../utils/featureRequestsAndFeedback';

const FEAT_STORAGE_KEY = 'siliconindex_feature_requests_v1';
const FEEDBACK_STORAGE_KEY = 'siliconindex_user_feedback_v1';

function loadFeatureRequests(): FeatureRequestItem[] {
  if (typeof window === 'undefined') return INITIAL_FEATURE_REQUESTS;
  try {
    const raw = localStorage.getItem(FEAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_FEATURE_REQUESTS;
}

function loadUserFeedback(): UserFeedbackItem[] {
  if (typeof window === 'undefined') return INITIAL_USER_FEEDBACK;
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_USER_FEEDBACK;
}

interface FeatureRequestAndFeedbackModalProps {
  initialTab?: 'feature' | 'feedback';
  userHandle: string;
  onClose: () => void;
}

const FEATURE_AREAS: FeatureRequestArea[] = [
  'PC Builder',
  'Hardware Catalogue',
  'AI & Benchmarks',
  'Pricing & Retailers',
  'Warranties & Blog',
];

const FEATURE_PRIORITIES: FeatureRequestPriority[] = [
  'High Impact',
  'Critical Workflow',
  'Nice-to-Have',
];

const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  'UI / Liquid Glass Design',
  'Data & Spec Accuracy',
  'Performance & UX',
  'Bug Report',
];

export function FeatureRequestAndFeedbackModal({
  initialTab = 'feature',
  userHandle,
  onClose,
}: FeatureRequestAndFeedbackModalProps) {
  const [activeTab, setActiveTab] = useState<'feature' | 'feedback'>(initialTab);
  const [featureRequests, setFeatureRequests] = useState<FeatureRequestItem[]>(() =>
    loadFeatureRequests()
  );
  const [feedbackList, setFeedbackList] = useState<UserFeedbackItem[]>(() =>
    loadUserFeedback()
  );

  // Request Feature form state
  const [featTitle, setFeatTitle] = useState('');
  const [featArea, setFeatArea] = useState<FeatureRequestArea>('PC Builder');
  const [featPriority, setFeatPriority] = useState<FeatureRequestPriority>('High Impact');
  const [featDesc, setFeatDesc] = useState('');
  const [featAuthor, setFeatAuthor] = useState(userHandle || 'enthusiast.lab');
  const [featError, setFeatError] = useState<string | null>(null);
  const [featSuccess, setFeatSuccess] = useState<string | null>(null);

  // Provide Feedback form state
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>('UI / Liquid Glass Design');
  const [fbRating, setFbRating] = useState<number>(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbAuthor, setFbAuthor] = useState(userHandle || 'enthusiast.lab');
  const [fbError, setFbError] = useState<string | null>(null);
  const [fbSuccess, setFbSuccess] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FEAT_STORAGE_KEY, JSON.stringify(featureRequests));
    } catch {
      // ignore storage errors
    }
  }, [featureRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(feedbackList));
    } catch {
      // ignore storage errors
    }
  }, [feedbackList]);

  const handleFeatureSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeatError(null);
    setFeatSuccess(null);

    const res = validateAndCreateFeatureRequest({
      title: featTitle,
      area: featArea,
      priority: featPriority,
      description: featDesc,
      submittedBy: featAuthor,
    });

    if (!res.valid || !res.item) {
      setFeatError(res.error ?? 'Invalid feature request.');
      return;
    }

    setFeatureRequests((prev) => [res.item!, ...prev]);
    setFeatTitle('');
    setFeatDesc('');
    setFeatSuccess(`Feature request "${res.item.title}" logged to the community roadmap.`);
  };

  const handleUpvoteFeature = (id: string) => {
    setFeatureRequests((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, upvotes: item.upvotes + 1 } : item
      )
    );
  };

  const handleFeedbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFbError(null);
    setFbSuccess(null);

    const res = validateAndCreateFeedback({
      category: fbCategory,
      rating: fbRating,
      message: fbMessage,
      submittedBy: fbAuthor,
    });

    if (!res.valid || !res.item) {
      setFbError(res.error ?? 'Invalid feedback submission.');
      return;
    }

    setFeedbackList((prev) => [res.item!, ...prev]);
    setFbMessage('');
    setFbSuccess('Thank you! Your feedback has been recorded.');
  };

  return (
    <div
      data-testid="feature-feedback-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Request a Feature and Provide Feedback"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
    >
      <div className="glass-surface relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[28px] border border-slate-200/90 p-6 shadow-2xl dark:border-slate-800/90">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              SiliconIndex Community Roadmap &amp; Experience Lab
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50">
              Request a Feature or Provide Feedback
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Feedback and Feature Request tabs"
              className="inline-flex items-center gap-1 rounded-full bg-slate-200/75 p-1 dark:bg-slate-800/85"
            >
              <button
                type="button"
                role="tab"
                data-testid="tab-request-feature"
                aria-selected={activeTab === 'feature'}
                onClick={() => setActiveTab('feature')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'feature'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Request a Feature ({featureRequests.length})
              </button>
              <button
                type="button"
                role="tab"
                data-testid="tab-provide-feedback"
                aria-selected={activeTab === 'feedback'}
                onClick={() => setActiveTab('feedback')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'feedback'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Provide Feedback ({feedbackList.length})
              </button>
            </div>

            <button
              type="button"
              data-testid="close-feature-feedback-modal"
              onClick={onClose}
              aria-label="Close Feature Request and Feedback modal"
              className="rounded-full p-2 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* TAB 1: Request a Feature Form + Community Feature Roadmap */}
        {activeTab === 'feature' ? (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              data-testid="request-feature-form"
              onSubmit={handleFeatureSubmit}
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white/75 p-5 lg:col-span-6 dark:border-slate-800/80 dark:bg-slate-950/60"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Propose a New SiliconIndex Feature
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Submit hardware calculators, benchmark suites, or workflow tools for the community to upvote.
                </p>
              </div>

              <div>
                <label
                  htmlFor="feat-title-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Feature Title
                </label>
                <input
                  id="feat-title-input"
                  data-testid="feat-title-input"
                  type="text"
                  value={featTitle}
                  onChange={(e) => setFeatTitle(e.target.value)}
                  placeholder="e.g., BTF Back-Connect Motherboard Filter"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="feat-area-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Target Area
                  </label>
                  <select
                    id="feat-area-select"
                    data-testid="feat-area-select"
                    value={featArea}
                    onChange={(e) => setFeatArea(e.target.value as FeatureRequestArea)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {FEATURE_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="feat-priority-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Workflow Impact
                  </label>
                  <select
                    id="feat-priority-select"
                    data-testid="feat-priority-select"
                    value={featPriority}
                    onChange={(e) =>
                      setFeatPriority(e.target.value as FeatureRequestPriority)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {FEATURE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="feat-desc-textarea"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Use Case &amp; Technical Specification
                </label>
                <textarea
                  id="feat-desc-textarea"
                  data-testid="feat-desc-textarea"
                  rows={3}
                  value={featDesc}
                  onChange={(e) => setFeatDesc(e.target.value)}
                  placeholder="Describe what hardware metrics, charts, or interactions this feature should include..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="feat-author-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Contributor Handle
                </label>
                <input
                  id="feat-author-input"
                  type="text"
                  value={featAuthor}
                  onChange={(e) => setFeatAuthor(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {featError && (
                <p
                  data-testid="feat-form-error"
                  role="alert"
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400"
                >
                  {featError}
                </p>
              )}
              {featSuccess && (
                <p
                  data-testid="feat-form-success"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {featSuccess}
                </p>
              )}

              <button
                type="submit"
                data-testid="submit-feature-request-btn"
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Submit Feature Request
              </button>
            </form>

            {/* Community Feature Requests List */}
            <div className="space-y-3 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Community Feature Board ({featureRequests.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Upvote to prioritize
                </span>
              </div>

              <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
                {featureRequests.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`feature-request-card-${item.id}`}
                    className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800/80 dark:bg-slate-950/55"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase">
                        <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-700 dark:text-blue-300">
                          {item.area}
                        </span>
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                          {item.status}
                        </span>
                        <span className="rounded-md bg-slate-200/75 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {item.priority}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleUpvoteFeature(item.id)}
                        aria-label={`Upvote ${item.title}`}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <ThumbsUp className="h-3 w-3" />
                        <span>{item.upvotes}</span>
                      </button>
                    </div>

                    <h4 className="mt-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.description}
                    </p>
                    <div className="mt-2 text-[11px] text-slate-400">
                      Proposed by {item.submittedBy} · {item.createdAt}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: Provide Feedback Form + Recent Community Feedback */
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              data-testid="provide-feedback-form"
              onSubmit={handleFeedbackSubmit}
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white/75 p-5 lg:col-span-6 dark:border-slate-800/80 dark:bg-slate-950/60"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Share Your Experience &amp; Feedback
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Let us know how the Material 3 Liquid Glass interface, hardware specs, or PC Builder tools are working for you.
                </p>
              </div>

              <div>
                <label
                  htmlFor="fb-category-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Feedback Category
                </label>
                <select
                  id="fb-category-select"
                  data-testid="fb-category-select"
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {FEEDBACK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Overall Experience Rating ({fbRating} / 5)
                </span>
                <div
                  role="group"
                  aria-label="Experience rating 1 to 5 stars"
                  className="mt-1.5 flex items-center gap-2"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      data-testid={`fb-rating-star-${star}`}
                      aria-pressed={fbRating === star}
                      aria-label={`Rate ${star} out of 5 stars`}
                      onClick={() => setFbRating(star)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                         star <= fbRating
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          star <= fbRating ? 'fill-amber-500 text-amber-500' : ''
                        }`}
                      />
                      {star}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="fb-message-textarea"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Your Feedback
                </label>
                <textarea
                  id="fb-message-textarea"
                  data-testid="fb-message-textarea"
                  rows={3}
                  value={fbMessage}
                  onChange={(e) => setFbMessage(e.target.value)}
                  placeholder="Share what you like, any spec discrepancies, or UX improvements..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="fb-author-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Contributor Handle
                </label>
                <input
                  id="fb-author-input"
                  type="text"
                  value={fbAuthor}
                  onChange={(e) => setFbAuthor(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              {fbError && (
                <p
                  data-testid="fb-form-error"
                  role="alert"
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400"
                >
                  {fbError}
                </p>
              )}
              {fbSuccess && (
                <p
                  data-testid="fb-form-success"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {fbSuccess}
                </p>
              )}

              <button
                type="submit"
                data-testid="submit-feedback-btn"
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Submit Feedback
              </button>
            </form>

            {/* Recent Community Feedback Stream */}
            <div className="space-y-3 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Recent Community Feedback ({feedbackList.length})
                </h3>
                <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Avg{' '}
                  {(
                    feedbackList.reduce((acc, f) => acc + f.rating, 0) /
                    Math.max(1, feedbackList.length)
                  ).toFixed(1)}{' '}
                  ★
                </span>
              </div>

              <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
                {feedbackList.map((fb) => (
                  <div
                    key={fb.id}
                    data-testid={`feedback-card-${fb.id}`}
                    className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800/80 dark:bg-slate-950/55"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                        {fb.category}
                      </span>
                      <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                        {'★'.repeat(fb.rating)}
                        {'☆'.repeat(Math.max(0, 5 - fb.rating))}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      &ldquo;{fb.message}&rdquo;
                    </p>
                    <div className="mt-2 text-[11px] text-slate-400">
                      - {fb.submittedBy} · {fb.createdAt}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
