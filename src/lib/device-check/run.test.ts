/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, measured } from './fixtures.ts';
import { runClips, type RunParts } from './run.ts';
import type { Row } from './summary.ts';
import type { Route } from './verdict.ts';
import type { Way } from './ways.ts';

const clips = [clip({ name: 'first' }), clip({ name: 'second' })];

function parts(over: Partial<RunParts> = {}): RunParts & { done: string[] } {
  const done: string[] = [];
  return {
    ask: () => Promise.resolve({ answer: 'yes' }),
    ways: () => Promise.resolve(['element']),
    play: () => Promise.resolve(measured()),
    visible: () => Promise.resolve(new AbortController().signal),
    started: () => undefined,
    finished: (row) => done.push(row.clip.name),
    done,
    ...over,
  };
}

test('measures every clip in order', async () => {
  const run = parts();
  await runClips(clips, run, new AbortController().signal);
  assert.deepEqual(run.done, ['first', 'second']);
});

test('plays one clip first and throws that result away', async () => {
  const played: string[] = [];
  const run = parts({
    play: (entry) => {
      played.push(entry.name);
      return Promise.resolve(measured());
    },
  });
  await runClips(clips, run, new AbortController().signal);
  assert.deepEqual(played, ['first', 'first', 'second']);
  assert.deepEqual(run.done, ['first', 'second']);
});

async function outcomesFor(brightness: number[]): Promise<string[]> {
  const outcomes: string[] = [];
  const run = parts({
    play: () => Promise.resolve(measured({ brightness: brightness.shift() ?? 0, shown: 90 })),
    finished: (row) => outcomes.push(row.verdict.outcome),
  });
  await runClips(clips, run, new AbortController().signal);
  return outcomes;
}

test('a browser that reads every picture back as black fails no clip for it', async () => {
  assert.deepEqual(await outcomesFor([0, 0, 0]), ['plays', 'plays']);
});

test('a black picture fails a clip when the warm-up picture could be read', async () => {
  assert.deepEqual(await outcomesFor([120, 120, 0]), ['plays', 'fails']);
});

async function outcomesByPeak(plays: [Route, number][]): Promise<string[]> {
  const outcomes: string[] = [];
  const run = parts({
    play: () => {
      const [route, peak] = plays.shift() ?? ['file', 0];
      return Promise.resolve(measured({ route, peak, shown: 90 }));
    },
    finished: (row) => outcomes.push(row.verdict.outcome),
  });
  await runClips(clips, run, new AbortController().signal);
  return outcomes;
}

test('a route where nothing was ever heard calls no clip silent', async () => {
  // The first play of each list is the warm-up.
  const outcomes = await outcomesByPeak([
    ['hls-managed', 0],
    ['hls-managed', 0],
    ['hls-managed', 0],
  ]);
  assert.deepEqual(outcomes, ['sound-untested', 'sound-untested']);
});

test('a silent clip has no sound on a route where sound was heard', async () => {
  const outcomes = await outcomesByPeak([
    ['hls-mse', 0.2],
    ['hls-mse', 0],
    ['file', 0],
  ]);
  assert.deepEqual(outcomes, ['no-sound', 'sound-untested']);
});

test('keeps every raw play of a clip and counts the plays a hidden page spoiled', async () => {
  const hidden = new AbortController();
  const rows: Row[] = [];
  let calls = 0;
  const run = parts({
    visible: () => Promise.resolve(calls === 1 ? hidden.signal : new AbortController().signal),
    play: () => {
      calls += 1;
      if (calls === 2) hidden.abort();
      return Promise.resolve(measured({ shown: 10 }));
    },
    finished: (row) => rows.push(row),
  });
  await runClips(clips.slice(0, 1), run, new AbortController().signal);
  assert.equal(rows[0]?.runs?.length, 2);
  assert.equal(rows[0]?.interrupted, 1);
});

test('plays a clip again when the page was hidden while it ran', async () => {
  const hidden = new AbortController();
  const played: string[] = [];
  let calls = 0;
  const run = parts({
    // The first play is the warm-up; the second is the first measured clip.
    visible: () => Promise.resolve(calls === 1 ? hidden.signal : new AbortController().signal),
    play: (entry) => {
      played.push(entry.name);
      calls += 1;
      if (calls === 2) hidden.abort();
      return Promise.resolve(measured());
    },
  });
  await runClips(clips, run, new AbortController().signal);
  assert.deepEqual(played, ['first', 'first', 'first', 'second']);
  assert.deepEqual(run.done, ['first', 'second']);
});

async function shownRuns(shown: number[]): Promise<Row[]> {
  const rows: Row[] = [];
  const run = parts({
    play: () => Promise.resolve(measured({ shown: shown.shift() ?? 90 })),
    finished: (row) => rows.push(row),
  });
  await runClips([clip()], run, new AbortController().signal);
  return rows;
}

test('plays a stuttering clip once more and keeps the better result', async () => {
  // The first number is the warm-up.
  const [row] = await shownRuns([90, 23, 90]);
  assert.equal(row?.verdict.outcome, 'plays');
  assert.deepEqual(
    row?.attempts?.map((attempt) => [attempt.outcome, attempt.shownFrames]),
    [
      ['stutters', 23],
      ['plays', 90],
    ],
  );
});

test('a clip that stutters twice keeps the run with the most frames', async () => {
  const [row] = await shownRuns([90, 45, 23]);
  assert.equal(row?.verdict.outcome, 'stutters');
  assert.equal(row?.verdict.shownFrames, 45);
  assert.equal(row?.attempts?.length, 2);
});

test('a clip that plays is not played again', async () => {
  const [row] = await shownRuns([90, 90]);
  assert.equal(row?.attempts, undefined);
});

/** A browser with its own HLS: the first number of `native` is the warm-up. */
async function bothRoutes(native: number[]): Promise<{ row: Row | undefined; played: Way[] }> {
  const rows: Row[] = [];
  const played: Way[] = [];
  const run = parts({
    ways: () => Promise.resolve(['element', 'hls.js']),
    play: (_entry, _signal, way) => {
      played.push(way);
      const measurement =
        way === 'element'
          ? measured({ route: 'native-hls', shown: native.shift() ?? 90 })
          : measured({ route: 'hls-managed', speed: 0 });
      return Promise.resolve(measurement);
    },
    finished: (row) => rows.push(row),
  });
  await runClips([clip()], run, new AbortController().signal);
  return { row: rows[0], played };
}

test('plays natively, then through hls.js, and the native play decides', async () => {
  const { row, played } = await bothRoutes([90, 90]);
  assert.deepEqual(played, ['element', 'element', 'hls.js']);
  assert.equal(row?.verdict.outcome, 'plays');
  assert.equal(row?.runs?.length, 1);
  assert.equal(row?.otherRoute?.route, 'hls-managed');
});

test('a stutter is played again natively, and hls.js still plays once', async () => {
  const { row, played } = await bothRoutes([90, 23, 90]);
  assert.deepEqual(played, ['element', 'element', 'element', 'hls.js']);
  assert.equal(row?.runs?.length, 2);
});

test('keeps no result for the clip that Stop cut off', async () => {
  const stop = new AbortController();
  const run = parts({
    play: () => {
      stop.abort();
      return Promise.resolve(measured());
    },
  });
  await runClips(clips, run, stop.signal);
  assert.deepEqual(run.done, []);
});
