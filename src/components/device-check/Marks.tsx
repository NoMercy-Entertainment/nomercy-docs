/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { InfoIcon } from '@/components/protocol/Callout';
import type { Outcome } from '@/lib/device-check/verdict';

const looks: Record<Outcome, { color: string; icon: string }> = {
  plays: { color: 'text-emerald-600 dark:text-emerald-400', icon: 'M3 8.5 6.5 12 13 4.5' },
  stutters: { color: 'text-amber-600 dark:text-amber-300', icon: 'M2 8h2l2-4 4 8 2-4h2' },
  'no-sound': {
    color: 'text-red-600 dark:text-rose-400',
    icon: 'M2 6h3l3-3v10l-3-3H2zM11 6l3 4M14 6l-3 4',
  },
  'sound-untested': {
    color: 'text-zinc-500 dark:text-zinc-400',
    icon: 'M2 6h3l3-3v10l-3-3H2zM11 6a2 2 0 1 1 2 2v1M13 12v.5',
  },
  fails: { color: 'text-red-600 dark:text-rose-400', icon: 'M4 4l8 8M12 4l-8 8' },
  'not-tested': { color: 'text-zinc-500 dark:text-zinc-400', icon: 'M3 8h10' },
};

export function OutcomeIcon({ outcome }: { outcome: Outcome }) {
  const { color, icon } = looks[outcome];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`h-4 w-4 flex-none fill-none stroke-current stroke-2 ${color}`}
    >
      <path d={icon} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The mark of a result the browser did not foresee. */
export function WrongIcon() {
  return (
    <InfoIcon className="h-3.5 w-3.5 flex-none fill-amber-500 stroke-white dark:fill-amber-300 dark:stroke-zinc-900" />
  );
}

export const wrongBackground =
  'rounded-md bg-amber-100 ring-1 ring-amber-500 dark:bg-amber-400/20 dark:ring-amber-300';
