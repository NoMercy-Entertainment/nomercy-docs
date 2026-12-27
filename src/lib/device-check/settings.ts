/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

const publicClips =
  'https://raw.githubusercontent.com/NoMercy-Entertainment/nomercy-media/master/Tests/Device.Check/';

/** Where `clips.json`, `sizes.json` and the clips come from; the variable is for local work. */
export const clipsBaseUrl: string = import.meta.env['PUBLIC_DEVICE_CHECK_CLIPS'] ?? publicClips;

/** The commit the page was built from, set in `astro.config.mjs`. */
export const buildCommit: string = import.meta.env['PUBLIC_DOCS_COMMIT'] ?? 'unknown';

export const startLimitMs = 12_000;
export const checkEveryMs = 100;
