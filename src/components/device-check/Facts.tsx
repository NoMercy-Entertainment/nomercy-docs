/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { DeviceFacts } from '@/lib/device-check/browser/page';
import type { Row } from '@/lib/device-check/summary';
import { claimWord, clipLabel } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

export function factList(facts: DeviceFacts): [label: string, value: string][] {
  const answer = (yes: boolean): string =>
    t(yes ? 'deviceCheck.facts.yes' : 'deviceCheck.facts.no');
  const screen = t('deviceCheck.facts.screenValue', {
    width: String(facts.width),
    height: String(facts.height),
    ratio: String(Math.round(facts.ratio * 100) / 100),
  });
  return [
    [t('deviceCheck.facts.screen'), screen],
    [t('deviceCheck.facts.hdr'), answer(facts.hdr)],
    [t('deviceCheck.facts.color'), facts.wideColor ?? answer(false)],
    [t('deviceCheck.facts.channels'), String(facts.channels ?? t('deviceCheck.facts.unknown'))],
  ];
}

export function Facts({ facts, overview }: { facts: DeviceFacts | undefined; overview: Row[] }) {
  return (
    <section aria-labelledby="device-facts">
      <h3 id="device-facts">{t('deviceCheck.facts.title')}</h3>
      {facts && (
        <dl className="not-prose grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          {factList(facts).map(([label, value]) => (
            <div key={label}>
              <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
              <dd className="font-medium text-zinc-900 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {overview.length > 0 && <Formats overview={overview} />}
    </section>
  );
}

function Formats({ overview }: { overview: Row[] }) {
  return (
    <>
      <p className="not-prose mt-4 mb-1 text-sm text-zinc-500 dark:text-zinc-400">
        {t('deviceCheck.facts.formats')}
      </p>
      <ul className="not-prose grid gap-x-6 text-sm text-zinc-700 sm:grid-cols-2 dark:text-zinc-300">
        {overview.map(({ clip, claim }) => (
          <li
            key={clip.name}
            className="flex justify-between gap-3 border-b border-zinc-900/5 py-1 dark:border-white/5"
          >
            <span>{clipLabel(clip, t)}</span>
            <span className="font-medium whitespace-nowrap">{claimWord(claim, t)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
