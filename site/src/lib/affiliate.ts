// Affiliate preparation. Nothing here shows a link by itself: guides opt in with `affiliate: true`,
// and tool pages show a "next step" only when src/data/next-steps.ts has a valid entry for that tool.
import type { ToolId } from './tools';

export interface NextStep { title: string; text: string; href: string; cta: string; affiliate: boolean }

/** One sentence, shown above the first link of a flagged guide and next to every affiliate next step. */
export const AFFILIATE_DISCLOSURE = 'This page may contain affiliate links. If you buy through one, we may earn a commission at no extra cost to you. It does not change what we recommend.';

/** Problems that would make an entry unsafe or unclear to show. Empty list = fine. */
export function validateNextStep(s: NextStep): string[] {
  const problems: string[] = [];
  if (!s.title?.trim()) problems.push('title is empty');
  if (!s.text?.trim()) problems.push('text is empty');
  if (!s.cta?.trim()) problems.push('cta (the button text) is empty');
  const href = s.href ?? '';
  const https = /^https:\/\/\S+$/.test(href);
  const onSite = /^\/(?!\/)\S*$/.test(href);
  if (s.affiliate ? !https : !(https || onSite)) problems.push(s.affiliate ? 'an affiliate link must be an https:// address' : 'href must be https:// or a path on this site');
  return problems;
}

/** The entry to show for a tool, or null. An invalid entry is never shown. */
export function nextStepFor(tool: ToolId, steps: Partial<Record<ToolId, NextStep>>): NextStep | null {
  const s = steps[tool];
  return s && validateNextStep(s).length === 0 ? s : null;
}

/** True when any guide or next step is an affiliate one: the privacy page then explains affiliate links. */
export function hasAffiliateContent(guides: { affiliate?: boolean }[], steps: Partial<Record<string, NextStep>>): boolean {
  return guides.some((g) => g.affiliate === true) || Object.values(steps).some((s) => s?.affiliate === true);
}
