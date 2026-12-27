/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

/** Asked only after a failure: a dropped connection looks like a format that does not play. */
export async function downloads(url: string): Promise<boolean> {
  // A plain file host need not answer HEAD, so ask with GET and drop the body.
  const answer = await fetch(url, { cache: 'no-store' }).catch(() => undefined);
  await answer?.body?.cancel();
  return answer?.ok ?? false;
}
