/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FrameSource {
  requestVideoFrameCallback?: (
    callback: (now: number, frame: { presentedFrames: number }) => void,
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
}

/** Starts counting; the returned function stops and gives the count, or `undefined`. */
export function countShown(video: FrameSource): () => number | undefined {
  if (!video.requestVideoFrameCallback) return () => undefined;
  // The browser starts its counter again after a decode error, so each stretch is counted alone.
  let earlier = 0;
  let first: number | undefined;
  let last = 0;
  let handle = 0;
  const stretch = (): number => (first === undefined ? 0 : last - first + 1);
  const next = (_now: number, frame: { presentedFrames: number }): void => {
    if (frame.presentedFrames < last) {
      earlier += stretch();
      first = undefined;
    }
    first ??= frame.presentedFrames;
    last = frame.presentedFrames;
    handle = video.requestVideoFrameCallback?.(next) ?? 0;
  };
  handle = video.requestVideoFrameCallback(next);
  return () => {
    video.cancelVideoFrameCallback?.(handle);
    return earlier + stretch();
  };
}
