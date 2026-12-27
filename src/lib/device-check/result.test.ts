/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, measured } from './fixtures.ts';
import { coverage, goToResult, hasResult, mainAction, shownRows, type Heading } from './result.ts';
import type { Row } from './summary.ts';

test('has no result before a run has ended', () => {
  assert.equal(hasResult('idle', 0), false);
  assert.equal(hasResult('running', 3), false);
  assert.equal(hasResult('paused', 3), false);
  assert.equal(hasResult('stopped', 0), false);
  assert.equal(hasResult('stopped', 3), true);
  assert.equal(hasResult('done', 29), true);
});

test('makes testing again the main action after a failed download', () => {
  assert.equal(mainAction('done', 27), 'again');
  assert.equal(mainAction('stopped', 1), 'again');
  assert.equal(mainAction('done', 0), 'save');
  assert.equal(mainAction('idle', 0), 'start');
  assert.equal(mainAction('running', 2), 'start');
});

const played = { clip: clip(), claim: { answer: 'yes' as const } };
const verdict = { difference: undefined, shownFrames: 0, expectedFrames: 0 };
const good: Row = { ...played, verdict: { ...verdict, outcome: 'plays' } };
const lost: Row = {
  ...played,
  verdict: { ...verdict, outcome: 'not-tested' },
  runs: [measured({ error: 'HTTP 429', lost: true })],
};

test('counts what a run with gaps really tested', () => {
  assert.deepEqual(coverage('done', [good, good]), { measured: 2, lost: [], partial: false });
  assert.deepEqual(coverage('stopped', [good]), { measured: 1, lost: [], partial: true });
  assert.deepEqual(coverage('done', [good, lost]), {
    measured: 1,
    lost: ['HTTP 429'],
    partial: true,
  });
});

const kept: Row = {
  clip: clip(),
  claim: { answer: 'yes' },
  verdict: { outcome: 'plays', difference: undefined, shownFrames: 90, expectedFrames: 90 },
};

test('shows the rows of a restored result also when the clip list did not load', () => {
  assert.deepEqual(shownRows(undefined, 'quick', { clips: [kept.clip], rows: [kept] }), [kept]);
});

test('shows nothing before the clip list and a run', () => {
  assert.deepEqual(shownRows(undefined, 'quick', { clips: [], rows: [] }), []);
});

function heading(): Heading & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    scrollIntoView: (options) => calls.push(['scroll', options]),
    focus: (options) => calls.push(['focus', options]),
  };
}

test('goes to the result heading and gives it the focus', () => {
  const target = heading();
  goToResult(target, false);
  assert.deepEqual(target.calls, [
    ['scroll', { behavior: 'smooth', block: 'start' }],
    ['focus', { preventScroll: true }],
  ]);
});

test('jumps without smooth scroll under reduced motion', () => {
  const target = heading();
  goToResult(target, true);
  assert.deepEqual(target.calls[0], ['scroll', { behavior: 'instant', block: 'start' }]);
});
