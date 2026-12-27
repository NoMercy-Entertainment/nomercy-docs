/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
// Writes sizes.json (clip name to bytes) beside clips.json, for the download size on the page.
// Usage: node scripts/device-check-sizes.mjs <clip folder>
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/device-check-sizes.mjs <clip folder>');

function bytesOf(file) {
  // A file in its own folder is a stream: every segment in that folder belongs to it.
  if (!file.includes('/')) return statSync(join(folder, file)).size;
  const stream = join(folder, dirname(file));
  return readdirSync(stream).reduce((total, part) => total + statSync(join(stream, part)).size, 0);
}

const listed = JSON.parse(readFileSync(join(folder, 'clips.json'), 'utf8'));
const clips = Array.isArray(listed) ? listed : listed.clips;
const sizes = Object.fromEntries(clips.map((clip) => [clip.name, bytesOf(clip.file)]));
writeFileSync(join(folder, 'sizes.json'), `${JSON.stringify(sizes, null, 1)}\n`);
console.log(`sizes.json: ${Object.keys(sizes).length} of ${clips.length} clips`);
