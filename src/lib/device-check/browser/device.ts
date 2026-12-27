/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { readAgent } from '../agent.ts';
import type { DeviceDetails } from '../save.ts';
import { readDeviceFacts } from './page.ts';

const queries = [
  '(color-gamut: srgb)',
  '(color-gamut: p3)',
  '(color-gamut: rec2020)',
  '(dynamic-range: high)',
  '(video-dynamic-range: high)',
  '(pointer: coarse)',
  '(prefers-reduced-motion: reduce)',
];
const framesSampled = 40;
const refreshLimitMs = 1500;

/** A property of an object that not every browser has. */
function read(from: unknown, name: string): unknown {
  return typeof from === 'object' && from ? Reflect.get(from, name) : undefined;
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

/** Calls a method that not every browser has; `null` where it is missing or refused. */
async function ask(from: unknown, name: string, ...args: unknown[]): Promise<unknown> {
  const method = read(from, name);
  if (typeof method !== 'function') return null;
  try {
    const answer: unknown = await Reflect.apply(method, from, args);
    return answer;
  } catch {
    return null;
  }
}

async function agentData(): Promise<unknown> {
  const data = read(navigator, 'userAgentData');
  if (!data) return null;
  const hints = ['platformVersion', 'architecture', 'model', 'fullVersionList'];
  const more = await ask(data, 'getHighEntropyValues', hints);
  return more ?? { brands: read(data, 'brands'), platform: read(data, 'platform') };
}

/** How often the page itself draws. A phone can hold this at 30 while video runs at 60. */
function pageFrameRate(): Promise<number | null> {
  return new Promise((resolve) => {
    const times: number[] = [];
    // A hidden page draws no frames at all, so this must not wait for them.
    const limit = setTimeout(() => resolve(null), refreshLimitMs);
    const frame = (time: number): void => {
      times.push(time);
      if (times.length <= framesSampled) return void requestAnimationFrame(frame);
      clearTimeout(limit);
      const gaps = times.slice(1).map((later, index) => later - (times[index] ?? later));
      const middle = gaps.sort((first, second) => first - second)[Math.floor(gaps.length / 2)];
      resolve(middle ? Math.round(1000 / middle) : null);
    };
    requestAnimationFrame(frame);
  });
}

function webglRenderer(): string | null {
  const context = document.createElement('canvas').getContext('webgl');
  if (!context) return null;
  const names = context.getExtension('WEBGL_debug_renderer_info');
  const renderer: unknown = context.getParameter(
    names?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER,
  );
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return typeof renderer === 'string' ? renderer : null;
}

async function power(): Promise<DeviceDetails['power']> {
  const battery = await ask(navigator, 'getBattery');
  const saveData = read(read(navigator, 'connection'), 'saveData');
  const charging = read(battery, 'charging');
  return {
    saveData: typeof saveData === 'boolean' ? saveData : null,
    charging: typeof charging === 'boolean' ? charging : null,
    batteryLevel: numberOf(read(battery, 'level')),
  };
}

function screenDetails(): Pick<DeviceDetails, 'screen' | 'viewport' | 'mediaQueries'> {
  const { width, height, orientation } = window.screen;
  return {
    screen: {
      width,
      height,
      devicePixelRatio: window.devicePixelRatio,
      orientation: orientation?.type ?? null,
    },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    mediaQueries: Object.fromEntries(
      queries.map((query) => [query, window.matchMedia(query).matches]),
    ),
  };
}

function apis(): DeviceDetails['apis'] {
  return {
    mediaSource: 'MediaSource' in window,
    managedMediaSource: 'ManagedMediaSource' in window,
    mediaCapabilities: 'mediaCapabilities' in navigator,
  };
}

export async function readDeviceDetails(): Promise<DeviceDetails> {
  const facts = await readDeviceFacts();
  const installed = read(navigator, 'standalone') === true;
  return {
    ...readAgent(navigator.userAgent, navigator.maxTouchPoints, 'brave' in navigator),
    userAgent: navigator.userAgent,
    userAgentData: await agentData(),
    ...screenDetails(),
    pageFrameRate: await pageFrameRate(),
    cores: numberOf(navigator.hardwareConcurrency),
    memoryGigabytes: numberOf(read(navigator, 'deviceMemory')),
    touchPoints: navigator.maxTouchPoints,
    webglRenderer: webglRenderer(),
    apis: apis(),
    audioChannels: facts.channels ?? null,
    power: await power(),
    standalone: installed || window.matchMedia('(display-mode: standalone)').matches,
  };
}
