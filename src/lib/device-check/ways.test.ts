/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playWays } from './ways.ts';

test('where the player uses native HLS, a stream plays natively first, then through hls.js', () => {
  assert.deepEqual(playWays(true, true, true), ['element', 'hls.js']);
});

test('a stream plays natively only where hls.js is not supported', () => {
  assert.deepEqual(playWays(true, true, false), ['element']);
});

test('a stream goes to hls.js where the player would not use native HLS', () => {
  assert.deepEqual(playWays(true, false, true), ['hls.js']);
  assert.deepEqual(playWays(true, false, false), ['hls.js']);
});

test('a file always goes to the video element', () => {
  assert.deepEqual(playWays(false, true, true), ['element']);
});
