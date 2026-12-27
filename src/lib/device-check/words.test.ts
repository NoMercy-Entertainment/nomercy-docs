/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Clip } from './clips.ts';
import { clip, measured, translate as t } from './fixtures.ts';
import { summarize, type Row, type Summary } from './summary.ts';
import { clipLabel, differenceSentence, plainReport, summarySentences } from './words.ts';

const summary: Summary = {
  codecs: [{ codecs: ['H.264', 'HEVC', 'AV1'], size: '4K', fps: 60 }],
  missing: ['VP9'],
  hdr10: [{ codec: 'HEVC', cells: 1, problems: [] }],
  sound: { plays: 0, total: 0 },
  containers: { plays: 8, total: 12 },
  differences: 1,
  unchecked: [],
};

function row(codec: string, group: Clip['group'], outcome: Row['verdict']['outcome']): Row {
  return {
    clip: clip({ codec, group }),
    claim: { answer: 'yes' },
    verdict: { outcome, difference: undefined, shownFrames: 0, expectedFrames: 0 },
  };
}

test('words a partial run as what was tested, never as what the device can do', () => {
  const rows = [
    row('h264', 'video', 'plays'),
    row('hevc', 'video', 'plays'),
    row('av1', 'video', 'fails'),
  ];
  assert.deepEqual(summarySentences(summarize(rows), t, rows.length), [
    'Of the 3 clips tested, H.264 and HEVC play.',
    'AV1 did not play.',
  ]);
});

test('names the one clip of a partial run in the singular', () => {
  const rows = [row('h264', 'video', 'plays')];
  assert.deepEqual(summarySentences(summarize(rows), t, 1), [
    'Only 1 clip was tested: H.264 plays.',
  ]);
});

test('says which part had its sound checked', () => {
  const rows = [
    row('h264', 'video', 'sound-untested'),
    row('aac-lc', 'audio', 'plays'),
    row('mp3', 'audio', 'no-sound'),
  ];
  const sentences = summarySentences(summarize(rows), t);
  assert.ok(sentences.includes('Sound was not checked in the video clips.'));
  assert.ok(sentences.includes('1 of 2 sound clips play.'));
});

test('does not count unchecked sound clips as if they were', () => {
  const rows = [row('aac-lc', 'audio', 'plays'), row('mp3', 'audio', 'sound-untested')];
  const sentences = summarySentences(summarize(rows), t);
  assert.ok(sentences.includes('Sound was not checked in some sound clips.'));
  assert.ok(sentences.includes('1 of 1 sound clips with checked sound play.'));
});

function hdr(codec: string, size: string, outcome: Row['verdict']['outcome']): Row {
  const over: Partial<Clip> = { codec, size, fps: 30, hdr: 'hdr10' };
  return {
    clip: clip(over),
    claim: { answer: 'yes' },
    verdict: { outcome, difference: undefined, shownFrames: 0, expectedFrames: 0 },
  };
}

function hdrSentence(rows: Row[]): string | undefined {
  return summarySentences(summarize(rows), t).find((sentence) => sentence.startsWith('HDR10'));
}

test('says HDR10 plays only when every HDR10 cell plays', () => {
  const rows = [hdr('av1', '360p', 'plays'), hdr('hevc', '360p', 'plays')];
  assert.equal(hdrSentence(rows), 'HDR10 plays.');
});

test('says where HDR10 does not play', () => {
  const rows = [
    hdr('av1', '360p', 'plays'),
    hdr('av1', '1080p', 'plays'),
    hdr('hevc', '360p', 'stutters'),
    hdr('hevc', '1080p', 'plays'),
  ];
  assert.equal(hdrSentence(rows), 'HDR10 plays in AV1; in HEVC it stutters at 360p.');
});

test('says HDR10 stutters when every HDR10 cell stutters', () => {
  const rows = [hdr('av1', '360p', 'stutters'), hdr('hevc', '360p', 'stutters')];
  assert.equal(hdrSentence(rows), 'HDR10 stutters.');
});

test('names the problem of each codec when none plays all of HDR10', () => {
  const rows = [hdr('hevc', '360p', 'fails'), hdr('hevc', '1080p', 'plays')];
  assert.equal(hdrSentence(rows), 'HDR10 has problems: in HEVC it does not play at 360p.');
});

test('writes the result in words', () => {
  assert.deepEqual(summarySentences(summary, t), [
    'This device plays H.264, HEVC and AV1 up to 4K at 60 frames per second.',
    'VP9 does not play.',
    'HDR10 plays.',
    '8 of 12 file types play.',
    'In 1 test the browser says something else than what happened.',
  ]);
});

test('gives the reason of a clip that was not downloaded', () => {
  const lost: Row = {
    ...row('h264', 'video', 'not-tested'),
    runs: [measured({ error: 'HTTP 429', lost: true })],
  };
  assert.equal(differenceSentence(lost, t), 'Not downloaded: HTTP 429.');
});

test('names a clip by format, size and frame rate', () => {
  const hevc = clip({ name: 'hevc-main10-1080p24', codec: 'hevc', size: '1080p', fps: 24 });
  assert.equal(clipLabel(hevc, t), 'HEVC Main 10, 1080p at 24 fps');
  const open = clip({ name: 'hevc-cra-1080p24', codec: 'hevc', size: '1080p', fps: 24 });
  assert.equal(clipLabel(open, t), 'HEVC open GOP, 1080p at 24 fps');
  const sound = clip({ name: 'audio-eac3-51', group: 'audio', codec: 'eac3', layout: '5.1' });
  assert.equal(clipLabel(sound, t), 'E-AC-3 sound, 5.1');
});

test('writes out a difference in the plain text copy', () => {
  const text = plainReport(
    {
      sentences: ['HDR10 plays.'],
      facts: [['Screen', '1920 x 1080']],
      rows: [
        {
          clip: clip(),
          claim: { answer: 'yes', smooth: true },
          verdict: {
            outcome: 'stutters',
            difference: 'smooth-stutters',
            shownFrames: 48,
            expectedFrames: 90,
          },
        },
      ],
    },
    t,
  );
  assert.match(text, /Screen: 1920 x 1080/);
  assert.match(text, /Stutters \(browser says: Smooth\)/);
  assert.match(text, /The browser says smooth, but only 48 of 90 frames were shown\./);
});
