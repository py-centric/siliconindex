import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateReadTimeMinutes,
  extractPlainExcerpt,
  filterAndSortBlogPosts,
  generateBuildMarkdownSnippet,
  INITIAL_BLOG_POSTS,
  parseBlogParagraphs,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  validateBlogPostInput,
} from './blog';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import { resolveStoreBrand } from './storeBranding';

test('resolveStoreBrand identifies major US, South African, UK, EU, AU, and custom stores', () => {
  assert.equal(resolveStoreBrand('Micro Center').key, 'micro-center');
  assert.equal(resolveStoreBrand('Best Buy').key, 'best-buy');
  assert.equal(resolveStoreBrand('Amazon UK').key, 'amazon');
  assert.equal(resolveStoreBrand('Wootware').key, 'wootware');
  assert.equal(resolveStoreBrand('Evetech').key, 'evetech');
  assert.equal(resolveStoreBrand('Takealot').key, 'takealot');
  assert.equal(resolveStoreBrand('Steam Direct').key, 'steam-direct');

  const custom = resolveStoreBrand('Cape Silicon Studio');
  assert.equal(custom.key, 'custom');
  assert.equal(custom.shortCode, 'CS');
});

test('filterAndSortBlogPosts filters by category, authored status, search, and sorts newest or popular', () => {
  const ocPosts = filterAndSortBlogPosts(INITIAL_BLOG_POSTS, 'Overclocking', '');
  assert.equal(ocPosts.length, 2);

  const authoredPosts = filterAndSortBlogPosts(INITIAL_BLOG_POSTS, 'authored', '');
  assert.equal(authoredPosts.length, 1);
  assert.equal(authoredPosts[0].id, 'blog-build-log-am5-5090');

  const zaSearch = filterAndSortBlogPosts(INITIAL_BLOG_POSTS, 'all', 'Wootware');
  assert.equal(zaSearch.length, 1);
  assert.equal(zaSearch[0].id, 'blog-za-hardware-pricing-2026');

  const popular = filterAndSortBlogPosts(INITIAL_BLOG_POSTS, 'all', '', 'popular');
  assert.ok(popular[0].likes >= popular[1].likes);
});

test('parseMarkdownBlocks and parseInlineMarkdown parse headings, tables, lists, quotes, code, and inline tokens', () => {
  const sampleMd = [
    '## Thermal Testing Methodology',
    '',
    'Testing **Ryzen 9 9950X3D** at `170W` TDP with *Curve Optimizer*.',
    '',
    '> Lowering CCD voltage dropped peak temp by 9C.',
    '',
    '| Part | Clock |',
    '| :--- | :--- |',
    '| CPU | 5.7 GHz |',
    '',
    '- Fan curve at 45%',
    '- Ambient 21C',
    '',
    '```',
    'Score: 2580 pts',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sampleMd);
  assert.equal(blocks[0]?.type, 'heading');
  assert.equal(blocks[1]?.type, 'paragraph');
  assert.equal(blocks[2]?.type, 'blockquote');
  assert.equal(blocks[3]?.type, 'table');
  assert.equal(blocks[4]?.type, 'ul');
  assert.equal(blocks[5]?.type, 'code');

  const inline = parseInlineMarkdown('Testing **Ryzen 9** at `170W` with *PBO*.');
  assert.ok(inline.some((t) => t.type === 'bold' && t.content === 'Ryzen 9'));
  assert.ok(inline.some((t) => t.type === 'code' && t.content === '170W'));
  assert.ok(inline.some((t) => t.type === 'italic' && t.content === 'PBO'));
});

test('generateBuildMarkdownSnippet formats active PC build components into a Markdown table', () => {
  const snippet = generateBuildMarkdownSnippet(
    {
      name: 'AM5 4K Flagship',
      cpuId: 'cpu-ryzen-9-9950x3d',
      gpuId: 'gpu-rtx-5090-fe',
    },
    INITIAL_CATALOGUE,
    'US'
  );
  assert.ok(snippet.includes('### Hardware Build Configuration: AM5 4K Flagship'));
  assert.ok(snippet.includes('AMD Ryzen 9 9950X3D'));
  assert.ok(snippet.includes('NVIDIA GeForce RTX 5090 Founders Edition'));
  assert.ok(snippet.includes('Estimated Build Total'));
});

test('estimateReadTimeMinutes, extractPlainExcerpt, and validateBlogPostInput enforce clean article structure', () => {
  const paras = parseBlogParagraphs('First paragraph.\n\nSecond paragraph with more words.');
  assert.equal(paras.length, 2);
  assert.equal(estimateReadTimeMinutes(paras), 1);
  assert.ok(extractPlainExcerpt('## Heading\n\nClean prose summary here.').includes('Clean prose'));

  assert.notEqual(
    validateBlogPostInput({
      title: 'Short',
      subtitle: 'Too short',
      author: 'alex',
      category: 'Deep Dive',
      bodyText: 'Tiny',
    }),
    null
  );

  assert.equal(
    validateBlogPostInput({
      title: 'Testing DDR5-6400 Timings on Zen 5 Motherboards',
      subtitle: 'Comparing sub-timing stability across four X870E motherboards.',
      author: 'enthusiast.lab',
      category: 'Overclocking',
      bodyText:
        'Running tight primary and secondary timings on AM5 boards consistently improves 1% low framerates in CPU-bound simulations.',
    }),
    null
  );
});
