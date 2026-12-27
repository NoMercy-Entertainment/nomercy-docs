/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { selectClips, type Clip, type RunMode } from './clips.ts';
import { canSave } from './save.ts';
import type { Row } from './summary.ts';

/** A restored run has its own clips, so it shows without the clip list. */
export function shownRows(
  catalog: { clips: Clip[]; asked: Row[] } | undefined,
  mode: RunMode,
  run: { clips: Clip[]; rows: Row[] },
): Row[] {
  const chosen = run.clips.length || !catalog ? run.clips : selectClips(catalog.clips, mode);
  const known = [...(catalog?.asked ?? []), ...run.rows];
  const byName = new Map(known.map((row) => [row.clip.name, row]));
  return chosen.flatMap((clip) => byName.get(clip.name) ?? []);
}

export type MainAction = 'start' | 'save' | 'again';

export interface Heading {
  scrollIntoView: (options: ScrollIntoViewOptions) => void;
  focus: (options: FocusOptions) => void;
}

export interface Coverage {
  /** Clips that have a result. */
  measured: number;
  /** Why each clip that could not be downloaded was lost. */
  lost: string[];
  /** The run has gaps, so it may not speak for the whole device. */
  partial: boolean;
}

export function coverage(status: string, tested: Row[]): Coverage {
  const lost = tested.flatMap((row) => {
    const run = row.runs?.at(-1);
    return run?.lost ? [run.error] : [];
  });
  const measured = tested.filter((row) => row.verdict.outcome !== 'not-tested').length;
  return { measured, lost, partial: status === 'stopped' || lost.length > 0 };
}

export function hasResult(status: string, tested: number): boolean {
  return canSave(status) && tested > 0;
}

/** Saving a result with holes in it is not the next step; testing again is. */
export function mainAction(status: string, lost: number): MainAction {
  if (!canSave(status)) return 'start';
  return lost > 0 ? 'again' : 'save';
}

export function goToResult(heading: Heading, reducedMotion: boolean): void {
  // `auto` would follow the site's smooth scrolling.
  heading.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
  heading.focus({ preventScroll: true });
}
