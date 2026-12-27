/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readAgent } from './agent.ts';
import { deliver, type Ways } from './deliver.ts';
import { clip } from './fixtures.ts';
import { buildSave, canSave, fileName, type SaveInput } from './save.ts';
import type { Measurement } from './verdict.ts';

const iphone =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 ' +
  '(KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

const play: Measurement = {
  error: '4: DEMUXER_ERROR',
  speed: 1,
  width: 640,
  frames: 90,
  dropped: 2,
  shown: 30,
  brightness: 80,
  audioBytes: undefined,
  peak: 0.2,
  route: 'hls-managed',
  startMs: 420,
};

const input: SaveInput = {
  commit: 'abc1234',
  mode: 'quick',
  stopped: true,
  startedAt: '2026-12-27T10:00:00.000Z',
  endedAt: '2026-12-27T10:01:00.000Z',
  planned: 29,
  visibility: [{ at: '2026-12-27T10:00:30.000Z', hidden: true }],
  device: undefined,
  model: '  iPhone 15 Pro ',
  rows: [
    {
      clip: clip({ name: 'hevc-hdr10-360p30' }),
      claim: { answer: 'yes', smooth: true, asked: [{ api: 'a', question: 'q', answer: 'yes' }] },
      verdict: {
        outcome: 'stutters',
        difference: 'smooth-stutters',
        shownFrames: 30,
        expectedFrames: 90,
      },
      runs: [play, play],
      interrupted: 1,
    },
  ],
};

test('writes the run, the device model and every raw play', () => {
  const file = buildSave(input);
  assert.equal(file.schema, 3);
  assert.deepEqual(file.page, { name: 'device-check', commit: 'abc1234' });
  assert.equal(file.run.ended, 'stopped');
  assert.equal(file.run.clipsTested, 1);
  assert.equal(file.deviceModel, 'iPhone 15 Pro');
  const [result] = file.results;
  assert.deepEqual(result?.browser.asked, [{ api: 'a', question: 'q', answer: 'yes' }]);
  assert.equal(result?.retries, 1);
  assert.equal(result?.route, 'hls-managed');
  assert.equal(result?.hiddenDuringRun, true);
  assert.deepEqual(result?.plays[0], {
    route: 'hls-managed',
    startMs: 420,
    framesShown: 30,
    framesDecoded: 90,
    framesDropped: 2,
    framesExpected: 90,
    speed: 1,
    pictureWidth: 640,
    brightness: 80,
    soundHeard: true,
    soundPeak: 0.2,
    audioBytesDecoded: null,
    errorCode: '4',
    errorText: 'DEMUXER_ERROR',
    downloadFailed: false,
  });
});

test('saves both routes of a clip and does not count the second as a retry', () => {
  const native: Measurement = { ...play, route: 'native-hls' };
  const rows = input.rows.map((row) => ({ ...row, runs: [native], otherRoute: play }));
  const [result] = buildSave({ ...input, rows }).results;
  assert.deepEqual(
    result?.plays.map((saved) => saved.route),
    ['native-hls', 'hls-managed'],
  );
  assert.equal(result?.route, 'native-hls');
  assert.equal(result?.retries, 0);
});

test('keeps a missing model as null', () => {
  assert.equal(buildSave({ ...input, model: ' ' }).deviceModel, null);
});

test('saves only after a run has ended', () => {
  const states = ['idle', 'running', 'paused', 'stopped', 'done'];
  assert.deepEqual(states.filter(canSave), ['stopped', 'done']);
});

test('names the file after system, browser and day', () => {
  const name = fileName(readAgent(iphone, 5), input.endedAt);
  assert.equal(name, 'device-check-ios-safari-2026-12-27.json');
});

test('reads system and browser from a user agent', () => {
  assert.deepEqual(readAgent(iphone, 5), {
    system: { name: 'iOS', version: '18.5' },
    browser: { name: 'Safari', version: '26.0' },
  });
  const edge = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0.1';
  assert.deepEqual(readAgent(edge, 0).browser, { name: 'Edge', version: '140.0.1' });
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15';
  assert.equal(readAgent(mac, 5).system.name, 'iPadOS');
  assert.equal(readAgent(mac, 0).system.name, 'macOS');
});

test('names Brave, which calls itself Chrome in the user agent', () => {
  const brave = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0 Safari/537.36';
  assert.deepEqual(readAgent(brave, 0, true).browser, { name: 'Brave', version: '159.0' });
  assert.equal(readAgent(brave, 0).browser.name, 'Chrome');
});

function ways(over: Partial<Ways>, log: string[]): Ways {
  return {
    phone: true,
    canShare: () => true,
    share: async () => void log.push('share'),
    download: () => void log.push('download'),
    ...over,
  };
}

test('shares on a phone and downloads everywhere else', async () => {
  const file = new File(['{}'], 'a.json');
  const log: string[] = [];
  assert.equal(await deliver(file, ways({}, log)), 'shared');
  assert.equal(await deliver(file, ways({ phone: false }, log)), 'downloaded');
  assert.equal(await deliver(file, ways({ canShare: () => false }, log)), 'downloaded');
  assert.deepEqual(log, ['share', 'download', 'download']);
});

test('downloads when sharing fails, and does nothing when the visitor closes the sheet', async () => {
  const file = new File(['{}'], 'a.json');
  const log: string[] = [];
  const failing = (name: string) => async () => {
    throw Object.assign(new Error('x'), { name });
  };
  assert.equal(await deliver(file, ways({ share: failing('NotAllowedError') }, log)), 'downloaded');
  assert.equal(await deliver(file, ways({ share: failing('AbortError') }, log)), 'cancelled');
  assert.deepEqual(log, ['download']);
});
