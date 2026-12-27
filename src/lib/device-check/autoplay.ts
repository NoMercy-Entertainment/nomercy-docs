/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Started<Hearing> {
  problem: string;
  hearing: Hearing | undefined;
}

export async function startAllowed<Hearing extends { release: () => void }>(
  video: { muted: boolean },
  hearing: Hearing | undefined,
  start: (hearing: Hearing | undefined) => Promise<string>,
): Promise<Started<Hearing>> {
  const problem = await start(hearing);
  if (!hearing || !problem.startsWith('NotAllowedError')) return { problem, hearing };
  // A browser may refuse to start with sound on; muted, the picture can still be tested.
  hearing.release();
  video.muted = true;
  return { problem: await start(undefined), hearing: undefined };
}
