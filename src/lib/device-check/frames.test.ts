/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countShown, type FrameSource } from './frames.ts';

function screen() {
  let next: ((now: number, frame: { presentedFrames: number }) => void) | undefined;
  const video: FrameSource = {
    requestVideoFrameCallback: (callback) => {
      next = callback;
      return 1;
    },
    cancelVideoFrameCallback: () => {
      next = undefined;
    },
  };
  const present = (presentedFrames: number) => next?.(0, { presentedFrames });
  return { video, present };
}

test('counts from the first to the last presented frame, both included', () => {
  const { video, present } = screen();
  const stop = countShown(video);
  present(12);
  present(40);
  present(101);
  assert.equal(stop(), 90);
});

test('adds up the stretches when the browser starts its counter again', () => {
  const { video, present } = screen();
  const stop = countShown(video);
  present(12);
  present(40);
  present(5);
  present(10);
  assert.equal(stop(), 35);
});

test('a screen that presented nothing gives zero', () => {
  assert.equal(countShown(screen().video)(), 0);
});

test('a browser without frame callbacks gives no count', () => {
  assert.equal(countShown({})(), undefined);
});
