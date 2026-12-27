/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
const wait = 300;
const hold = 500;

/** A quick load shows no loader, and a shown one does not flash away. */
export function createLoader(show: (visible: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shownAt: number | undefined;
  const after = (delay: number, visible: boolean): void => {
    timer = setTimeout(() => {
      shownAt = visible ? Date.now() : undefined;
      show(visible);
    }, delay);
  };
  return {
    load(loading: boolean): void {
      clearTimeout(timer);
      if (loading && shownAt === undefined) after(wait, true);
      if (!loading && shownAt !== undefined) after(Math.max(0, shownAt + hold - Date.now()), false);
    },
    stop: (): void => clearTimeout(timer),
  };
}
