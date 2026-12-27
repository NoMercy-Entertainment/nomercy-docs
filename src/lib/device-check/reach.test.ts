/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { downloads } from './reach.ts';

/** A plain file host: it serves GET and refuses every other method, HEAD included. */
const host = createServer((request, response) => {
  if (request.method !== 'GET') response.writeHead(501).end();
  else if (request.url === '/clip.mp4') response.writeHead(200).end('clip');
  else response.writeHead(404).end();
});
let base = '';

before(async () => {
  await new Promise<void>((done) => host.listen(0, '127.0.0.1', done));
  const address = host.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${address.port}`;
});

after(() => host.close());

test('finds a clip on a host that answers only GET', async () => {
  assert.equal(await downloads(`${base}/clip.mp4`), true);
});

test('reports a missing clip as not downloaded', async () => {
  assert.equal(await downloads(`${base}/gone.mp4`), false);
});

test('reports an unreachable host as not downloaded', async () => {
  assert.equal(await downloads('http://127.0.0.1:1/clip.mp4'), false);
});
