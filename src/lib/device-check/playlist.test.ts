/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { streamLine } from './fixtures.ts';
import { parseStreamLine } from './playlist.ts';

test('reads codecs, size, frame rate and average bitrate from a stream line', () => {
  assert.deepEqual(parseStreamLine(streamLine), {
    codecs: ['avc1.64001e', 'mp4a.40.2'],
    width: 640,
    height: 360,
    frameRate: 30,
    bitrate: 927771,
  });
});

test('uses the peak bitrate when the line has no average', () => {
  const line = '#EXT-X-STREAM-INF:BANDWIDTH=500,CODECS="vp09.00.10.08"';
  assert.equal(parseStreamLine(line)?.bitrate, 500);
});

test('gives nothing for a line without codecs', () => {
  assert.equal(parseStreamLine('#EXT-X-STREAM-INF:BANDWIDTH=500'), undefined);
  assert.equal(parseStreamLine(''), undefined);
});
