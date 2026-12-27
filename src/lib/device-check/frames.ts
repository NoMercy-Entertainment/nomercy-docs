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
  let first: number | undefined;
  let last = 0;
  let handle = 0;
  const next = (_now: number, frame: { presentedFrames: number }): void => {
    first ??= frame.presentedFrames;
    last = frame.presentedFrames;
    handle = video.requestVideoFrameCallback?.(next) ?? 0;
  };
  handle = video.requestVideoFrameCallback(next);
  return () => {
    video.cancelVideoFrameCallback?.(handle);
    return first === undefined ? 0 : last - first + 1;
  };
}
