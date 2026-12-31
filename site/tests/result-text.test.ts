import { describe, expect, it } from 'vitest';
import { resultText } from '../src/lib/result-text';

describe('resultText: compress to target size (decimal MB, like the target itself)', () => {
  const t = (before: number, after: number, targetMB = '25') => resultText('compress-to-size', before, after, { targetMB });
  it('shows decimal MB and no warning when the result is under the target', () => {
    const r = t(40e6, 24.2e6);
    expect(r).toContain('40.0 MB'); expect(r).toContain('24.2 MB'); expect(r).toContain('target was 25 MB'); expect(r).not.toMatch(/over/);
  });
  it('says "a little over" only when the number shown really is over the target', () => {
    const r = t(40e6, 25.4e6);
    expect(r).toContain('25.4 MB'); expect(r).toMatch(/a little over/);
  });
  it('an original just under the target (24.9 of 25 MB) is described as already under it, in the same unit', () => {
    const r = t(24.9e6, 20e6);
    expect(r).toContain('24.9 MB'); expect(r).toMatch(/already under/);
  });
  it('explains a result far below the target', () => expect(t(90e6, 10e6)).toMatch(/well under/));
  it('keeps small files readable in KB', () => expect(t(62_000, 62_000)).toMatch(/\d+ KB/));
});

describe('resultText: the other tools', () => {
  it('compress video reports the percentage saved, or that it was already small', () => {
    expect(resultText('compress-video', 100 * 1048576, 40 * 1048576, {})).toMatch(/60% smaller/);
    expect(resultText('compress-video', 5 * 1048576, 6 * 1048576, {})).toMatch(/already well compressed/);
  });
  it('everything else just says the file is ready', () => expect(resultText('trim-video', 1, 3 * 1048576, {})).toBe('Done! Your file is ready (3.0 MB).'));
});
