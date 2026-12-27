/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import type { Measurement } from './verdict.ts';

export const streamLine =
  '#EXT-X-STREAM-INF:BANDWIDTH=990372,AVERAGE-BANDWIDTH=927771,RESOLUTION=640x360,' +
  'FRAME-RATE=30.000,CODECS="avc1.64001e,mp4a.40.2",VIDEO-RANGE=SDR,CLOSED-CAPTIONS=NONE';

export function clip(over: Partial<Clip> = {}): Clip {
  return {
    name: 'h264-high-360p30',
    group: 'video',
    codec: 'h264',
    container: 'hls-fmp4',
    file: 'h264-high-360p30/master.m3u8',
    size: '360p',
    fps: 30,
    hdr: 'sdr',
    layout: '',
    playlist: streamLine,
    ...over,
  };
}

/** A measurement of a clip that played cleanly: 3 seconds at 30 frames per second. */
export function measured(over: Partial<Measurement> = {}): Measurement {
  return {
    error: '',
    speed: 1,
    width: 640,
    frames: 91,
    dropped: 1,
    shown: undefined,
    brightness: 120,
    audioBytes: 55000,
    peak: 0.2,
    ...over,
  };
}
