import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_FEATURE_REQUESTS,
  INITIAL_USER_FEEDBACK,
  validateAndCreateFeatureRequest,
  validateAndCreateFeedback,
} from './featureRequestsAndFeedback';

test('validateAndCreateFeatureRequest validates required fields and creates new feature request', () => {
  assert.ok(INITIAL_FEATURE_REQUESTS.length >= 3);

  const invalid = validateAndCreateFeatureRequest({
    title: 'Hi',
    area: 'PC Builder',
    priority: 'High Impact',
    description: 'short',
    submittedBy: 'user',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.error);

  const valid = validateAndCreateFeatureRequest({
    title: 'Add BTF Rear-Connector Motherboard Filter',
    area: 'PC Builder',
    priority: 'High Impact',
    description: 'Allow filtering cases and motherboards by back-connect BTF/Project Zero header support.',
    submittedBy: 'v.tshavhungwe',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.item?.title, 'Add BTF Rear-Connector Motherboard Filter');
  assert.equal(valid.item?.upvotes, 1);
  assert.equal(valid.item?.status, 'In Review');
});

test('validateAndCreateFeedback validates rating and message and creates feedback entry', () => {
  assert.ok(INITIAL_USER_FEEDBACK.length >= 2);

  const invalid = validateAndCreateFeedback({
    category: 'Performance & UX',
    rating: 5,
    message: 'too',
    submittedBy: 'v.tshavhungwe',
  });
  assert.equal(invalid.valid, false);

  const valid = validateAndCreateFeedback({
    category: 'UI / Liquid Glass Design',
    rating: 5,
    message: 'Love the Material 3 Liquid Glass cards and the AI benchmark telemetry.',
    submittedBy: 'v.tshavhungwe',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.item?.rating, 5);
  assert.equal(valid.item?.category, 'UI / Liquid Glass Design');
});
