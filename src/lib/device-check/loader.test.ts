/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { createLoader } from './loader.ts';

function watch(): { shown: boolean[]; loader: ReturnType<typeof createLoader> } {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const shown: boolean[] = [];
  return { shown, loader: createLoader((visible) => shown.push(visible)) };
}

test('shows no loader for a load under 300 ms', () => {
  const { shown, loader } = watch();
  loader.load(true);
  mock.timers.tick(299);
  loader.load(false);
  mock.timers.tick(1000);
  assert.deepEqual(shown, []);
  mock.timers.reset();
});

test('keeps a shown loader for 500 ms', () => {
  const { shown, loader } = watch();
  loader.load(true);
  mock.timers.tick(300);
  assert.deepEqual(shown, [true]);
  mock.timers.tick(100);
  loader.load(false);
  mock.timers.tick(399);
  assert.deepEqual(shown, [true]);
  mock.timers.tick(1);
  assert.deepEqual(shown, [true, false]);
  mock.timers.reset();
});
