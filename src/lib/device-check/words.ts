/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { formatOf, type Clip } from './clips.ts';
import type { HdrCodec, HdrProblem, Row, Summary } from './summary.ts';
import type { Claim, Verdict } from './verdict.ts';

export type Translate = (key: string, params?: Record<string, string>) => string;

export interface Report {
  sentences: string[];
  facts: [label: string, value: string][];
  rows: Row[];
}

const codecNames: Record<string, string> = {
  h264: 'H.264',
  'h264-interlaced': 'H.264 interlaced',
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
  cra: 'open GOP',
};

/** The names the table gives the formats that have no profile word of their own. */
const plainFormats: Record<string, string> = {
  'h264-high': 'H.264',
  'hevc-main': 'HEVC 8-bit',
  'hevc-main10': 'HEVC 10-bit',
};

export function codecName(codec: string): string {
  return codecNames[codec] ?? codec.toUpperCase();
}

function profiledName(clip: Clip): string {
  const words = formatOf(clip).split('-').slice(1);
  const profile = words.map((word) => profileNames[word] ?? word);
  return [codecName(clip.codec), ...profile].join(' ');
}

export function formatName(clip: Clip): string {
  return plainFormats[formatOf(clip)] ?? profiledName(clip);
}

function videoLabel(clip: Clip, t: Translate): string {
  const name = profiledName(clip);
  return t('deviceCheck.label.video', { name, size: clip.size, fps: String(clip.fps) });
}

export function clipLabel(clip: Clip, t: Translate): string {
  const codec = codecName(clip.codec);
  const type = clip.container.toUpperCase();
  if (clip.group === 'video') return videoLabel(clip, t);
  if (clip.group === 'video-old') return t('deviceCheck.label.old', { codec });
  if (clip.group === 'container') return t('deviceCheck.label.container', { type });
  if (clip.group === 'container-audio') return t('deviceCheck.label.music', { type });
  return t('deviceCheck.label.sound', { codec, layout: clip.layout });
}

export function claimWord(claim: Claim, t: Translate): string {
  if (claim.answer === 'maybe') return t('deviceCheck.claim.maybe');
  if (claim.answer === 'no') return t('deviceCheck.claim.no');
  if (claim.smooth === undefined) return t('deviceCheck.claim.yes');
  return t(claim.smooth ? 'deviceCheck.claim.smooth' : 'deviceCheck.claim.notSmooth');
}

/** Why a clip was not downloaded; an HTTP status stays as the host said it. */
export function lostReason(error: string, t: Translate): string {
  if (error === 'timeout') return t('deviceCheck.lost.timeout');
  return error === 'network' ? t('deviceCheck.lost.network') : error;
}

/** What a mark alone does not say about a clip. */
export function differenceSentence(row: Row, t: Translate): string {
  const run = row.runs?.at(-1);
  if (run?.lost) return t('deviceCheck.lost.note', { reason: lostReason(run.error, t) });
  const { difference, shownFrames, expectedFrames } = row.verdict;
  if (!difference) return '';
  const counts = { shown: String(shownFrames), expected: String(expectedFrames) };
  return t(`deviceCheck.difference.${difference}`, counts);
}

export function joinNames(names: string[], t: Translate): string {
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

function problemWords(problem: HdrProblem, t: Translate): string {
  const words = t(`deviceCheck.summary.hdr.word.${problem.outcome}`);
  if (!problem.sizes.length) return words;
  const sizes = joinNames(problem.sizes, t);
  return t('deviceCheck.summary.hdr.where', { problem: words, sizes });
}

function codecProblems(entry: HdrCodec, t: Translate): string {
  const problems = joinNames(
    entry.problems.map((problem) => problemWords(problem, t)),
    t,
  );
  return t('deviceCheck.summary.hdr.codec', { codec: entry.codec, problems });
}

/** One outcome for every HDR10 clip of every codec, so no codec needs naming. */
function sameEverywhere(codecs: HdrCodec[]): HdrProblem['outcome'] | undefined {
  const outcome = codecs[0]?.problems[0]?.outcome;
  const same = codecs.every(
    ({ problems }) =>
      problems.length === 1 && problems[0]?.outcome === outcome && !problems[0]?.sizes.length,
  );
  return same ? outcome : undefined;
}

function hdrSentence(codecs: HdrCodec[], t: Translate): string {
  const broken = codecs.filter((entry) => entry.problems.length);
  if (!broken.length) return t('deviceCheck.summary.hdr.plays');
  const everywhere = sameEverywhere(codecs);
  if (everywhere) return t(`deviceCheck.summary.hdr.${everywhere}`);
  const problems = broken.map((entry) => codecProblems(entry, t)).join('; ');
  const good = codecs.filter((entry) => !entry.problems.length).map((entry) => entry.codec);
  if (!good.length) return t('deviceCheck.summary.hdr.none', { problems });
  return t('deviceCheck.summary.hdr.some', { codecs: joinNames(good, t), problems });
}

/** A run with gaps speaks of the clips it tested, never of what the device can do. */
function partialSentences(summary: Summary, t: Translate, tested: number): string[] {
  const played = summary.codecs.flatMap((reach) => reach.codecs);
  const many = tested === 1 ? 'one' : 'many';
  const verb = played.length === 1 ? 'one' : 'many';
  const params = { count: String(tested), codecs: joinNames(played, t) };
  const first = played.length
    ? t(`deviceCheck.summary.partial.${many}.${verb}`, params)
    : t(`deviceCheck.summary.partial.${many}.none`, params);
  const missing = summary.missing.map((codec) =>
    t('deviceCheck.summary.partial.missing', { codec }),
  );
  return [first, ...missing];
}

function uncheckedSentences(summary: Summary, t: Translate): string[] {
  return summary.unchecked.map(({ part, all }) => {
    const clips = t(`deviceCheck.summary.unchecked.${all ? 'all' : 'some'}.${part}`);
    return t('deviceCheck.summary.unchecked', { clips });
  });
}

function tallySentences(summary: Summary, t: Translate): string[] {
  return (['sound', 'containers'] as const).flatMap((kind) => {
    const { plays, total } = summary[kind];
    const some = summary.unchecked.some((entry) => entry.part === kind);
    const key = `deviceCheck.summary.${kind}${some ? '.checked' : ''}`;
    return total ? [t(key, { plays: String(plays), total: String(total) })] : [];
  });
}

function differSentences(count: number, t: Translate, partial: boolean): string[] {
  if (count === 0) return partial ? [] : [t('deviceCheck.summary.agree')];
  const key = count === 1 ? 'deviceCheck.summary.differ.one' : 'deviceCheck.summary.differ.many';
  return [t(key, { count: String(count) })];
}

/** `partialOf` is the number of clips tested when the run has gaps. */
export function summarySentences(summary: Summary, t: Translate, partialOf?: number): string[] {
  const partial = partialOf !== undefined;
  const reach = partial ? partialSentences(summary, t, partialOf) : codecSentences(summary, t);
  const hdr = !partial && summary.hdr10.length ? [hdrSentence(summary.hdr10, t)] : [];
  return [
    ...reach,
    ...hdr,
    ...uncheckedSentences(summary, t),
    ...tallySentences(summary, t),
    ...differSentences(summary.differences, t, partial),
  ];
}

function reportLine(row: Row, t: Translate): string {
  const line = t('deviceCheck.report.line', {
    format: clipLabel(row.clip, t),
    outcome: t(`deviceCheck.outcome.${row.verdict.outcome}`),
    claim: claimWord(row.claim, t),
  });
  const note = differenceSentence(row, t);
  return [line, note, attemptWords(row.attempts, t)].filter(Boolean).join(' ');
}

function attemptWords(attempts: Verdict[] | undefined, t: Translate): string {
  if (!attempts) return '';
  const runs = attempts.map((run) =>
    t('deviceCheck.report.attempt', {
      outcome: t(`deviceCheck.outcome.${run.outcome}`),
      shown: String(run.shownFrames),
      expected: String(run.expectedFrames),
    }),
  );
  return t('deviceCheck.report.twice', { runs: joinNames(runs, t) });
}

export function plainReport(report: Report, t: Translate): string {
  const facts = report.facts.map(([label, value]) => `${label}: ${value}`);
  const rows = report.rows.map((row) => reportLine(row, t));
  return [t('deviceCheck.report.title'), ...report.sentences, '', ...facts, '', ...rows].join('\n');
}
