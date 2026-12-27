/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { supportsNativeHls } from '@nomercy-entertainment/nomercy-player-core';

import { startAllowed } from '../autoplay.ts';
import { fetchClip } from '../download.ts';
import { countShown } from '../frames.ts';
import { checkEveryMs, startLimitMs } from '../settings.ts';
import { playSeconds, type Measurement, type Route } from '../verdict.ts';
import { playWays, type Way } from '../ways.ts';
import type { Ear, Listening } from './sound.ts';

interface Source {
  route: Route;
  failure: () => string;
  /** The player lost the network while it played. */
  offline?: () => boolean;
  release: () => void;
}

const startedAt = 0.2;

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
    function done(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
  });
}

async function attachStream(video: HTMLVideoElement, url: string): Promise<Source | undefined> {
  const { default: Hls } = await import('hls.js');
  if (!Hls.isSupported()) return undefined;
  let failure = '';
  let offline = false;
  const hls = new Hls({ maxBufferLength: 6 });
  hls.on(Hls.Events.ERROR, (_event, data) => {
    if (!data.fatal) return;
    offline ||= data.type === Hls.ErrorTypes.NETWORK_ERROR;
    failure = `${data.details}: ${data.error.message}`;
  });
  hls.loadSource(url);
  hls.attachMedia(video);
  // hls.js takes ManagedMediaSource wherever the browser has it, unless told not to.
  const managed = hls.config.preferManagedMediaSource && 'ManagedMediaSource' in window;
  const route: Route = managed || !('MediaSource' in window) ? 'hls-managed' : 'hls-mse';
  const release = (): void => hls.destroy();
  return { route, failure: () => failure, offline: () => offline, release };
}

function attachFile(video: HTMLVideoElement, url: string, typed: Blob | undefined): Source {
  let failure = '';
  const failed = (): void => {
    failure = `${video.error?.code ?? 0}: ${video.error?.message ?? ''}`;
  };
  video.addEventListener('error', failed);
  const local = typed && URL.createObjectURL(typed);
  video.src = local ?? url;
  const route: Route = url.endsWith('.m3u8') ? 'native-hls' : 'file';
  const release = (): void => {
    video.removeEventListener('error', failed);
    if (local) URL.revokeObjectURL(local);
  };
  return { route, failure: () => failure, release };
}

/** The player's own choice between the browser's HLS and hls.js. */
export async function waysFor(video: HTMLVideoElement, url: string): Promise<Way[]> {
  if (!url.endsWith('.m3u8')) return playWays(false, false, false);
  const { default: Hls } = await import('hls.js');
  return playWays(true, supportsNativeHls(video), Hls.isSupported());
}

async function attach(
  video: HTMLVideoElement,
  url: string,
  way: Way,
  typed: Blob | undefined,
): Promise<Source> {
  const stream = way === 'hls.js' ? await attachStream(video, url) : undefined;
  return stream ?? attachFile(video, url, typed);
}

/** Runs for `ms`, sampling the sound at every step. */
async function watch(
  ms: number,
  hearing: Listening | undefined,
  signal: AbortSignal,
): Promise<void> {
  const until = performance.now() + ms;
  while (!signal.aborted && performance.now() < until) {
    await pause(checkEveryMs, signal);
    hearing?.sample();
  }
}

async function start(
  video: HTMLVideoElement,
  source: Source,
  hearing: Listening | undefined,
  signal: AbortSignal,
): Promise<string> {
  let refused = '';
  video.play().catch((reason: unknown) => {
    refused = String(reason);
  });
  const deadline = performance.now() + startLimitMs;
  while (!signal.aborted && performance.now() < deadline) {
    if (video.currentTime >= startedAt) return '';
    if (source.failure() || refused) break;
    await watch(checkEveryMs, hearing, signal);
  }
  return source.failure() || refused || 'did not start in time';
}

function readBrightness(video: HTMLVideoElement): number | null {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 18;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !video.videoWidth) return null;
  try {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const sum = data.reduce((total, value, index) => (index % 4 === 3 ? total : total + value), 0);
    return Math.round(sum / (canvas.width * canvas.height * 3));
  } catch {
    // Some browsers do not let a page read protected or HDR frames; the check is then skipped.
    return null;
  }
}

function frameCounts(video: HTMLVideoElement): { total: number; dropped: number } | undefined {
  if (typeof video.getVideoPlaybackQuality !== 'function') return undefined;
  const quality = video.getVideoPlaybackQuality();
  return { total: quality.totalVideoFrames, dropped: quality.droppedVideoFrames };
}

function soundBytes(video: HTMLVideoElement): number | undefined {
  const bytes: unknown = Reflect.get(video, 'webkitAudioDecodedByteCount');
  return typeof bytes === 'number' ? bytes : undefined;
}

async function observe(
  video: HTMLVideoElement,
  hearing: Listening | undefined,
  signal: AbortSignal,
): Promise<Measurement> {
  const before = frameCounts(video);
  const from = video.currentTime;
  const since = performance.now();
  const stopCounting = countShown(video);
  await watch(playSeconds * 1000, hearing, signal);
  const shown = stopCounting();
  const after = frameCounts(video);
  return {
    error: '',
    speed: (video.currentTime - from) / ((performance.now() - since) / 1000),
    width: video.videoWidth,
    frames: after && before ? after.total - before.total : undefined,
    dropped: after && before ? after.dropped - before.dropped : 0,
    shown,
    brightness: readBrightness(video),
    audioBytes: soundBytes(video),
    peak: hearing?.peak(),
  };
}

function failed(error: string): Measurement {
  const nothing = { speed: 0, width: 0, frames: undefined, dropped: 0 };
  const unseen = { shown: undefined, brightness: null, audioBytes: undefined, peak: undefined };
  return { error, ...nothing, ...unseen };
}

function unload(video: HTMLVideoElement): void {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

/** A play that lost the network says nothing about the format. */
function marked(source: Source, run: Measurement): Measurement {
  return run.error && source.offline?.() ? { ...run, error: 'network', lost: true } : run;
}

/** Plays one clip without a sound from the speakers, watches it, and frees the player again. */
export async function playClip(
  video: HTMLVideoElement,
  url: string,
  way: Way,
  ear: Ear,
  signal: AbortSignal,
): Promise<Measurement> {
  const clip = await fetchClip(url, signal);
  if (clip.reason) return { ...failed(clip.reason), lost: true };
  const source = await attach(video, url, way, clip.file);
  let hearing = ear.listen();
  const { route } = source;
  const since = performance.now();
  try {
    const started = await startAllowed(video, hearing, (current) =>
      start(video, source, current, signal),
    );
    hearing = started.hearing;
    const startMs = Math.round(performance.now() - since);
    if (started.problem) return marked(source, { ...failed(started.problem), route });
    const run = await observe(video, hearing, signal);
    return marked(source, { ...run, route, startMs, error: source.failure() });
  } finally {
    hearing?.release();
    source.release();
    unload(video);
  }
}
