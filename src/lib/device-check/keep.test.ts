/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clip, measured } from './fixtures.ts';
import { keepResult, readKept, type EndedRun, type Shelf } from './keep.ts';
import { schemaVersion } from './save.ts';

function shelf(): Shelf & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

const ended: EndedRun = {
  commit: 'abc1234',
  mode: 'full',
  status: 'stopped',
  total: 2,
  startedAt: '2026-12-27T10:00:00.000Z',
  endedAt: '2026-12-27T10:01:00.000Z',
  clips: [clip()],
  visibility: [{ at: '2026-12-27T10:00:30.000Z', hidden: true }],
  device: undefined,
  rows: [
    {
      clip: clip(),
      claim: { answer: 'yes', smooth: true, asked: [{ api: 'a', question: 'q', answer: 'yes' }] },
      verdict: { outcome: 'plays', difference: undefined, shownFrames: 90, expectedFrames: 90 },
      runs: [measured({ route: 'native-hls', startMs: 300 })],
      otherRoute: measured({ route: 'hls-managed', peak: undefined, brightness: null }),
      interrupted: 0,
    },
  ],
};

const asText = (value: unknown): string => JSON.stringify(value);

/** What the page saves is made from the text form, so that is what has to survive. */
function sameResult(read: unknown): void {
  assert.deepEqual(JSON.parse(asText(read)), JSON.parse(asText(ended)));
}

test('gives back the result that was kept', () => {
  const box = shelf();
  assert.equal(
    keepResult(ended, () => box),
    true,
  );
  sameResult(readKept(() => box));
});

test('keeps no run that is still going, and no empty one over a good one', () => {
  const box = shelf();
  keepResult(ended, () => box);
  keepResult({ ...ended, rows: [] }, () => box);
  keepResult({ ...ended, status: 'running' }, () => box);
  sameResult(readKept(() => box));
});

function stored(text: string): ReturnType<typeof readKept> {
  const box = shelf();
  keepResult(ended, () => box);
  for (const key of box.items.keys()) box.items.set(key, text);
  return readKept(() => box);
}

test('drops what another schema, another shape or broken text left behind', () => {
  assert.equal(stored(asText({ schema: schemaVersion - 1, result: ended })), undefined);
  assert.equal(stored(asText({ schema: schemaVersion, result: { rows: 3 } })), undefined);
  assert.equal(stored('{"schema":'), undefined);
  assert.equal(stored('null'), undefined);
  assert.equal(
    stored(asText({ schema: schemaVersion, result: { ...ended, endedAt: 'soon' } })),
    undefined,
  );
});

test('a browser that refuses storage does not break the page', () => {
  const refuse = (): never => {
    throw new Error('refused');
  };
  const full: Shelf = { getItem: refuse, setItem: refuse, removeItem: refuse };
  for (const storage of [refuse, () => full]) {
    assert.equal(keepResult(ended, storage), false);
    assert.equal(readKept(storage), undefined);
  }
});
