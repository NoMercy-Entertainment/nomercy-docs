/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

/** Who reads the clip: the video element by itself, or hls.js. */
export type Way = 'element' | 'hls.js';

/**
 * The ways one clip is played, the deciding one first. A stream follows the player's rule: the
 * browser's own HLS where `supportsNativeHls` says so. hls.js is then measured as well.
 */
export function playWays(stream: boolean, nativeHls: boolean, hlsJs: boolean): Way[] {
  if (!stream) return ['element'];
  if (!nativeHls) return ['hls.js'];
  return hlsJs ? ['element', 'hls.js'] : ['element'];
}
