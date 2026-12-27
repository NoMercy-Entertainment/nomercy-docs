/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import type { Row } from './summary.ts';
import {
  betterOf,
  judge,
  type Claim,
  type Measurement,
  type Route,
  type Verdict,
} from './verdict.ts';
import type { Way } from './ways.ts';

export interface RunParts {
  ask: (clip: Clip) => Promise<Claim>;
  /** The ways this browser plays the clip, the deciding one first. */
  ways: (clip: Clip) => Promise<Way[]>;
  play: (clip: Clip, signal: AbortSignal, way: Way) => Promise<Measurement>;
  /** Resolves when the page shows, with a signal that aborts when it hides again. */
  visible: (stop: AbortSignal) => Promise<AbortSignal>;
  started: (clip: Clip, index: number) => void;
  finished: (row: Row) => void;
}

async function playWhileVisible(
  clip: Clip,
  way: Way,
  parts: RunParts,
  stop: AbortSignal,
  spoiled: () => void = () => undefined,
): Promise<Measurement | undefined> {
  while (!stop.aborted) {
    const hidden = await parts.visible(stop);
    if (stop.aborted) return undefined;
    const run = await parts.play(clip, AbortSignal.any([stop, hidden]), way);
    // A clip that ran in a hidden page stutters for the wrong reason, so it plays again.
    if (!hidden.aborted && !stop.aborted) return run;
    if (!stop.aborted) spoiled();
  }
  return undefined;
}

type Play = () => Promise<Verdict | undefined>;

/** One stutter can be the machine's doing, so a stuttering clip gets a second run. */
async function measure(play: Play): Promise<Pick<Row, 'verdict' | 'attempts'> | undefined> {
  const first = await play();
  if (first?.outcome !== 'stutters') return first && { verdict: first };
  const second = await play();
  return second && { verdict: betterOf(first, second), attempts: [first, second] };
}

type Believe = (run: Measurement) => Measurement;

/** Leaves out of a measurement what this browser has not proven it can measure. */
function believer(readsPicture: boolean): Believe {
  // Some browsers hand Web Audio nothing from a stream, so only a heard route can prove silence.
  const heard = new Set<Route | undefined>();
  return (run) => {
    if ((run.peak ?? 0) > 0) heard.add(run.route);
    const peak = run.peak === 0 && !heard.has(run.route) ? undefined : run.peak;
    return { ...run, peak, brightness: readsPicture ? run.brightness : null };
  };
}

/** Everything known of one clip once it has played; `undefined` when the run was stopped. */
async function testClip(
  clip: Clip,
  parts: RunParts,
  stop: AbortSignal,
  believe: Believe,
): Promise<Row | undefined> {
  const claim = await parts.ask(clip);
  const [decides = 'element', other] = await parts.ways(clip);
  const runs: Measurement[] = [];
  let interrupted = 0;
  const play = (way: Way): Promise<Measurement | undefined> =>
    playWhileVisible(clip, way, parts, stop, () => (interrupted += 1));
  const result = await measure(async () => {
    const run = await play(decides);
    if (!run) return undefined;
    runs.push(run);
    return judge(clip, claim, believe(run));
  });
  if (!result) return undefined;
  // Kept beside the deciding plays; a clip that could not be downloaded would only be lost again.
  const measured = result.verdict.outcome !== 'not-tested';
  const otherRoute = other && measured ? await play(other) : undefined;
  return { clip, claim, ...result, runs, ...(otherRoute && { otherRoute }), interrupted };
}

export async function runClips(clips: Clip[], parts: RunParts, stop: AbortSignal): Promise<void> {
  // The first clip plays while the page is still settling, so its result is thrown away.
  const [warmUp] = clips;
  const [way = 'element'] = warmUp ? await parts.ways(warmUp) : [];
  const first = warmUp && (await playWhileVisible(warmUp, way, parts, stop));
  // Some browsers read every hardware-decoded picture back as black, so only a proven read counts.
  const believe = believer((first?.brightness ?? 0) > 0);
  if (first) believe(first);
  for (const [index, clip] of clips.entries()) {
    if (stop.aborted) return;
    parts.started(clip, index);
    const row = await testClip(clip, parts, stop, believe);
    if (!row) return;
    parts.finished(row);
  }
}
