import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefaultPublicCmsData } from '../data/defaultCmsState';
import {
  buildCommandSearchIndex,
  computeCmsHealthChecks,
  estimateReadTime,
  evaluateSeoLengths,
  filterCommandSearch,
  formatFileSize,
  validateBackupPayload,
} from './cmsAnalytics';

test('estimateReadTime computes reasonable reading times from word count', () => {
  assert.equal(estimateReadTime([]), '1 min read');
  const words420 = Array.from({ length: 420 }, () => 'management').join(' ');
  assert.equal(estimateReadTime([words420]), '2 min read');
  const words630 = Array.from({ length: 630 }, () => 'strategy').join(' ');
  assert.equal(estimateReadTime([words630], 'Short intro text'), '3 min read');
});

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(undefined), '—');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});

test('evaluateSeoLengths distinguishes empty, short, optimal, and long tags', () => {
  const empty = evaluateSeoLengths('', '');
  assert.equal(empty.titleStatus, 'empty');
  assert.equal(empty.descriptionStatus, 'empty');

  const optimal = evaluateSeoLengths(
    '360 Management | Multi-Sector Business Solutions',
    '360 Management delivers corporate finance, HR recruitment, digital transformation, and brand production services across Sri Lanka and global markets.'
  );
  assert.equal(optimal.titleStatus, 'optimal');
  assert.equal(optimal.descriptionStatus, 'optimal');

  const long = evaluateSeoLengths(
    'This is an overly long SEO meta title that exceeds sixty characters easily',
    'A'.repeat(175)
  );
  assert.equal(long.titleStatus, 'long');
  assert.equal(long.descriptionStatus, 'long');
});

test('computeCmsHealthChecks reports pending enquiries and missing client logos accurately', () => {
  const cms = buildDefaultPublicCmsData();
  const checks = computeCmsHealthChecks(cms, [
    {
      id: 'enq-1',
      referenceId: 'ENQ-001',
      fullName: 'Kasun Perera',
      companyName: 'Lanka Corp',
      corporateEmail: 'kasun@lankacorp.lk',
      phoneNumber: '+94771234567',
      interestedService: 'Corporate Finance',
      message: 'Need advisory support for Q3 expansion.',
      status: 'new',
      notes: '',
      source: 'web',
      submittedAtIso: '2026-01-01T00:00:00.000Z',
      updatedAtIso: '2026-01-01T00:00:00.000Z',
    },
  ]);

  assert.ok(checks.some((c) => c.id === 'pending-enquiries' && c.severity === 'critical'));

  // When everything is filled and no new enquiries exist, returns the single healthy check
  const completeCms = {
    ...cms,
    settings: {
      ...cms.settings,
      seoIntegration: {
        ...cms.settings.seoIntegration,
        googleSiteVerification: 'verified-token-123',
      },
    },
    clients: cms.clients.map((c) => ({ ...c, logoUrl: '/assets/logo/360_-_Black_0864b7c2.png' })),
    brands: cms.brands.map((b) => ({
      ...b,
      seo: { metaTitle: `${b.name} | 360 Management`, metaDescription: 'Complete brand overview.' },
    })),
    news: cms.news.map((n) => ({ ...n, isPublished: true })),
    pageSeo: cms.pageSeo.map((p) => ({
      ...p,
      metaTitle: p.metaTitle || `${p.pageLabel} | 360`,
      metaDescription: p.metaDescription || 'Complete page meta description.',
    })),
  };
  const healthy = computeCmsHealthChecks(completeCms, []);
  assert.equal(healthy.length, 1);
  assert.equal(healthy[0].id, 'all-healthy');
  assert.equal(healthy[0].severity, 'good');
});

test('command search indexes portals and records and filters accurately', () => {
  const cms = buildDefaultPublicCmsData();
  const index = buildCommandSearchIndex({ cms, enquiries: [], media: [] });
  assert.ok(index.length >= 10 + cms.brands.length);

  const brandResults = filterCommandSearch(index, 'rewave');
  assert.ok(brandResults.some((item) => item.kind === 'brand' && item.title.toLowerCase().includes('rewave')));

  const seoResults = filterCommandSearch(index, 'sitemap');
  assert.ok(seoResults.some((item) => item.id === 'page-seo'));
});

test('validateBackupPayload rejects malformed JSON and accepts valid backup snapshots', () => {
  const invalid = validateBackupPayload('not-an-object');
  assert.equal(invalid.ok, false);

  const missingSettings = validateBackupPayload({ cms: { brands: [] } });
  assert.equal(missingSettings.ok, false);

  const badArray = validateBackupPayload({ cms: { settings: {}, brands: 'wrong' } });
  assert.equal(badArray.ok, false);

  const cms = buildDefaultPublicCmsData();
  const valid = validateBackupPayload({
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    cms,
    users: [{ email: 'attacker@evil.com', passwordHash: 'injected' }],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.ok(valid.cms.settings);
    assert.equal('users' in valid.cms, false);
  }
});
