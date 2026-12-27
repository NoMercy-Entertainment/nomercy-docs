/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DeviceFacts {
  width: number;
  height: number;
  ratio: number;
  hdr: boolean;
  wideColor: 'Rec. 2020' | 'P3' | undefined;
  channels: number | undefined;
}

function matches(query: string): boolean {
  return window.matchMedia(query).matches;
}

async function soundChannels(): Promise<number | undefined> {
  if (typeof AudioContext !== 'function') return undefined;
  const context = new AudioContext();
  const channels = context.destination.maxChannelCount;
  await context.close();
  return channels || undefined;
}

export async function readDeviceFacts(): Promise<DeviceFacts> {
  const p3 = matches('(color-gamut: p3)') ? 'P3' : undefined;
  return {
    width: window.screen.width,
    height: window.screen.height,
    ratio: window.devicePixelRatio,
    hdr: matches('(video-dynamic-range: high)') || matches('(dynamic-range: high)'),
    wideColor: matches('(color-gamut: rec2020)') ? 'Rec. 2020' : p3,
    channels: await soundChannels(),
  };
}

export interface VisibilityWatch {
  /** Waits until the page shows, then gives a signal that aborts when it hides again. */
  visible: (stop: AbortSignal) => Promise<AbortSignal>;
  release: () => void;
}

export function watchVisibility(onChange: (hidden: boolean) => void): VisibilityWatch {
  let shown = new AbortController();
  let waiting: (() => void)[] = [];
  const change = (): void => {
    const hidden = document.visibilityState === 'hidden';
    onChange(hidden);
    if (hidden) return shown.abort();
    shown = new AbortController();
    waiting.splice(0).forEach((resume) => resume());
  };
  document.addEventListener('visibilitychange', change);
  if (document.visibilityState === 'hidden') change();
  const visible = async (stop: AbortSignal): Promise<AbortSignal> => {
    if (shown.signal.aborted) {
      await new Promise<void>((resume) => {
        waiting = [...waiting, resume];
        stop.addEventListener('abort', () => resume(), { once: true });
      });
    }
    return shown.signal;
  };
  return { visible, release: () => document.removeEventListener('visibilitychange', change) };
}
