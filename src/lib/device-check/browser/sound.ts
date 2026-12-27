/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Listening {
  /** Keeps the loudest sample so far; call it for as long as the clip plays. */
  sample: () => void;
  peak: () => number;
  release: () => void;
}

export interface Ear {
  /** `undefined` where Web Audio cannot run; the element then stays muted. */
  listen: () => Listening | undefined;
}

const deaf: Ear = { listen: () => undefined };

function listenTo(context: AudioContext, source: AudioNode): Listening {
  // A new analyser per clip: it starts empty, so the clip before cannot be heard in it.
  const analyser = context.createAnalyser();
  analyser.fftSize = 32768;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let loudest = 0;
  return {
    sample: () => {
      analyser.getFloatTimeDomainData(samples);
      loudest = samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), loudest);
    },
    peak: () => loudest,
    release: () => source.disconnect(analyser),
  };
}

const ears = new WeakMap<HTMLVideoElement, Ear>();

function openEar(video: HTMLVideoElement): Ear {
  const context = new AudioContext();
  // This reroutes the sound for good, and nothing is connected to the speakers.
  const source = context.createMediaElementSource(video);
  return {
    listen: () => {
      void context.resume();
      if (context.state !== 'running') return undefined;
      video.muted = false;
      return listenTo(context, source);
    },
  };
}

/** Call this from the click that starts the test: a browser needs it to run Web Audio. */
export function createEar(video: HTMLVideoElement): Ear {
  if (typeof AudioContext !== 'function') return deaf;
  try {
    const ear = ears.get(video) ?? openEar(video);
    ears.set(video, ear);
    return ear;
  } catch {
    return deaf;
  }
}
