import type { NextStep } from '../lib/affiliate';
import type { ToolId } from '../lib/tools';

/**
 * Optional "next step" shown under a tool's result (below the Download button, never above it).
 * EMPTY on purpose: no affiliate link is live. To add one later:
 *   'compress-video': { title: '…', text: '…', href: 'https://…', cta: '…', affiliate: true },
 * Affiliate entries are rendered with rel="sponsored" and a visible "Affiliate link" label, and the privacy page
 * gets an "Affiliate links" section automatically.
 */
export const NEXT_STEPS: Partial<Record<ToolId, NextStep>> = {};
