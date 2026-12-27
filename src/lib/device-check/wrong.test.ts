/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Clip } from './clips.ts';
import { clip, translate } from './fixtures.ts';
import type { Row } from './summary.ts';
import type { Difference } from './verdict.ts';
import { wrongSentences } from './wrong.ts';

function row(over: Partial<Clip>, difference: Difference | undefined, shownFrames = 90): Row {
  return {
    clip: clip(over),
    claim: { answer: 'yes', smooth: true },
    verdict: { outcome: 'stutters', difference, shownFrames, expectedFrames: 180 },
  };
}

function av1(format: string, size: string): Row {
  const over = { name: `${format}-${size}60`, codec: 'av1', size, fps: 60 };
  return row(over, 'smooth-stutters');
}

test('writes one sentence for the sizes and formats that differ the same way', () => {
  const rows = [
    av1('av1-8bit', '1440p'),
    av1('av1-8bit', '2160p'),
    av1('av1-10bit', '1440p'),
    av1('av1-10bit', '2160p'),
  ];
  assert.deepEqual(wrongSentences(rows, translate), [
    'AV1 8-bit and AV1 10-bit at 1440p at 60 fps and 4K at 60 fps: the browser says smooth, ' +
      'but only about half of the frames were shown.',
  ]);
});

test('names the sound layouts that are silent', () => {
  const sound = (layout: string): Row =>
    row(
      { name: `audio-ac3-${layout}`, group: 'audio', codec: 'ac3', layout, size: '', fps: 0 },
      'yes-silent',
    );
  assert.deepEqual(wrongSentences([sound('stereo'), sound('5.1')], translate), [
    'AC-3 sound in stereo and 5.1: the browser says yes, but there is no sound.',
  ]);
});

test('names the sizes where the browser was too careful', () => {
  const over = { name: 'av1-8bit-1440p60', codec: 'av1', size: '1440p', fps: 60 };
  assert.deepEqual(wrongSentences([row(over, 'unsmooth-plays')], translate), [
    'AV1 8-bit at 1440p at 60 fps: the browser says it stutters, but it plays smoothly.',
  ]);
});

test('says nothing about a row where the browser was right', () => {
  assert.deepEqual(wrongSentences([row({}, undefined)], translate), []);
});
