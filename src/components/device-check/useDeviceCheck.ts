/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

import { askBrowser } from '@/lib/device-check/browser/ask';
import { keepAwake } from '@/lib/device-check/browser/awake';
import { readDeviceDetails } from '@/lib/device-check/browser/device';
import {
  readDeviceFacts,
  watchVisibility,
  type DeviceFacts,
} from '@/lib/device-check/browser/page';
import { playClip, waysFor } from '@/lib/device-check/browser/play';
import { createEar } from '@/lib/device-check/browser/sound';
import { readClips, selectClips, type Clip, type RunMode } from '@/lib/device-check/clips';
import { keepResult, readKept } from '@/lib/device-check/keep';
import { runClips } from '@/lib/device-check/run';
import type { DeviceDetails, Visibility } from '@/lib/device-check/save';
import { buildCommit, clipsBaseUrl } from '@/lib/device-check/settings';
import type { Row } from '@/lib/device-check/summary';
import { judge } from '@/lib/device-check/verdict';
import { t } from '@/lib/i18n';

export type Status = 'idle' | 'running' | 'paused' | 'stopped' | 'done';

export interface Catalog {
  clips: Clip[];
  sizes: Record<string, number>;
  /** The browser's answer for every clip, not tested yet. */
  asked: Row[];
}

export interface Progress {
  status: Status;
  index: number;
  total: number;
  clip: Clip | undefined;
  /** The clips of this run; empty before the first one. */
  clips: Clip[];
  rows: Row[];
  announcement: string;
  mode: RunMode;
  startedAt: string;
  endedAt: string;
  visibility: Visibility[];
  /** Read when the run ends, so saving needs no wait after the tap. */
  device: DeviceDetails | undefined;
  /** The build of the page that measured. */
  commit: string;
  /** Read back from this browser, not measured since the page opened. */
  restored: boolean;
  /** The browser refused to keep this result. */
  unkept: boolean;
}

const idle: Progress = {
  status: 'idle',
  index: 0,
  total: 0,
  clip: undefined,
  clips: [],
  rows: [],
  announcement: '',
  mode: 'quick',
  startedAt: '',
  endedAt: '',
  visibility: [],
  device: undefined,
  commit: buildCommit,
  restored: false,
  unkept: false,
};
const announceEvery = 0.25;

function firstProgress(): Progress {
  const kept = readKept();
  return kept ? { ...idle, ...kept, index: kept.rows.length, restored: true } : idle;
}

async function fetchJson(file: string): Promise<unknown> {
  const response = await fetch(new URL(file, clipsBaseUrl));
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}

async function fetchSizes(): Promise<Record<string, number>> {
  // Without the size list the test still runs; only the download size is left out.
  const json = await fetchJson('sizes.json').catch(() => ({}));
  const entries = typeof json === 'object' && json ? Object.entries(json) : [];
  return Object.fromEntries(entries.filter((entry) => typeof entry[1] === 'number'));
}

async function loadCatalog(): Promise<Catalog> {
  const [json, sizes] = await Promise.all([fetchJson('clips.json'), fetchSizes()]);
  const clips = readClips(json);
  if (!clips.length) throw new Error('clips.json has no clips');
  const asked = await Promise.all(
    clips.map(async (clip) => ({
      clip,
      claim: await askBrowser(clip),
      verdict: judge(clip, { answer: 'no' }, undefined),
    })),
  );
  return { clips, sizes, asked };
}

export function useCatalog() {
  const [facts, setFacts] = useState<DeviceFacts>();
  const [catalog, setCatalog] = useState<Catalog>();
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    loadCatalog().then(setCatalog, (reason: unknown) => setError(String(reason)));
  }, []);
  useEffect(() => {
    void readDeviceFacts().then(setFacts);
    load();
  }, [load]);
  return { facts, catalog, error, retry: load };
}

function announceAfter(done: number, total: number): string | undefined {
  const step = Math.max(1, Math.round(total * announceEvery));
  if (done % step !== 0 || done === total) return undefined;
  return t('deviceCheck.announce.part', { index: String(done), total: String(total) });
}

type Update = (change: (now: Progress) => Partial<Progress>) => void;

function watchPage(update: Update) {
  return watchVisibility((hidden) => {
    const status = hidden ? 'paused' : 'running';
    update((now) => ({
      status,
      visibility: [...now.visibility, { at: new Date().toISOString(), hidden }],
      announcement: hidden ? t('deviceCheck.announce.paused') : now.announcement,
    }));
  });
}

function urlOf(clip: Clip): string {
  return new URL(clip.file, clipsBaseUrl).href;
}

async function playAll(
  player: HTMLVideoElement,
  chosen: Clip[],
  update: Update,
  signal: AbortSignal,
): Promise<void> {
  // Opened before the first await, while the click still counts.
  const ear = createEar(player);
  const watch = watchPage(update);
  const release = keepAwake();
  await runClips(
    chosen,
    {
      ask: askBrowser,
      ways: (clip) => waysFor(player, urlOf(clip)),
      play: (clip, stop, way) => playClip(player, urlOf(clip), way, ear, stop),
      visible: watch.visible,
      started: (clip, index) => update(() => ({ clip, index: index + 1 })),
      finished: (row) =>
        update((now) => ({
          rows: [...now.rows, row],
          announcement: announceAfter(now.rows.length + 1, chosen.length) ?? now.announcement,
        })),
    },
    signal,
  );
  watch.release();
  release();
}

async function finish(update: Update, stopped: boolean): Promise<void> {
  const endedAt = new Date().toISOString();
  const status = stopped ? 'stopped' : 'done';
  // Without the details the result can still be saved; the file then says `device: null`.
  const device = await readDeviceDetails().catch(() => undefined);
  update(() => ({
    status,
    endedAt,
    device,
    clip: undefined,
    announcement: t(`deviceCheck.announce.${status}`),
  }));
}

export function useRun(video: RefObject<HTMLVideoElement | null>) {
  const [progress, setProgress] = useState(firstProgress);
  // The same value outside React, so the ended run can be kept the moment it is complete.
  const latest = useRef(progress);
  const stopper = useRef<AbortController>(null);
  const update = useCallback<Update>((change) => {
    latest.current = { ...latest.current, ...change(latest.current) };
    setProgress(latest.current);
  }, []);

  const start = useCallback(
    async (clips: Clip[], mode: RunMode) => {
      const player = video.current;
      if (!player) return;
      const chosen = selectClips(clips, mode);
      const total = chosen.length;
      const stop = new AbortController();
      stopper.current = stop;
      const announcement = t('deviceCheck.announce.started', { total: String(total) });
      const startedAt = new Date().toISOString();
      const run = { total, clips: chosen, announcement, mode, startedAt };
      update(() => ({ ...idle, ...run, status: 'running' }));
      await playAll(player, chosen, update, stop.signal);
      await finish(update, stop.signal.aborted);
      const unkept = !keepResult(latest.current);
      update(() => ({ unkept }));
    },
    [update, video],
  );

  const stopRun = useCallback(() => stopper.current?.abort(), []);
  useEffect(() => stopRun, [stopRun]);
  return { progress, start, stop: stopRun };
}
