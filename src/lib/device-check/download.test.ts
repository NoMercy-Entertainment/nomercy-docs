/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchClip } from './download.ts';

type Get = Parameters<typeof fetchClip>[2];

/** A host that serves every file the way a plain file host does: as bytes of no kind. */
function host(files: Record<string, string>, asked: string[] = []): NonNullable<Get> {
  return async (input) => {
    const url = String(input);
    asked.push(url);
    const body = files[url];
    const headers = { 'content-type': 'application/octet-stream' };
    return new Response(body ?? '', { status: body === undefined ? 429 : 200, headers });
  };
}

const signal = new AbortController().signal;

test('gives a file the type its name says, whatever the host says', async () => {
  const get = host({ 'https://clips.test/a.mp4': 'data' });
  const got = await fetchClip('https://clips.test/a.mp4', signal, get);
  assert.equal(got.file?.type, 'video/mp4');
  assert.equal(got.reason, undefined);
});

test('reports a refused download with its status', async () => {
  const got = await fetchClip('https://clips.test/a.mp4', signal, host({}));
  assert.equal(got.reason, 'HTTP 429');
});

test('reports a download that takes too long', async () => {
  const slow: Get = async () => {
    throw new DOMException('too slow', 'TimeoutError');
  };
  const got = await fetchClip('https://clips.test/a.mp4', signal, slow);
  assert.equal(got.reason, 'timeout');
});

test('fetches every file a stream names before it plays', async () => {
  const asked: string[] = [];
  const get = host(
    {
      'https://clips.test/s/master.m3u8': '#EXT-X-STREAM-INF:CODECS="a"\nmedia.m3u8\n',
      'https://clips.test/s/media.m3u8': '#EXT-X-MAP:URI="init.mp4"\n#EXTINF:6,\nseg0.m4s\n',
      'https://clips.test/s/init.mp4': 'data',
    },
    asked,
  );
  const got = await fetchClip('https://clips.test/s/master.m3u8', signal, get);
  assert.equal(got.reason, 'HTTP 429');
  assert.equal(got.file, undefined);
  assert.ok(asked.includes('https://clips.test/s/seg0.m4s'));
});
