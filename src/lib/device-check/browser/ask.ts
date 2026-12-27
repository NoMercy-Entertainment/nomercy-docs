/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from '../clips.ts';
import { buildQuestion, type Question } from '../question.ts';
import type { Asked, Claim } from '../verdict.ts';

function askElement(mime: string, asked: Asked[]): Claim {
  const answer = document.createElement('video').canPlayType(mime);
  asked.push({ api: 'HTMLMediaElement.canPlayType', question: mime, answer });
  if (answer === 'probably') return { answer: 'yes', asked };
  return { answer: answer === 'maybe' ? 'maybe' : 'no', asked };
}

/** Recorded for the saved file only; the claim comes from the other two APIs. */
function askSources(mime: string, asked: Asked[]): void {
  for (const name of ['MediaSource', 'ManagedMediaSource']) {
    const source: unknown = Reflect.get(window, name);
    if (typeof source !== 'function') continue;
    const check: unknown = Reflect.get(source, 'isTypeSupported');
    if (typeof check !== 'function') continue;
    const answer: unknown = Reflect.apply(check, source, [mime]);
    asked.push({ api: `${name}.isTypeSupported`, question: mime, answer });
  }
}

async function askDecoder(
  question: Extract<Question, { kind: 'decoding' }>,
  asked: Asked[],
): Promise<Claim> {
  const { contentType, width, height, framerate, bitrate, transfer } = question;
  const video: VideoConfiguration = { contentType, width, height, framerate, bitrate };
  if (transfer) {
    video.transferFunction = transfer;
    video.colorGamut = 'rec2020';
  }
  const streams = 'MediaSource' in window || 'ManagedMediaSource' in window;
  const type = streams ? 'media-source' : 'file';
  const api = 'MediaCapabilities.decodingInfo';
  const configuration: MediaDecodingConfiguration = { type, video };
  try {
    const info = await navigator.mediaCapabilities.decodingInfo(configuration);
    const { supported, smooth, powerEfficient } = info;
    asked.push({ api, question: configuration, answer: { supported, smooth, powerEfficient } });
    return { answer: supported ? 'yes' : 'no', smooth: supported && smooth, asked };
  } catch (reason) {
    asked.push({ api, question: configuration, answer: { error: String(reason) } });
    throw reason;
  }
}

export async function askBrowser(clip: Clip): Promise<Claim> {
  const question = buildQuestion(clip);
  const asked: Asked[] = [];
  const mime = question.kind === 'element' ? question.mime : question.contentType;
  askSources(mime, asked);
  if (question.kind === 'element') return askElement(mime, asked);
  try {
    const claim = await askDecoder(question, asked);
    askElement(mime, asked);
    return claim;
  } catch {
    // An older browser rejects configurations it does not know; the element still answers.
    return askElement(mime, asked);
  }
}
