/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, measured } from './fixtures.ts';
import { judge } from './verdict.ts';

const yes = { answer: 'yes', smooth: true } as const;
const no = { answer: 'no', smooth: false } as const;

test('a clean run plays and matches a yes', () => {
  const verdict = judge(clip(), yes, measured());
  assert.equal(verdict.outcome, 'plays');
  assert.equal(verdict.difference, undefined);
});

test('a decoder that counts almost no frames is a stutter, not a pass', () => {
  const verdict = judge(clip(), yes, measured({ frames: 3, dropped: 0 }));
  assert.equal(verdict.outcome, 'stutters');
  assert.equal(verdict.difference, 'smooth-stutters');
});

test('many dropped frames are a stutter', () => {
  assert.equal(judge(clip(), yes, measured({ frames: 90, dropped: 42 })).outcome, 'stutters');
});

test('frames that reached the screen count, not a frame counter that lags', () => {
  const verdict = judge(clip(), yes, measured({ frames: 60, dropped: 0, shown: 90 }));
  assert.equal(verdict.outcome, 'plays');
  assert.equal(verdict.shownFrames, 90);
});

test('too few frames on the screen stutter, also when the counter looks full', () => {
  const verdict = judge(clip(), yes, measured({ shown: 40 }));
  assert.equal(verdict.outcome, 'stutters');
  assert.equal(verdict.shownFrames, 40);
});

test('a yes that fails is a difference', () => {
  const verdict = judge(clip(), yes, measured({ error: '3: decode error', speed: 0 }));
  assert.equal(verdict.outcome, 'fails');
  assert.equal(verdict.difference, 'yes-failed');
});

test('a no that works is a difference', () => {
  const verdict = judge(clip(), no, measured());
  assert.equal(verdict.outcome, 'plays');
  assert.equal(verdict.difference, 'no-works');
});

test('a no whose picture plays is a difference, also when the sound could not be heard', () => {
  const verdict = judge(clip(), no, measured({ peak: undefined }));
  assert.equal(verdict.outcome, 'sound-untested');
  assert.equal(verdict.difference, 'no-works');
});

test('a no about a sound codec is not answered by a picture that moves', () => {
  const sound = clip({ group: 'audio', codec: 'ac3' });
  const verdict = judge(sound, no, measured({ peak: undefined }));
  assert.equal(verdict.outcome, 'sound-untested');
  assert.equal(verdict.difference, undefined);
});

test('a warning about stutter is a difference when the clip plays smoothly', () => {
  const careful = { answer: 'yes', smooth: false } as const;
  assert.equal(judge(clip(), careful, measured()).difference, 'unsmooth-plays');
  assert.equal(judge(clip(), careful, measured({ shown: 40 })).difference, undefined);
  assert.equal(judge(clip(), { answer: 'yes' }, measured()).difference, undefined);
});

test('a maybe that fails is not a difference', () => {
  const verdict = judge(clip(), { answer: 'maybe' }, measured({ speed: 0 }));
  assert.equal(verdict.difference, undefined);
});

test('a video clip without a picture does not play', () => {
  assert.equal(judge(clip(), yes, measured({ width: 0 })).outcome, 'fails');
  assert.equal(judge(clip(), yes, measured({ brightness: 0 })).outcome, 'fails');
  assert.equal(judge(clip(), yes, measured({ frames: 0 })).outcome, 'fails');
});

test('a fine picture with silent sound is No sound', () => {
  const sound = clip({ group: 'audio', codec: 'ac3' });
  const verdict = judge(sound, yes, measured({ peak: 0 }));
  assert.equal(verdict.outcome, 'no-sound');
  assert.equal(verdict.difference, 'yes-silent');
});

test('where the sound cannot be heard out, the clip never passes', () => {
  const run = measured({ peak: undefined });
  assert.equal(judge(clip(), yes, run).outcome, 'sound-untested');
});

test('no decoded sound bytes is No sound when there is no analyser', () => {
  const run = measured({ peak: undefined, audioBytes: 0 });
  assert.equal(judge(clip(), yes, run).outcome, 'no-sound');
});

test('a music file is judged on its sound, not on a picture', () => {
  const music = clip({ group: 'container-audio', codec: 'mp3' });
  const run = measured({ width: 0, frames: 0, brightness: null });
  assert.equal(judge(music, yes, run).outcome, 'plays');
});

test('a stutter says how many frames were shown', () => {
  const verdict = judge(clip(), yes, measured({ frames: 90, dropped: 42 }));
  assert.equal(verdict.shownFrames, 48);
  assert.equal(verdict.expectedFrames, 90);
});

test('a browser that cannot count frames is not judged on stutter', () => {
  assert.equal(judge(clip(), yes, measured({ frames: undefined, dropped: 0 })).outcome, 'plays');
});

test('a clip that could not be downloaded is not tested, never "does not play"', () => {
  const verdict = judge(clip(), yes, measured({ error: '2: network', speed: 0, lost: true }));
  assert.equal(verdict.outcome, 'not-tested');
  assert.equal(verdict.difference, undefined);
});

test('a clip that was not measured is not tested', () => {
  const verdict = judge(clip(), yes, undefined);
  assert.equal(verdict.outcome, 'not-tested');
  assert.equal(verdict.difference, undefined);
});
