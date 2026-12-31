import type { Job } from './tools';

/**
 * Runs a job's attempts in order until one exits 0. `exec` runs one ffmpeg command line and returns its exit code;
 * `beforeFallback` runs before each fallback (to delete a half-written output).
 * `notes` holds what the user should be told: the planner's note, plus the note of the fallback that finally worked.
 */
export async function runAttempts(job: Job, exec: (args: string[]) => Promise<number>, hooks: { beforeFallback?: () => Promise<void> | void } = {}): Promise<{ code: number; notes: string[] }> {
  let code = await exec(['-y', ...job.args]);
  let winner: { note?: string } | null = null;
  for (const fb of job.fallbacks ?? []) {
    if (code === 0) break;
    await hooks.beforeFallback?.();
    code = await exec(['-y', ...fb.args]);
    if (code === 0) winner = fb;
  }
  const notes = [job.note, winner?.note].filter((n): n is string => Boolean(n));
  return { code, notes };
}
