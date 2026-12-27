/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Clip } from './clips.ts';
import { clip } from './fixtures.ts';
import { buildMatrix } from './matrix.ts';
import type { Row } from './summary.ts';

function row(over: Partial<Clip>): Row {
  return {
    clip: clip(over),
    claim: { answer: 'yes' },
    verdict: { outcome: 'not-tested', difference: undefined, shownFrames: 0, expectedFrames: 0 },
  };
}

function video(format: string, size: string, fps: number): Row {
  return row({ name: `${format}-${size}${fps}`, size, fps });
}

test('puts one line per video format and one column per tested size', () => {
  const rows = [
    video('h264-high', '2160p', 60),
    video('h264-high', '360p', 30),
    video('hevc-main', '360p', 30),
  ];
  const matrix = buildMatrix(rows);
  assert.deepEqual(matrix.video.columns, ['360p30', '2160p60']);
  assert.deepEqual(
    matrix.video.lines.map((line) => [line.name, line.cells.map((cell) => cell?.clip.name)]),
    [
      ['h264-high', ['h264-high-360p30', 'h264-high-2160p60']],
      ['hevc-main', ['hevc-main-360p30', undefined]],
    ],
  );
});

test('puts one line per sound format with stereo, 5.1 and 7.1 as columns', () => {
  const sound = (codec: string, layout: string): Row =>
    row({ name: `audio-${codec}-${layout}`, group: 'audio', codec, layout, size: '', fps: 0 });
  const matrix = buildMatrix([
    sound('flac', '7.1'),
    sound('flac', 'stereo'),
    sound('flac', '5.1'),
    sound('mp3', 'stereo'),
  ]);
  assert.deepEqual(matrix.sound.columns, ['stereo', '5.1', '7.1']);
  assert.deepEqual(
    matrix.sound.lines.map((line) => [line.name, line.cells.map((cell) => Boolean(cell))]),
    [
      ['flac', [true, true, true]],
      ['mp3', [true, false, false]],
    ],
  );
});

test('lists containers, old codecs and rare video profiles outside the two tables', () => {
  const matrix = buildMatrix([
    video('h264-422', '1080p', 24),
    row({ name: 'container-mp4', group: 'container', size: '', fps: 0 }),
    row({ name: 'old-vp8', group: 'video-old', size: '', fps: 0 }),
  ]);
  assert.equal(matrix.video.lines.length, 0);
  assert.equal(matrix.sound.lines.length, 0);
  assert.deepEqual(
    matrix.others.map((entry) => entry.clip.name),
    ['h264-422-1080p24', 'container-mp4', 'old-vp8'],
  );
});
