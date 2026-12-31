import type { ToolId } from './tools';

const binary = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
/** Decimal megabytes, the unit the target-size tool counts in (1 MB = 1,000,000 bytes), so the numbers shown and the verdict agree. */
const decimal = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

/** The sentence under the Download button. */
export function resultText(tool: ToolId, before: number, after: number, vals: Record<string, string>): string {
  if (tool === 'compress-video') {
    const saved = before > 0 ? Math.round((1 - after / before) * 100) : 0;
    return saved > 0 ? `Done! ${binary(before)} → ${binary(after)} (${saved}% smaller).` : `Done, but this video was already well compressed (${binary(before)} → ${binary(after)}). Try a stronger level or a lower height.`;
  }
  if (tool === 'compress-to-size') {
    const target = Number(vals.targetMB) * 1_000_000;
    const head = `Done! ${decimal(before)} → ${decimal(after)} (your target was ${vals.targetMB} MB).`;
    if (before <= target) return `${head} Your original was already under that size, so you may not need this.`;
    if (after > target) return `${head} It is a little over: choose a smaller target and try again.`;
    if (after < target * 0.6) return `${head} It came out well under the target because this video did not need more detail.`;
    return head;
  }
  return `Done! Your file is ready (${binary(after)}).`;
}
