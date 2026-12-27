/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Ways {
  phone: boolean;
  /** Whether the share sheet takes this file. */
  canShare: (file: File) => boolean;
  share: (file: File) => Promise<void>;
  download: (file: File) => void;
}

export type Delivery = 'shared' | 'downloaded' | 'cancelled';

/** The share sheet on a phone that takes files, else a download. */
export async function deliver(file: File, ways: Ways): Promise<Delivery> {
  if (ways.phone && ways.canShare(file)) {
    try {
      await ways.share(file);
      return 'shared';
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return 'cancelled';
    }
  }
  ways.download(file);
  return 'downloaded';
}
