/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readClips, selectClips, type Clip } from './clips.ts';
import { clip } from './fixtures.ts';
import { summarize, type Row } from './summary.ts';

function row(over: Partial<Clip>, outcome: Row['verdict']['outcome']): Row {
  return {
    clip: clip(over),
    claim: { answer: 'yes' },
    verdict: { outcome, difference: undefined, shownFrames: 0, expectedFrames: 0 },
  };
}

test('names the codecs that play up to the highest size and rate that played', () => {
  const rows = [
    row({ codec: 'h264', size: '1080p', fps: 24 }, 'plays'),
    row({ codec: 'h264', size: '2160p', fps: 60 }, 'plays'),
    row({ codec: 'hevc', size: '2160p', fps: 60 }, 'plays'),
    row({ codec: 'vp9', size: '2160p', fps: 60 }, 'fails'),
    row({ codec: 'vp9', size: '360p', fps: 30 }, 'fails'),
  ];
  assert.deepEqual(summarize(rows).codecs, [{ codecs: ['H.264', 'HEVC'], size: '4K', fps: 60 }]);
  assert.deepEqual(summarize(rows).missing, ['VP9']);
});

test('counts the HDR10 problems per codec', () => {
  const hevc = { codec: 'hevc', hdr: 'hdr10' };
  assert.deepEqual(summarize([row(hevc, 'fails')]).hdr10, [
    // Empty sizes: every HDR10 clip of the codec has the problem.
    { codec: 'HEVC', cells: 1, problems: [{ outcome: 'fails', sizes: [] }] },
  ]);
  assert.deepEqual(summarize([row({}, 'plays')]).hdr10, []);
});

test('a quick run also tests the common sound formats in stereo', () => {
  const sound = (codec: string, layout: string) => ({
    name: `audio-${codec}-${layout}`,
    group: 'audio',
    file: 'a',
    codec,
    layout,
  });
  const names = ['aac-lc', 'mp3', 'opus', 'flac', 'ac3', 'eac3', 'dts'];
  const clips = readClips({
    clips: [
      ...names.map((codec) => sound(codec, 'stereo')),
      sound('ac3', '5.1'),
      sound('wma', 'stereo'),
    ],
  });
  assert.deepEqual(
    selectClips(clips, 'quick').map((entry) => entry.codec),
    names,
  );
});

test('keeps only the two smallest rungs of the core formats in a quick run', () => {
  const clips = readClips({
    clips: [
      { name: 'h264-high-360p30', group: 'video', file: 'a', size: '360p', fps: 30 },
      { name: 'h264-high-2160p60', group: 'video', file: 'b', size: '2160p', fps: 60 },
      { name: 'h264-422-1080p24', group: 'video', file: 'c', size: '1080p', fps: 24 },
      { name: 'broken', group: 'unknown', file: 'd' },
    ],
  });
  assert.equal(clips.length, 3);
  assert.deepEqual(
    selectClips(clips, 'quick').map((entry) => entry.name),
    ['h264-high-360p30'],
  );
  assert.equal(selectClips(clips, 'full').length, 3);
});
