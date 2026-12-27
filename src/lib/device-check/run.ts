/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import type { Row } from './summary.ts';
import { judge, type Claim, type Measurement } from './verdict.ts';

export interface RunParts {
  ask: (clip: Clip) => Promise<Claim>;
  play: (clip: Clip, signal: AbortSignal) => Promise<Measurement>;
  /** Resolves when the page shows, with a signal that aborts when it hides again. */
  visible: (stop: AbortSignal) => Promise<AbortSignal>;
  started: (clip: Clip, index: number) => void;
  finished: (row: Row) => void;
}

async function playWhileVisible(
  clip: Clip,
  parts: RunParts,
  stop: AbortSignal,
): Promise<Measurement | undefined> {
  while (!stop.aborted) {
    const hidden = await parts.visible(stop);
    if (stop.aborted) return undefined;
    const run = await parts.play(clip, AbortSignal.any([stop, hidden]));
    // A clip that ran in a hidden page stutters for the wrong reason, so it plays again.
    if (!hidden.aborted && !stop.aborted) return run;
  }
  return undefined;
}

export async function runClips(clips: Clip[], parts: RunParts, stop: AbortSignal): Promise<void> {
  // The first clip plays while the page is still settling, so its result is thrown away.
  const [warmUp] = clips;
  const first = warmUp && (await playWhileVisible(warmUp, parts, stop));
  // Some browsers read every hardware-decoded picture back as black, so only a proven read counts.
  const readsPicture = (first?.brightness ?? 0) > 0;
  for (const [index, clip] of clips.entries()) {
    if (stop.aborted) return;
    parts.started(clip, index);
    const claim = await parts.ask(clip);
    const measurement = await playWhileVisible(clip, parts, stop);
    if (!measurement) return;
    const seen = readsPicture ? measurement : { ...measurement, brightness: null };
    parts.finished({ clip, claim, verdict: judge(clip, claim, seen) });
  }
}
