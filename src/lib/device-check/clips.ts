/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export const clipGroups = ['video', 'audio', 'video-old', 'container', 'container-audio'] as const;

export type ClipGroup = (typeof clipGroups)[number];

/** One entry of `clips.json`. A field the clip does not have is `''` or `0`. */
export interface Clip {
  name: string;
  group: ClipGroup;
  codec: string;
  container: string;
  file: string;
  size: string;
  fps: number;
  hdr: string;
  layout: string;
  playlist: string;
}

export type RunMode = 'quick' | 'full';

const quickSizes = ['360p30', '1080p24'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readClip(entry: unknown): Clip | undefined {
  if (!isRecord(entry)) return undefined;
  const group = clipGroups.find((known) => known === entry['group']);
  const name = text(entry['name']);
  const file = text(entry['file']);
  if (!group || !name || !file) return undefined;
  return {
    name,
    group,
    file,
    codec: text(entry['codec']),
    container: text(entry['container']),
    size: text(entry['size']),
    fps: typeof entry['fps'] === 'number' ? entry['fps'] : 0,
    hdr: text(entry['hdr']) || 'sdr',
    layout: text(entry['layout']),
    playlist: text(entry['playlist']),
  };
}

/** Checks `clips.json` once, where it enters the page. */
export function readClips(json: unknown): Clip[] {
  const entries = isRecord(json) && Array.isArray(json['clips']) ? json['clips'] : json;
  if (!Array.isArray(entries)) return [];
  return entries.map(readClip).filter((clip) => clip !== undefined);
}

/** The video format of a core clip: `hevc-hdr10-1080p24` is `hevc-hdr10`. */
export function formatOf(clip: Clip): string {
  const rung = `-${clip.size}${clip.fps}`;
  return clip.name.endsWith(rung) ? clip.name.slice(0, -rung.length) : clip.name;
}

/** The core formats are the ones that go up to 4K. */
function coreFormats(clips: Clip[]): Set<string> {
  return new Set(clips.filter((clip) => clip.size === '2160p').map(formatOf));
}

/** The sound formats that films and series carry most. */
const quickSound = ['aac-lc', 'mp3', 'opus', 'flac', 'ac3', 'eac3', 'dts'];

export function selectClips(clips: Clip[], mode: RunMode): Clip[] {
  if (mode === 'full') return clips;
  const core = coreFormats(clips);
  return clips.filter((clip) => {
    if (clip.group === 'audio') return clip.layout === 'stereo' && quickSound.includes(clip.codec);
    return core.has(formatOf(clip)) && quickSizes.includes(`${clip.size}${clip.fps}`);
  });
}
