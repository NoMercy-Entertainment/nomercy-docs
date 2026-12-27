/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

/** Keeps the screen on where the browser can, until the returned function is called. */
export function keepAwake(): () => void {
  if (!('wakeLock' in navigator)) return () => undefined;
  let held: WakeLockSentinel | undefined;
  let over = false;
  const request = (): void => {
    if (over || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(
      (lock) => {
        if (over) return void lock.release();
        held = lock;
      },
      // Refused in low power mode; the test still runs.
      () => undefined,
    );
  };
  request();
  // The browser drops the lock whenever the page hides.
  document.addEventListener('visibilitychange', request);
  return () => {
    over = true;
    document.removeEventListener('visibilitychange', request);
    void held?.release();
  };
}
