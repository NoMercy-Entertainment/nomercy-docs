/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from './clips.ts';
import { parseStreamLine, type StreamLine } from './playlist.ts';

export type Question =
  | {
      kind: 'decoding';
      contentType: string;
      width: number;
      height: number;
      framerate: number;
      bitrate: number;
      transfer: 'pq' | 'hlg' | undefined;
    }
  | { kind: 'element'; mime: string };

const fileTypes: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
  avi: 'video/x-msvideo',
  flv: 'video/x-flv',
  wmv: 'video/x-ms-wmv',
  ogv: 'video/ogg',
  '3gp': 'video/3gpp',
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg; codecs="opus"',
  mka: 'audio/x-matroska',
  aac: 'audio/aac',
  'hls-ts': 'application/vnd.apple.mpegurl',
  'hls-fmp4': 'application/vnd.apple.mpegurl',
  dash: 'application/dash+xml',
};

const soundCodecs: Record<string, string> = {
  'aac-lc': 'mp4a.40.2',
  'he-aac': 'mp4a.40.5',
  'he-aac-v2': 'mp4a.40.29',
  mp3: 'mp4a.6B',
  opus: 'opus',
  vorbis: 'vorbis',
  flac: 'flac',
  alac: 'alac',
  pcm: 'pcm',
  ac3: 'ac-3',
  eac3: 'ec-3',
  truehd: 'mlpa',
  dts: 'dtsc',
};

function decodingQuestion(clip: Clip, line: StreamLine): Question {
  const hdrTransfer = clip.hdr === 'hlg' ? 'hlg' : 'pq';
  return {
    kind: 'decoding',
    contentType: `video/mp4; codecs="${line.codecs[0] ?? ''}"`,
    width: line.width,
    height: line.height,
    framerate: line.frameRate,
    bitrate: line.bitrate,
    transfer: clip.hdr === 'sdr' ? undefined : hdrTransfer,
  };
}

function soundMime(clip: Clip): string {
  const codec = soundCodecs[clip.codec];
  const fileType = clip.container === 'mkv' ? 'audio/x-matroska' : 'audio/mp4';
  if (clip.container === 'ts') return 'video/mp2t';
  return codec ? `${fileType}; codecs="${codec}"` : fileType;
}

/** What to ask the browser about one clip, before it plays. */
export function buildQuestion(clip: Clip): Question {
  const line = parseStreamLine(clip.playlist);
  if (line) return decodingQuestion(clip, line);
  if (clip.group === 'audio') return { kind: 'element', mime: soundMime(clip) };
  return { kind: 'element', mime: fileTypes[clip.container] ?? clip.container };
}
