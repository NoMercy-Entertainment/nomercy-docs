/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, streamLine } from './fixtures.ts';
import { buildQuestion } from './question.ts';

test('asks about the video codec, size and rate of a stream', () => {
  assert.deepEqual(buildQuestion(clip()), {
    kind: 'decoding',
    contentType: 'video/mp4; codecs="avc1.64001e"',
    width: 640,
    height: 360,
    framerate: 30,
    bitrate: 927771,
    transfer: undefined,
  });
});

test('asks for the HDR transfer of an HDR clip', () => {
  const pq = buildQuestion(clip({ hdr: 'hdr10', playlist: streamLine }));
  const hlg = buildQuestion(clip({ hdr: 'hlg', playlist: streamLine }));
  assert.equal(pq.kind === 'decoding' && pq.transfer, 'pq');
  assert.equal(hlg.kind === 'decoding' && hlg.transfer, 'hlg');
});

test('asks about the sound codec of a sound clip, not only the file type', () => {
  const sound = clip({ group: 'audio', codec: 'eac3', container: 'mp4', playlist: '' });
  assert.deepEqual(buildQuestion(sound), { kind: 'element', mime: 'audio/mp4; codecs="ec-3"' });
});

test('asks about the file type when there is no playlist line', () => {
  const file = clip({ group: 'container', container: 'mkv', playlist: '' });
  assert.deepEqual(buildQuestion(file), { kind: 'element', mime: 'video/x-matroska' });
});
