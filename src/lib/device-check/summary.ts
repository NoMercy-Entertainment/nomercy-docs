/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import type { Claim, Outcome, Verdict } from './verdict.ts';

export interface Row {
  clip: Clip;
  claim: Claim;
  verdict: Verdict;
}

/** The words the page and the text copy use for one codec reach. */
export interface CodecReach {
  codecs: string[];
  size: string;
  fps: number;
}

export interface Tally {
  plays: number;
  total: number;
}

export interface Summary {
  codecs: CodecReach[];
  missing: string[];
  hdr10: 'plays' | 'stutters' | 'fails' | 'not-tested';
  sound: Tally;
  containers: Tally;
  differences: number;
  soundUntested: boolean;
}

/** The picture ran at full speed, whatever became of the sound. */
const goodPicture: Outcome[] = ['plays', 'no-sound', 'sound-untested'];

const codecNames: Record<string, string> = {
  h264: 'H.264',
  hevc: 'HEVC',
  av1: 'AV1',
  vp9: 'VP9',
};
const sizeNames: Record<string, string> = { '2160p': '4K' };

function rank(clip: Clip): number {
  return Number.parseInt(clip.size, 10) * 1000 + clip.fps;
}

function highestPlayed(rows: Row[], codec: string): Clip | undefined {
  const played = rows
    .filter((row) => row.clip.codec === codec && goodPicture.includes(row.verdict.outcome))
    .map((row) => row.clip);
  return played.sort((first, second) => rank(second) - rank(first))[0];
}

function reachOfCodecs(rows: Row[]): { codecs: CodecReach[]; missing: string[] } {
  const video = rows.filter((row) => row.clip.group === 'video');
  const reaches = new Map<string, CodecReach>();
  const missing: string[] = [];
  for (const codec of new Set(video.map((row) => row.clip.codec))) {
    const name = codecNames[codec] ?? codec;
    const best = highestPlayed(video, codec);
    if (!best) {
      missing.push(name);
      continue;
    }
    const key = `${best.size}${best.fps}`;
    const size = sizeNames[best.size] ?? best.size;
    const reach = reaches.get(key) ?? { codecs: [], size, fps: best.fps };
    reaches.set(key, { ...reach, codecs: [...reach.codecs, name] });
  }
  return { codecs: [...reaches.values()], missing };
}

function hdrOutcome(rows: Row[]): Summary['hdr10'] {
  const outcomes = new Set<Outcome>(
    rows.filter((row) => row.clip.hdr === 'hdr10').map((row) => row.verdict.outcome),
  );
  if (goodPicture.some((outcome) => outcomes.has(outcome))) return 'plays';
  if (outcomes.has('stutters')) return 'stutters';
  return outcomes.has('fails') ? 'fails' : 'not-tested';
}

function tally(rows: Row[], groups: Clip['group'][]): Tally {
  const unknown: Outcome[] = ['not-tested', 'sound-untested'];
  const tested = rows.filter(
    (row) => groups.includes(row.clip.group) && !unknown.includes(row.verdict.outcome),
  );
  const plays = tested.filter((row) => row.verdict.outcome === 'plays').length;
  return { plays, total: tested.length };
}

export function summarize(rows: Row[]): Summary {
  return {
    ...reachOfCodecs(rows.filter((row) => row.verdict.outcome !== 'not-tested')),
    hdr10: hdrOutcome(rows),
    sound: tally(rows, ['audio', 'container-audio']),
    containers: tally(rows, ['container']),
    differences: rows.filter((row) => row.verdict.difference).length,
    soundUntested: rows.some((row) => row.verdict.outcome === 'sound-untested'),
  };
}
