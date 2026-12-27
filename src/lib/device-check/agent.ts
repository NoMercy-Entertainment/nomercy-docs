/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Named {
  name: string;
  version: string;
}

export interface Agent {
  system: Named;
  browser: Named;
}

type Pattern = [name: string, pattern: RegExp];

// Order matters: each browser also claims to be the ones after it.
const browsers: Pattern[] = [
  ['Edge', /(?:Edg|EdgiOS|EdgA)\/([\d.]+)/],
  ['Opera', /(?:OPR|OPiOS)\/([\d.]+)/],
  ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
  ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
];

const systems: Pattern[] = [
  ['iOS', /(?:iPhone|iPod).*? OS ([\d_]+)/],
  ['iPadOS', /iPad.*? OS ([\d_]+)/],
  ['Tizen', /Tizen ([\d.]+)/],
  ['webOS', /Web0S()/],
  ['Android', /Android ([\d.]+)/],
  ['Windows', /Windows NT ([\d.]+)/],
  ['macOS', /Mac OS X ([\d_.]+)/],
  ['ChromeOS', /CrOS \S+ ([\d.]+)/],
  ['Linux', /Linux()/],
];

function match(patterns: Pattern[], userAgent: string): Named {
  for (const [name, pattern] of patterns) {
    const found = pattern.exec(userAgent);
    if (found) return { name, version: (found[1] ?? '').replaceAll('_', '.') };
  }
  return { name: 'unknown', version: '' };
}

/** System and browser as the user agent reports them; some versions are frozen by the maker. */
export function readAgent(userAgent: string, touchPoints: number, isBrave = false): Agent {
  const system = match(systems, userAgent);
  const named = match(browsers, userAgent);
  // Brave copies the user agent of the browser it is built on.
  const browser = isBrave ? { ...named, name: 'Brave' } : named;
  // An iPad asks for desktop sites under a Mac name; no Mac has a touch screen.
  if (system.name === 'macOS' && touchPoints > 1) {
    return { system: { name: 'iPadOS', version: '' }, browser };
  }
  return { system, browser };
}
