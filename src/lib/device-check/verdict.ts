/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';

export type Outcome = 'plays' | 'stutters' | 'no-sound' | 'sound-untested' | 'fails' | 'not-tested';

/** One question put to one browser API, and the answer as it came. */
export interface Asked {
  api: string;
  question: unknown;
  answer: unknown;
}

export interface Claim {
  answer: 'yes' | 'maybe' | 'no';
  smooth?: boolean | undefined;
  asked?: Asked[] | undefined;
}

/** How the clip reached the player: the file itself, the browser's own HLS, or hls.js. */
export type Route = 'file' | 'native-hls' | 'hls-mse' | 'hls-managed';

/** What really happened while the clip ran. */
export interface Measurement {
  error: string;
  /** The clip's file could not be downloaded, so the run says nothing about the format. */
  lost?: boolean | undefined;
  route?: Route | undefined;
  /** From the request to play until the picture or sound moved. */
  startMs?: number | undefined;
  /** Media seconds per wall clock second. */
  speed: number;
  width: number;
  /** `undefined` when the browser does not count video frames. */
  frames: number | undefined;
  dropped: number;
  /** Frames that reached the screen; `undefined` when the browser cannot report them. */
  shown: number | undefined;
  brightness: number | null;
  /** `undefined` when the browser does not count decoded sound. */
  audioBytes: number | undefined;
  /** Loudest sample heard over the whole play time; `undefined` when nothing could listen. */
  peak: number | undefined;
}

export type Difference =
  'smooth-stutters' | 'unsmooth-plays' | 'yes-failed' | 'yes-silent' | 'no-works';

export interface Verdict {
  outcome: Outcome;
  difference: Difference | undefined;
  shownFrames: number;
  expectedFrames: number;
}

export const playSeconds = 3;
const slowestPlayingSpeed = 0.8;
const neededFrameShare = 0.9;
/** No test clip runs below this rate. */
const lowestFrameRate = 24;

function hasSoundOnly(clip: Clip): boolean {
  return clip.group === 'container-audio';
}

function hasPicture(clip: Clip, run: Measurement): boolean {
  if (hasSoundOnly(clip)) return true;
  return run.width > 0 && run.brightness !== 0 && run.frames !== 0;
}

/** Both counts are `0` when there is nothing to count. */
function frameCount(clip: Clip, run: Measurement): Pick<Verdict, 'shownFrames' | 'expectedFrames'> {
  // A frame counter can refresh only once a second, so frames seen on screen come first.
  const counted = run.frames === undefined ? undefined : Math.max(0, run.frames - run.dropped);
  const shownFrames = run.shown ?? counted;
  if (hasSoundOnly(clip) || shownFrames === undefined) return { shownFrames: 0, expectedFrames: 0 };
  return { shownFrames, expectedFrames: (clip.fps || lowestFrameRate) * playSeconds };
}

/** Every test clip carries a tone, so silence means the sound was not decoded. */
function soundOf(run: Measurement): 'heard' | 'silent' | 'unchecked' {
  if (run.peak !== undefined) return run.peak > 0 ? 'heard' : 'silent';
  return run.audioBytes === 0 ? 'silent' : 'unchecked';
}

function outcomeOf(clip: Clip, run: Measurement): Outcome {
  const advances = !run.error && run.speed > slowestPlayingSpeed;
  if (!advances || !hasPicture(clip, run)) return 'fails';
  const sound = soundOf(run);
  if (sound === 'silent') return 'no-sound';
  const { shownFrames, expectedFrames } = frameCount(clip, run);
  if (shownFrames < expectedFrames * neededFrameShare) return 'stutters';
  return sound === 'heard' ? 'plays' : 'sound-untested';
}

/** A sound clip is asked about its sound, so a picture that moves does not answer it. */
function worked(clip: Clip, outcome: Outcome): boolean {
  if (outcome === 'plays' || outcome === 'stutters') return true;
  return outcome === 'sound-untested' && clip.group !== 'audio' && !hasSoundOnly(clip);
}

function differenceOf(clip: Clip, claim: Claim, outcome: Outcome): Difference | undefined {
  if (claim.answer === 'no') return worked(clip, outcome) ? 'no-works' : undefined;
  if (outcome === 'stutters') return claim.smooth ? 'smooth-stutters' : undefined;
  if (claim.answer !== 'yes') return undefined;
  if (outcome === 'plays') return claim.smooth === false ? 'unsmooth-plays' : undefined;
  if (outcome === 'no-sound') return 'yes-silent';
  return outcome === 'fails' ? 'yes-failed' : undefined;
}

const ranking: Outcome[] = ['stutters', 'sound-untested', 'plays'];

/** The better of two runs; between two alike, the one that showed more frames. */
export function betterOf(first: Verdict, second: Verdict): Verdict {
  const step = ranking.indexOf(second.outcome) - ranking.indexOf(first.outcome);
  if (step !== 0) return step > 0 ? second : first;
  return second.shownFrames > first.shownFrames ? second : first;
}

export function judge(clip: Clip, claim: Claim, run: Measurement | undefined): Verdict {
  if (!run || run.lost) {
    return { outcome: 'not-tested', difference: undefined, shownFrames: 0, expectedFrames: 0 };
  }
  const outcome = outcomeOf(clip, run);
  return { outcome, difference: differenceOf(clip, claim, outcome), ...frameCount(clip, run) };
}
