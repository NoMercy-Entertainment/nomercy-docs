/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Downloaded {
  /** The clip itself, typed by its name; only for a clip that is one file. */
  file?: Blob;
  /** Why it could not be downloaded. */
  reason?: string;
}

const limitMs = 60_000;

// A plain file host may call every file `application/octet-stream`.
const types: Record<string, string> = {
  '3gp': 'video/3gpp',
  aac: 'audio/aac',
  avi: 'video/x-msvideo',
  flac: 'audio/flac',
  flv: 'video/x-flv',
  m2ts: 'video/mp2t',
  m4a: 'audio/mp4',
  mka: 'audio/x-matroska',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  ogg: 'audio/ogg',
  ogv: 'video/ogg',
  opus: 'audio/ogg',
  ts: 'video/mp2t',
  wav: 'audio/wav',
  webm: 'video/webm',
  wmv: 'video/x-ms-wmv',
};

function extension(url: string): string {
  return new URL(url).pathname.split('.').pop() ?? '';
}

/** The files a playlist names: its plain lines and its `URI` attributes. */
function linked(playlist: string, base: string): string[] {
  const lines = playlist.split('\n').map((line) => line.trim());
  const plain = lines.filter((line) => line && !line.startsWith('#'));
  const quoted = [...playlist.matchAll(/URI="([^"]+)"/g)].flatMap((match) => match[1] ?? []);
  return [...new Set([...quoted, ...plain])].map((name) => new URL(name, base).href);
}

async function fetchFile(url: string, signal: AbortSignal, get: typeof fetch): Promise<Blob> {
  const limit = AbortSignal.any([signal, AbortSignal.timeout(limitMs)]);
  const answer = await get(url, { signal: limit });
  if (!answer.ok) {
    await answer.body?.cancel();
    throw new Error(`HTTP ${answer.status}`);
  }
  return answer.blob();
}

/** Leaves the files in the browser's cache, so the play that follows does not wait for them. */
async function fetchStream(url: string, signal: AbortSignal, get: typeof fetch): Promise<void> {
  const text = await (await fetchFile(url, signal, get)).text();
  for (const name of linked(text, url)) {
    if (extension(name) === 'm3u8') await fetchStream(name, signal, get);
    else await fetchFile(name, signal, get);
  }
}

function why(error: unknown): string {
  if (!(error instanceof Error || error instanceof DOMException)) return 'network';
  if (error.name === 'TimeoutError') return 'timeout';
  return error.message.startsWith('HTTP ') ? error.message : 'network';
}

/** Everything is downloaded first: a slow or refused download says nothing about a format. */
export async function fetchClip(
  url: string,
  signal: AbortSignal,
  get: typeof fetch = fetch,
): Promise<Downloaded> {
  try {
    if (extension(url) === 'm3u8') {
      await fetchStream(url, signal, get);
      return {};
    }
    // A manifest from a blob could not find its segments, so it plays from its address.
    if (extension(url) === 'mpd') {
      await fetchFile(url, signal, get);
      return {};
    }
    const bytes = await fetchFile(url, signal, get);
    const type = types[extension(url)];
    return { file: type ? new Blob([bytes], { type }) : bytes };
  } catch (error) {
    return { reason: why(error) };
  }
}
