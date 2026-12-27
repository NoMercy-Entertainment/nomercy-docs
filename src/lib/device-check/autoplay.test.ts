/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { startAllowed } from './autoplay.ts';

const refusal = 'NotAllowedError: play() failed';

function setup() {
  const video = { muted: false };
  const released: boolean[] = [];
  const hearing = { release: () => void released.push(true) };
  return { video, released, hearing };
}

test('a browser that refuses to start with sound still gets the picture tested', async () => {
  const { video, released, hearing } = setup();
  const started = await startAllowed(video, hearing, async () => (video.muted ? '' : refusal));
  assert.equal(started.problem, '');
  assert.equal(started.hearing, undefined);
  assert.equal(video.muted, true);
  assert.equal(released.length, 1);
});

test('any other start problem stays as it is', async () => {
  const { video, released, hearing } = setup();
  const started = await startAllowed(video, hearing, async () => 'did not start in time');
  assert.equal(started.problem, 'did not start in time');
  assert.equal(started.hearing, hearing);
  assert.equal(released.length, 0);
});
