/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StreamLine {
  codecs: string[];
  width: number;
  height: number;
  frameRate: number;
  bitrate: number;
}

const attributePattern = /([A-Z-]+)=(?:"([^"]*)"|([^,]*))/g;

function readAttributes(line: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of line.matchAll(attributePattern)) {
    const name = match[1];
    if (name) attributes.set(name, match[2] ?? match[3] ?? '');
  }
  return attributes;
}

/** Reads the `#EXT-X-STREAM-INF` line of a master playlist. */
export function parseStreamLine(line: string): StreamLine | undefined {
  const attributes = readAttributes(line);
  const codecs = attributes.get('CODECS');
  if (!codecs) return undefined;
  const [width, height] = (attributes.get('RESOLUTION') ?? '').split('x').map(Number);
  return {
    codecs: codecs.split(','),
    width: width || 0,
    height: height || 0,
    frameRate: Number(attributes.get('FRAME-RATE') ?? 0),
    bitrate: Number(attributes.get('AVERAGE-BANDWIDTH') ?? attributes.get('BANDWIDTH') ?? 0),
  };
}
