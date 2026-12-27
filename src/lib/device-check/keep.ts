/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { z } from 'astro/zod';

import { clipGroups, type Clip } from './clips.ts';
import { schemaVersion, type DeviceDetails, type Visibility } from './save.ts';
import type { Row } from './summary.ts';

/** The last run that ended, finished or stopped, as the page shows and saves it. */
export interface EndedRun {
  /** The build of the page that measured, not the one that reads it back. */
  commit: string;
  mode: 'quick' | 'full';
  status: 'done' | 'stopped';
  total: number;
  startedAt: string;
  endedAt: string;
  clips: Clip[];
  rows: Row[];
  visibility: Visibility[];
  device: DeviceDetails | undefined;
}

export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const storageKey = 'device-check-result';

/** A key that may be `undefined`, which the text form leaves out. */
function maybe<T extends z.ZodType>(schema: T) {
  return schema.optional().transform((value) => value);
}

const text = z.string();
const count = z.number();
const flag = z.boolean();

const clip = z.looseObject({
  name: text,
  group: z.enum(clipGroups),
  codec: text,
  container: text,
  file: text,
  size: text,
  fps: count,
  hdr: text,
  layout: text,
  playlist: text,
});

const asked = z.looseObject({
  api: text,
  question: maybe(z.unknown()),
  answer: maybe(z.unknown()),
});

const claim = z.looseObject({
  answer: z.enum(['yes', 'maybe', 'no']),
  smooth: flag.optional(),
  asked: z.array(asked).optional(),
});

const verdict = z.looseObject({
  outcome: z.enum(['plays', 'stutters', 'no-sound', 'sound-untested', 'fails', 'not-tested']),
  difference: maybe(
    z.enum(['smooth-stutters', 'unsmooth-plays', 'yes-failed', 'yes-silent', 'no-works']),
  ),
  shownFrames: count,
  expectedFrames: count,
});

const measurement = z.looseObject({
  error: text,
  lost: flag.optional(),
  route: z.enum(['file', 'native-hls', 'hls-mse', 'hls-managed']).optional(),
  startMs: count.optional(),
  speed: count,
  width: count,
  frames: maybe(count),
  dropped: count,
  shown: maybe(count),
  brightness: count.nullable(),
  audioBytes: maybe(count),
  peak: maybe(count),
});

const row = z.looseObject({
  clip,
  claim,
  verdict,
  runs: z.array(measurement).optional(),
  otherRoute: measurement.optional(),
  interrupted: count.optional(),
  attempts: z.array(verdict).optional(),
});

const named = z.looseObject({ name: text, version: text });

const device = z.looseObject({
  system: named,
  browser: named,
  userAgent: text,
  userAgentData: maybe(z.unknown()),
  screen: z.looseObject({
    width: count,
    height: count,
    devicePixelRatio: count,
    orientation: text.nullable(),
  }),
  viewport: z.looseObject({ width: count, height: count }),
  mediaQueries: z.record(text, flag),
  pageFrameRate: count.nullable(),
  cores: count.nullable(),
  memoryGigabytes: count.nullable(),
  touchPoints: count,
  webglRenderer: text.nullable(),
  apis: z.looseObject({ mediaSource: flag, managedMediaSource: flag, mediaCapabilities: flag }),
  audioChannels: count.nullable(),
  power: z.looseObject({
    saveData: flag.nullable(),
    charging: flag.nullable(),
    batteryLevel: count.nullable(),
  }),
  standalone: flag,
});

const kept = z.object({
  schema: z.literal(schemaVersion),
  result: z.looseObject({
    commit: text,
    mode: z.enum(['quick', 'full']),
    status: z.enum(['done', 'stopped']),
    total: count,
    startedAt: z.iso.datetime(),
    endedAt: z.iso.datetime(),
    clips: z.array(clip),
    rows: z.array(row).min(1),
    visibility: z.array(z.looseObject({ at: text, hidden: flag })),
    device: maybe(device),
  }),
});

function browserStorage(): Shelf {
  return localStorage;
}

function forget(storage: () => Shelf): void {
  try {
    storage().removeItem(storageKey);
  } catch {
    // A browser that refuses storage has nothing to forget.
  }
}

/**
 * Keeps an ended run that has results. `false` only when the browser refused it; an older result
 * then goes too, so a reload never passes it off as this one.
 */
export function keepResult(
  run: Omit<EndedRun, 'status'> & { status: string },
  storage: () => Shelf = browserStorage,
): boolean {
  const { commit, mode, status, total, startedAt, endedAt, clips, rows } = run;
  if ((status !== 'done' && status !== 'stopped') || !rows.length) return true;
  const { visibility, device } = run;
  const when = { startedAt, endedAt, visibility, device };
  const result: EndedRun = { commit, mode, status, total, clips, rows, ...when };
  try {
    storage().setItem(storageKey, JSON.stringify({ schema: schemaVersion, result }));
    return true;
  } catch {
    forget(storage);
    return false;
  }
}

/** What was kept, checked here once; anything else is dropped without a word. */
export function readKept(storage: () => Shelf = browserStorage): EndedRun | undefined {
  try {
    const stored = storage().getItem(storageKey);
    if (stored === null) return undefined;
    const read = kept.safeParse(JSON.parse(stored));
    if (read.success) return read.data.result;
  } catch {
    // Refused storage or broken text: the page starts without a result.
  }
  forget(storage);
  return undefined;
}
