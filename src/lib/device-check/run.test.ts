/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, measured } from './fixtures.ts';
import { runClips, type RunParts } from './run.ts';

const clips = [clip({ name: 'first' }), clip({ name: 'second' })];

function parts(over: Partial<RunParts> = {}): RunParts & { done: string[] } {
  const done: string[] = [];
  return {
    ask: () => Promise.resolve({ answer: 'yes' }),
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
