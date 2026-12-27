/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { formatOf, type Clip } from './clips.ts';
import type { Row, Summary } from './summary.ts';
import type { Claim } from './verdict.ts';

export type Translate = (key: string, params?: Record<string, string>) => string;

export interface Report {
  sentences: string[];
  facts: [label: string, value: string][];
  rows: Row[];
}

const codecNames: Record<string, string> = {
  h264: 'H.264',
  hevc: 'HEVC',
  av1: 'AV1',
  vp9: 'VP9',
  vp8: 'VP8',
  mpeg1: 'MPEG-1',
  mpeg2: 'MPEG-2',
  'mpeg4-asp': 'MPEG-4 Part 2',
  h263: 'H.263',
  wmv2: 'WMV2',
  prores: 'ProRes',
  theora: 'Theora',
  mjpeg: 'Motion JPEG',
  'aac-lc': 'AAC-LC',
  'he-aac': 'HE-AAC',
  'he-aac-v2': 'HE-AAC v2',
  mp3: 'MP3',
  mp2: 'MP2',
  opus: 'Opus',
  vorbis: 'Vorbis',
  flac: 'FLAC',
  alac: 'ALAC',
  pcm: 'PCM',
  ac3: 'AC-3',
  eac3: 'E-AC-3',
  truehd: 'TrueHD',
  dts: 'DTS',
  wma: 'WMA',
};

const profileNames: Record<string, string> = {
  high: 'High',
  main: 'Main',
  main10: 'Main 10',
  baseline: 'Baseline',
  high10: 'High 10',
  hdr10: 'HDR10',
  hlg: 'HLG',
  '8bit': '8-bit',
  '10bit': '10-bit',
  '422': '4:2:2',
  '444': '4:4:4',
  interlaced: 'interlaced',
};

const layoutNames: Record<string, string> = { stereo: 'stereo', '51': '5.1', '71': '7.1' };

function codecName(codec: string): string {
  return codecNames[codec] ?? codec.toUpperCase();
}

function videoLabel(clip: Clip, t: Translate): string {
  const words = formatOf(clip).split('-').slice(1);
  const profile = words.map((word) => profileNames[word] ?? word);
  const name = [codecName(clip.codec), ...profile].join(' ');
  return t('deviceCheck.label.video', { name, size: clip.size, fps: String(clip.fps) });
}

export function clipLabel(clip: Clip, t: Translate): string {
  const codec = codecName(clip.codec);
  const type = clip.container.toUpperCase();
  if (clip.group === 'video') return videoLabel(clip, t);
  if (clip.group === 'video-old') return t('deviceCheck.label.old', { codec });
  if (clip.group === 'container') return t('deviceCheck.label.container', { type });
  if (clip.group === 'container-audio') return t('deviceCheck.label.music', { type });
  const layout = layoutNames[clip.layout] ?? clip.layout;
  return t('deviceCheck.label.sound', { codec, layout });
}

export function claimWord(claim: Claim, t: Translate): string {
  if (claim.answer === 'maybe') return t('deviceCheck.claim.maybe');
  if (claim.answer === 'no') return t('deviceCheck.claim.no');
  if (claim.smooth === undefined) return t('deviceCheck.claim.yes');
  return t(claim.smooth ? 'deviceCheck.claim.smooth' : 'deviceCheck.claim.notSmooth');
}

export function differenceSentence(row: Row, t: Translate): string {
  const { difference, shownFrames, expectedFrames } = row.verdict;
  if (!difference) return '';
  const counts = { shown: String(shownFrames), expected: String(expectedFrames) };
  return t(`deviceCheck.difference.${difference}`, counts);
}

function joinNames(names: string[], t: Translate): string {
  const last = names.at(-1) ?? '';
  const rest = names.slice(0, -1).join(', ');
  return rest ? t('deviceCheck.join', { rest, last }) : last;
}

function codecSentences(summary: Summary, t: Translate): string[] {
  const reaches = summary.codecs.map((reach) =>
    t('deviceCheck.summary.reach', {
      codecs: joinNames(reach.codecs, t),
      size: reach.size,
      fps: String(reach.fps),
    }),
  );
  const missing = summary.missing.map((codec) => t('deviceCheck.summary.missing', { codec }));
  return [...reaches, ...missing];
}

export function summarySentences(summary: Summary, t: Translate): string[] {
  const sentences = codecSentences(summary, t);
  if (summary.hdr10 !== 'not-tested') sentences.push(t(`deviceCheck.summary.hdr.${summary.hdr10}`));
  if (summary.soundUntested) sentences.push(t('deviceCheck.summary.soundUntested'));
  for (const kind of ['sound', 'containers'] as const) {
    const { plays, total } = summary[kind];
    const params = { plays: String(plays), total: String(total) };
    if (total) sentences.push(t(`deviceCheck.summary.${kind}`, params));
  }
  const count = summary.differences;
  if (count === 0) return [...sentences, t('deviceCheck.summary.agree')];
  const key = count === 1 ? 'deviceCheck.summary.differ.one' : 'deviceCheck.summary.differ.many';
  return [...sentences, t(key, { count: String(count) })];
}

function reportLine(row: Row, t: Translate): string {
  const line = t('deviceCheck.report.line', {
    format: clipLabel(row.clip, t),
    outcome: t(`deviceCheck.outcome.${row.verdict.outcome}`),
    claim: claimWord(row.claim, t),
  });
  const note = differenceSentence(row, t);
  return note ? `${line} ${note}` : line;
}

export function plainReport(report: Report, t: Translate): string {
  const facts = report.facts.map(([label, value]) => `${label}: ${value}`);
  const rows = report.rows.map((row) => reportLine(row, t));
  return [t('deviceCheck.report.title'), ...report.sentences, '', ...facts, '', ...rows].join('\n');
}
