import { describe, expect, it } from 'vitest';
import { runAttempts } from '../src/lib/attempts';
import type { Job } from '../src/lib/tools';

const job = (over: Partial<Job> = {}): Job => ({ inputName: 'input.mkv', outputName: 'output.mp4', mime: 'video/mp4', args: ['-i', 'input.mkv', 'A'], ...over });
const fake = (codes: number[]) => { const calls: string[][] = []; return { calls, exec: async (a: string[]) => { calls.push(a); return codes[calls.length - 1] ?? 1; } }; };

describe('runAttempts', () => {
  it('runs the first attempt with -y and stops when it works', async () => {
    const f = fake([0]);
    const r = await runAttempts(job({ fallbacks: [{ args: ['B'] }] }), f.exec);
    expect(r.code).toBe(0); expect(f.calls).toEqual([['-y', '-i', 'input.mkv', 'A']]); expect(r.notes).toEqual([]);
  });
  it('tries each fallback in order, cleaning up before each one, and reports the note of the one that worked', async () => {
    const f = fake([1, 1, 0]); const cleaned: number[] = [];
    const r = await runAttempts(job({ fallbacks: [{ args: ['B'], note: 'second' }, { args: ['C'], note: 'third' }] }), f.exec, { beforeFallback: () => { cleaned.push(f.calls.length); } });
    expect(r.code).toBe(0); expect(f.calls.map((c) => c[c.length - 1])).toEqual(['A', 'B', 'C']); expect(cleaned).toEqual([1, 2]); expect(r.notes).toEqual(['third']);
  });
  it('keeps the planner note, then adds the note of the winning fallback', async () => {
    const r = await runAttempts(job({ note: 'plan', fallbacks: [{ args: ['B'], note: 'fb' }] }), fake([1, 0]).exec);
    expect(r.notes).toEqual(['plan', 'fb']);
  });
  it('a winning fallback without a note adds nothing; a failing job reports the last exit code and no fallback note', async () => {
    expect((await runAttempts(job({ fallbacks: [{ args: ['B'] }] }), fake([1, 0]).exec)).notes).toEqual([]);
    const r = await runAttempts(job({ fallbacks: [{ args: ['B'], note: 'fb' }] }), fake([1, 7]).exec);
    expect(r.code).toBe(7); expect(r.notes).toEqual([]);
  });
});
