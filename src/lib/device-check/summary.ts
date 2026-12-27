/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import type { Claim, Measurement, Outcome, Verdict } from './verdict.ts';

export interface Row {
  clip: Clip;
  claim: Claim;
  verdict: Verdict;
  /** Every play that counted, raw. */
  runs?: Measurement[];
  /** The one play through the other route, where there are two; it decides nothing. */
  otherRoute?: Measurement;
  /** Plays thrown away because the page was hidden while they ran. */
  interrupted?: number;
  /** Both verdicts of a clip that stuttered and was played again. */
  attempts?: Verdict[];
}

export interface HdrProblem {
  outcome: 'stutters' | 'fails';
  /** Empty when every HDR10 clip of the codec has this problem. */
  sizes: string[];
}

export interface HdrCodec {
  codec: string;
  cells: number;
  problems: HdrProblem[];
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
  hdr10: HdrCodec[];
  sound: Tally;
  containers: Tally;
  differences: number;
  unchecked: Unchecked[];
}

export type SoundPart = 'video' | 'sound' | 'containers';

export interface Unchecked {
  part: SoundPart;
  /** Every tested clip of the part, not only some. */
  all: boolean;
}

const soundParts: [SoundPart, Clip['group'][]][] = [
  ['video', ['video', 'video-old']],
  ['sound', ['audio', 'container-audio']],
  ['containers', ['container']],
];

function uncheckedParts(rows: Row[]): Unchecked[] {
  return soundParts.flatMap(([part, groups]) => {
    const mine = rows.filter(
      (row) => groups.includes(row.clip.group) && row.verdict.outcome !== 'not-tested',
    );
    const untested = mine.filter((row) => row.verdict.outcome === 'sound-untested').length;
    return untested ? [{ part, all: untested === mine.length }] : [];
  });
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

/** `4K`, or `1080p at 60 fps` where the same size was tested at more than one rate. */
function sizeWords(clip: Clip, all: Row[]): string {
  const rates = new Set(
    all.filter((row) => row.clip.size === clip.size).map((row) => row.clip.fps),
  );
  const size = sizeNames[clip.size] ?? clip.size;
  return rates.size > 1 ? `${size} at ${clip.fps} fps` : size;
}

function hdrProblems(mine: Row[]): HdrProblem[] {
  return (['stutters', 'fails'] as const).flatMap((outcome) => {
    const bad = mine.filter((row) => row.verdict.outcome === outcome);
    if (!bad.length) return [];
    const everywhere = bad.length === mine.length;
    return [{ outcome, sizes: everywhere ? [] : bad.map((row) => sizeWords(row.clip, mine)) }];
  });
}

function hdrByCodec(rows: Row[]): HdrCodec[] {
  const hdr = rows.filter(
    (row) => row.clip.hdr === 'hdr10' && row.verdict.outcome !== 'not-tested',
  );
  return [...new Set(hdr.map((row) => row.clip.codec))].map((codec) => {
    const mine = hdr.filter((row) => row.clip.codec === codec);
    return { codec: codecNames[codec] ?? codec, cells: mine.length, problems: hdrProblems(mine) };
  });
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
    hdr10: hdrByCodec(rows),
    sound: tally(rows, ['audio', 'container-audio']),
    containers: tally(rows, ['container']),
    differences: rows.filter((row) => row.verdict.difference).length,
    unchecked: uncheckedParts(rows),
  };
}
