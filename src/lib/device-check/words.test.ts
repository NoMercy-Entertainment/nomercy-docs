/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clip } from './fixtures.ts';
import type { Summary } from './summary.ts';
import { clipLabel, plainReport, summarySentences, type Translate } from './words.ts';

const strings: unknown = JSON.parse(
  readFileSync(new URL('../../locales/en.json', import.meta.url), 'utf8'),
);

const t: Translate = (key, params = {}) => {
  const found: unknown = typeof strings === 'object' && strings && Reflect.get(strings, key);
  assert.equal(typeof found, 'string', `missing text ${key}`);
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    String(found),
  );
};

const summary: Summary = {
  codecs: [{ codecs: ['H.264', 'HEVC', 'AV1'], size: '4K', fps: 60 }],
  missing: ['VP9'],
  hdr10: 'plays',
  sound: { plays: 0, total: 0 },
  containers: { plays: 8, total: 12 },
  differences: 1,
  soundUntested: false,
};

test('writes the result in words', () => {
  assert.deepEqual(summarySentences(summary, t), [
    'This device plays H.264, HEVC and AV1 up to 4K at 60 frames per second.',
    'VP9 does not play.',
    'HDR10 plays.',
    '8 of 12 file types play.',
    'In 1 row the browser says something else than what happened.',
  ]);
});

test('names a clip by format, size and frame rate', () => {
  const hevc = clip({ name: 'hevc-main10-1080p24', codec: 'hevc', size: '1080p', fps: 24 });
  assert.equal(clipLabel(hevc, t), 'HEVC Main 10, 1080p at 24 fps');
  const sound = clip({ name: 'audio-eac3-51', group: 'audio', codec: 'eac3', layout: '51' });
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
