/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { MoooomIcon, type MoooomName } from '@/components/moooom/MoooomIcon';
import type { Outcome } from '@/lib/device-check/verdict';

const quiet = 'text-zinc-500 dark:text-zinc-400';
const bad = 'text-red-600 dark:text-rose-400';

// Color only for what is wrong: a long column of green marks would hide the problems.
const looks: Record<Outcome, { color: string; icon: MoooomName; nudge?: string }> = {
  plays: { color: quiet, icon: 'check' },
  stutters: { color: 'text-amber-600 dark:text-amber-300', icon: 'timePaused' },
  // The drawing sits 2.9 px left of the middle of its box.
  'no-sound': { color: bad, icon: 'volumeMuted', nudge: 'translate-x-[2.9px]' },
  'sound-untested': { color: quiet, icon: 'questionMark' },
  fails: { color: bad, icon: 'cross' },
  'not-tested': { color: quiet, icon: 'circle' },
};

export function OutcomeIcon({ outcome }: { outcome: Outcome }) {
  const { color, icon, nudge = '' } = looks[outcome];
  return <MoooomIcon name={icon} className={`h-5 w-5 ${color} ${nudge}`} />;
}

/** The mark of a result the browser did not foresee. */
export function WrongIcon() {
  return <MoooomIcon name="alertTriangle" className={`h-5 w-5 ${quiet}`} />;
}
