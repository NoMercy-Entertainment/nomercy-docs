/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Clip } from '../clips.ts';
import { buildQuestion, type Question } from '../question.ts';
import type { Claim } from '../verdict.ts';

function askElement(mime: string): Claim {
  const answer = document.createElement('video').canPlayType(mime);
  if (answer === 'probably') return { answer: 'yes' };
  return { answer: answer === 'maybe' ? 'maybe' : 'no' };
}

async function askDecoder(question: Extract<Question, { kind: 'decoding' }>): Promise<Claim> {
  const { contentType, width, height, framerate, bitrate, transfer } = question;
  const video: VideoConfiguration = { contentType, width, height, framerate, bitrate };
  if (transfer) {
    video.transferFunction = transfer;
    video.colorGamut = 'rec2020';
  }
  const streams = 'MediaSource' in window || 'ManagedMediaSource' in window;
  const type = streams ? 'media-source' : 'file';
  const info = await navigator.mediaCapabilities.decodingInfo({ type, video });
  return { answer: info.supported ? 'yes' : 'no', smooth: info.supported && info.smooth };
}

export async function askBrowser(clip: Clip): Promise<Claim> {
  const question = buildQuestion(clip);
  if (question.kind === 'element') return askElement(question.mime);
  try {
    return await askDecoder(question);
  } catch {
    // An older browser rejects configurations it does not know; the element still answers.
    return askElement(question.contentType);
  }
}
