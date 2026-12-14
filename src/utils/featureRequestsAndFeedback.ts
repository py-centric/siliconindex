export type FeatureRequestArea =
  | 'PC Builder'
  | 'Hardware Catalogue'
  | 'AI & Benchmarks'
  | 'Pricing & Retailers'
  | 'Warranties & Blog';

export type FeatureRequestPriority =
  | 'Nice-to-Have'
  | 'High Impact'
  | 'Critical Workflow';

export type FeatureRequestStatus =
  | 'Planned'
  | 'In Review'
  | 'Under Consideration';

export interface FeatureRequestItem {
  id: string;
  title: string;
  area: FeatureRequestArea;
  priority: FeatureRequestPriority;
  description: string;
  submittedBy: string;
  createdAt: string;
  upvotes: number;
  status: FeatureRequestStatus;
}

export type FeedbackCategory =
  | 'UI / Liquid Glass Design'
  | 'Data & Spec Accuracy'
  | 'Bug Report'
  | 'Performance & UX';

export interface UserFeedbackItem {
  id: string;
  category: FeedbackCategory;
  rating: number; // 1 to 5
  message: string;
  submittedBy: string;
  createdAt: string;
}

export const INITIAL_FEATURE_REQUESTS: FeatureRequestItem[] = [
  {
    id: 'feat-seed-1',
    title: 'Custom Watercooling Loop Tube & Radiator Pressure Drop Calculator',
    area: 'PC Builder',
    priority: 'High Impact',
    description:
      'Add D5/DDC pump head-pressure curves and hardline/soft-tube fitting counts to validate custom open-loop thermal delta.',
    submittedBy: 'k.lindholm',
    createdAt: '2026-12-03',
    upvotes: 38,
    status: 'Planned',
  },
  {
    id: 'feat-seed-2',
    title: 'Multi-GPU NVLink / PCIe P2P vLLM Tensor Parallelism Estimator',
    area: 'AI & Benchmarks',
    priority: 'High Impact',
    description:
      'Support dual RTX 5090 / 5080 workstation configurations to estimate 70B FP16 and 405B Q4 token generation scaling.',
    submittedBy: 'v.tshavhungwe',
    createdAt: '2026-12-04',
    upvotes: 52,
    status: 'In Review',
  },
  {
    id: 'feat-seed-3',
    title: 'Historical Used / Open-Box Market Floor Overlay in Price Charts',
    area: 'Pricing & Retailers',
    priority: 'Nice-to-Have',
    description:
      'Plot verified Micro Center open-box and eBay completed listing medians alongside new retail landed prices.',
    submittedBy: 'r.chen',
    createdAt: '2026-12-02',
    upvotes: 24,
    status: 'Under Consideration',
  },
];

export const INITIAL_USER_FEEDBACK: UserFeedbackItem[] = [
  {
    id: 'fb-seed-1',
    category: 'UI / Liquid Glass Design',
    rating: 5,
    message:
      'The Doom-Scroll quick feed and concentric Build Health gauge make checking daily GPU deals and ATX 3.1 PSU headroom effortless.',
    submittedBy: 'd.kovacs',
    createdAt: '2026-12-05',
  },
  {
    id: 'fb-seed-2',
    category: 'Data & Spec Accuracy',
    rating: 5,
    message:
      'Millimeter clearance checks caught that the 348mm TUF 5080 would collide inside the 325mm SFF mesh case before I ordered.',
    submittedBy: 's.patel',
    createdAt: '2026-12-04',
  },
];

export interface ValidateFeatureRequestInput {
  title: string;
  area: FeatureRequestArea;
  priority: FeatureRequestPriority;
  description: string;
  submittedBy: string;
}

export function validateAndCreateFeatureRequest(
  input: ValidateFeatureRequestInput,
  todayIso = '2026-12-05'
): { valid: boolean; item?: FeatureRequestItem; error?: string } {
  const title = input.title.trim();
  const description = input.description.trim();
  const submittedBy = input.submittedBy.trim();

  if (title.length < 4) {
    return {
      valid: false,
      error: 'Enter a clear feature title (at least 4 characters).',
    };
  }
  if (description.length < 10) {
    return {
      valid: false,
      error: 'Describe the use case or expected behavior (at least 10 characters).',
    };
  }
  if (!submittedBy) {
    return {
      valid: false,
      error: 'Enter your contributor handle.',
    };
  }

  return {
    valid: true,
    item: {
      id: `feat-${Date.now().toString(36)}`,
      title,
      area: input.area,
      priority: input.priority,
      description,
      submittedBy,
      createdAt: todayIso,
      upvotes: 1,
      status: 'In Review',
    },
  };
}

export interface ValidateFeedbackInput {
  category: FeedbackCategory;
  rating: number;
  message: string;
  submittedBy: string;
}

export function validateAndCreateFeedback(
  input: ValidateFeedbackInput,
  todayIso = '2026-12-05'
): { valid: boolean; item?: UserFeedbackItem; error?: string } {
  const message = input.message.trim();
  const submittedBy = input.submittedBy.trim();
  const rating = Math.round(input.rating);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      valid: false,
      error: 'Select an experience rating between 1 and 5.',
    };
  }
  if (message.length < 8) {
    return {
      valid: false,
      error: 'Please enter a feedback message (at least 8 characters).',
    };
  }
  if (!submittedBy) {
    return {
      valid: false,
      error: 'Enter your contributor handle.',
    };
  }

  return {
    valid: true,
    item: {
      id: `fb-${Date.now().toString(36)}`,
      category: input.category,
      rating,
      message,
      submittedBy,
      createdAt: todayIso,
    },
  };
}
