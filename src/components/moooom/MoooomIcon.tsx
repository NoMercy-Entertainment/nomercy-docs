/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
// The .svg files beside this one are unchanged copies of Moooom icons. Never edit or draw one.
import alertTriangle from './alertTriangle.svg?raw';
import check from './check.svg?raw';
import circle from './circle.svg?raw';
import cross from './cross.svg?raw';
import download from './download.svg?raw';
import questionMark from './questionMark.svg?raw';
import shareSquare from './shareSquare.svg?raw';
import timePaused from './timePaused.svg?raw';
import volumeMuted from './volumeMuted.svg?raw';

const drawings = {
  alertTriangle,
  check,
  circle,
  cross,
  download,
  questionMark,
  shareSquare,
  timePaused,
  volumeMuted,
};

export type MoooomName = keyof typeof drawings;

/** Decorative: the words beside it carry the meaning. */
export function MoooomIcon({ name, className = '' }: { name: MoooomName; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-icon={name}
      className={`inline-block flex-none [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
      // The file's own id would repeat on the page.
      dangerouslySetInnerHTML={{ __html: drawings[name].replace(/ id="[^"]*"/, '') }}
    />
  );
}
