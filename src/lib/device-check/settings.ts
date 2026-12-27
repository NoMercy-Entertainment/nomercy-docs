/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

const developmentClips = 'http://127.0.0.1:8791/clips/';

/** Where `clips.json`, `sizes.json` and the clips come from. */
export const clipsBaseUrl: string =
  import.meta.env['PUBLIC_DEVICE_CHECK_CLIPS'] ?? developmentClips;

/** The commit the page was built from, set in `astro.config.mjs`. */
export const buildCommit: string = import.meta.env['PUBLIC_DOCS_COMMIT'] ?? 'unknown';

export const startLimitMs = 12_000;
export const checkEveryMs = 100;
