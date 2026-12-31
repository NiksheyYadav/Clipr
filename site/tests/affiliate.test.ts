import { describe, expect, it } from 'vitest';
import { AFFILIATE_DISCLOSURE, hasAffiliateContent, nextStepFor, validateNextStep, type NextStep } from '../src/lib/affiliate';
import { NEXT_STEPS } from '../src/data/next-steps';
import { GUIDES } from '../src/data/guides';

const ok: NextStep = { title: 'Need a bigger drive?', text: 'Store your clips safely.', href: 'https://shop.example.net/drive', cta: 'See the drive', affiliate: true };

describe('disclosure wording', () => {
  it('says plainly that links may earn a commission at no extra cost', () => {
    expect(AFFILIATE_DISCLOSURE).toMatch(/affiliate/i); expect(AFFILIATE_DISCLOSURE).toMatch(/commission/i); expect(AFFILIATE_DISCLOSURE).toMatch(/no extra cost/i);
  });
});

describe('validateNextStep', () => {
  it('accepts a complete affiliate entry', () => expect(validateNextStep(ok)).toEqual([]));
  it.each([
    [{ ...ok, href: 'http://shop.example.net/x' }, /https/],
    [{ ...ok, href: 'javascript:alert(1)' }, /https/],
    [{ ...ok, href: '/guides/' }, /https/],       // an affiliate link must leave the site over https
    [{ ...ok, title: '  ' }, /title/],
    [{ ...ok, text: '' }, /text/],
    [{ ...ok, cta: '' }, /cta|button/i],
  ])('rejects %j', (step, re) => expect(validateNextStep(step as NextStep).join(' ')).toMatch(re));
  it('lets a non-affiliate suggestion link to a page on this site', () => expect(validateNextStep({ ...ok, affiliate: false, href: '/compress-video/' })).toEqual([]));
  it('still refuses protocol-relative or script links for non-affiliate entries', () => {
    expect(validateNextStep({ ...ok, affiliate: false, href: '//evil.example/x' }).length).toBeGreaterThan(0);
    expect(validateNextStep({ ...ok, affiliate: false, href: 'javascript:alert(1)' }).length).toBeGreaterThan(0);
  });
});

describe('nextStepFor', () => {
  it('returns nothing when the tool has no entry', () => expect(nextStepFor('trim-video', {})).toBeNull());
  it('returns a valid entry', () => expect(nextStepFor('trim-video', { 'trim-video': ok })).toEqual(ok));
  it('never returns an invalid entry (it would render a bad link)', () => expect(nextStepFor('trim-video', { 'trim-video': { ...ok, href: 'http://x.example' } })).toBeNull());
});

describe('hasAffiliateContent', () => {
  it('is false when nothing is flagged', () => expect(hasAffiliateContent([{ affiliate: false }, {}], {})).toBe(false));
  it('is true for a flagged guide or an affiliate next step', () => {
    expect(hasAffiliateContent([{ affiliate: true }], {})).toBe(true);
    expect(hasAffiliateContent([], { 'trim-video': ok })).toBe(true);
    expect(hasAffiliateContent([], { 'trim-video': { ...ok, affiliate: false } })).toBe(false);
  });
});

describe('what actually ships', () => {
  it('every configured next step is valid', () => {
    for (const [tool, step] of Object.entries(NEXT_STEPS)) expect(validateNextStep(step!), tool).toEqual([]);
  });
  it('a guide that contains sponsored links must be flagged affiliate so the disclosure shows', () => {
    for (const g of GUIDES) if (/rel="[^"]*sponsored/.test(g.body)) expect(g.affiliate, g.slug).toBe(true);
  });
  it('no guide links to anything off-site without https', () => {
    for (const g of GUIDES) for (const m of g.body.matchAll(/href="(http:[^"]*)"/g)) expect.soft(m[1], g.slug).toBeUndefined();
  });
});
