/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Row } from './summary.ts';
import { clipLabel, codecName, formatName, joinNames, type Translate } from './words.ts';

interface Subject {
  name: string;
  /** The size or sound layout; `''` for a clip that has only one. */
  place: string;
  /** Which sentence joins the name to its places. */
  link: 'at' | 'in';
}

interface Group {
  sentence: string;
  places: string[];
  names: string[];
  link: Subject['link'];
}

/** The shares a reader can picture; a ratio below `under` gets that word. */
const shares = [
  { under: 0.15, word: 'none' },
  { under: 0.4, word: 'quarter' },
  { under: 0.65, word: 'half' },
  { under: Infinity, word: 'most' },
];

function sentenceOf(row: Row, t: Translate): string {
  const { difference, shownFrames, expectedFrames } = row.verdict;
  const ratio = expectedFrames ? shownFrames / expectedFrames : 0;
  const share = shares.find((step) => ratio < step.under)?.word ?? 'most';
  const words = difference === 'smooth-stutters' ? t(`deviceCheck.share.${share}`) : '';
  return t(`deviceCheck.wrong.${difference}`, { share: words });
}

function subjectOf(row: Row, t: Translate): Subject {
  const { clip } = row;
  if (clip.group === 'video') {
    const size = clip.size === '2160p' ? '4K' : clip.size;
    const place = t('deviceCheck.wrong.rung', { size, fps: String(clip.fps) });
    return { name: formatName(clip), place, link: 'at' };
  }
  if (clip.group !== 'audio') return { name: clipLabel(clip, t), place: '', link: 'in' };
  const name = t('deviceCheck.wrong.sound', { codec: codecName(clip.codec) });
  return { name, place: clip.layout, link: 'in' };
}

/** First the sizes of each format, then the formats that share sizes and sentence. */
function grouped(rows: Row[], t: Translate): Group[] {
  const byName = new Map<string, Omit<Group, 'names'> & { name: string }>();
  for (const row of rows.filter((entry) => entry.verdict.difference)) {
    const { name, place, link } = subjectOf(row, t);
    const sentence = sentenceOf(row, t);
    const found = byName.get(`${name}|${sentence}`) ?? { name, sentence, link, places: [] };
    byName.set(`${name}|${sentence}`, found);
    if (place) found.places.push(place);
  }
  const groups = new Map<string, Group>();
  for (const { name, sentence, link, places } of byName.values()) {
    const key = `${places.join()}|${sentence}`;
    const group = groups.get(key) ?? { sentence, link, places, names: [] };
    groups.set(key, group);
    group.names.push(name);
  }
  return [...groups.values()];
}

export function wrongSentences(rows: Row[], t: Translate): string[] {
  return grouped(rows, t).map(({ names, places, sentence, link }) => {
    const subjects = joinNames(names, t);
    if (!places.length) return t('deviceCheck.wrong.one', { subjects, sentence });
    return t(`deviceCheck.wrong.${link}`, { subjects, places: joinNames(places, t), sentence });
  });
}
