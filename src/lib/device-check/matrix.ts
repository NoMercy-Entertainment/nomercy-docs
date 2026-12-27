/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { formatOf, type Clip } from './clips.ts';
import type { Row } from './summary.ts';

export interface Line {
  name: string;
  /** One per column; `undefined` where that format has no clip. */
  cells: (Row | undefined)[];
}

export interface Grid {
  columns: string[];
  lines: Line[];
}

export interface Matrix {
  video: Grid;
  sound: Grid;
  /** Containers, old codecs and rare video profiles. */
  others: Row[];
}

/** The video formats of the table, in reading order. */
const videoFormats = [
  'h264-high',
  'hevc-main',
  'hevc-main10',
  'hevc-hdr10',
  'hevc-hlg',
  'av1-8bit',
  'av1-10bit',
  'av1-hdr10',
  'av1-hlg',
  'vp9-8bit',
  'vp9-10bit',
];
const layouts = ['stereo', '5.1', '7.1'];

function rank(clip: Clip): number {
  return Number.parseInt(clip.size, 10) * 1000 + clip.fps;
}

function rung(clip: Clip): string {
  return `${clip.size}${clip.fps}`;
}

function grid(
  rows: Row[],
  columns: string[],
  lineOf: (clip: Clip) => string,
  columnOf: (clip: Clip) => string,
): Grid {
  const names = [...new Set(rows.map((row) => lineOf(row.clip)))];
  const lines = names.map((name) => {
    const mine = rows.filter((row) => lineOf(row.clip) === name);
    const cells = columns.map((column) => mine.find((row) => columnOf(row.clip) === column));
    return { name, cells };
  });
  return { columns, lines };
}

function videoGrid(rows: Row[]): Grid {
  const ordered = [...rows].sort(
    (first, second) =>
      videoFormats.indexOf(formatOf(first.clip)) - videoFormats.indexOf(formatOf(second.clip)),
  );
  const bySize = [...rows].sort((first, second) => rank(first.clip) - rank(second.clip));
  const columns = [...new Set(bySize.map((row) => rung(row.clip)))];
  return grid(ordered, columns, formatOf, rung);
}

function soundGrid(rows: Row[]): Grid {
  const columns = layouts.filter((layout) => rows.some((row) => row.clip.layout === layout));
  return grid(
    rows,
    columns,
    (clip) => clip.codec,
    (clip) => clip.layout,
  );
}

function isTableVideo(clip: Clip): boolean {
  return clip.group === 'video' && videoFormats.includes(formatOf(clip));
}

export function buildMatrix(rows: Row[]): Matrix {
  const video = rows.filter((row) => isTableVideo(row.clip));
  const sound = rows.filter((row) => row.clip.group === 'audio');
  const others = rows.filter((row) => !isTableVideo(row.clip) && row.clip.group !== 'audio');
  return { video: videoGrid(video), sound: soundGrid(sound), others };
}
