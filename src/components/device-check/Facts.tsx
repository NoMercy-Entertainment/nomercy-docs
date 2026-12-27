/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { DeviceFacts } from '@/lib/device-check/browser/page';
import { t } from '@/lib/i18n';

export function factList(facts: DeviceFacts): [label: string, value: string][] {
  const answer = (yes: boolean): string =>
    t(yes ? 'deviceCheck.facts.yes' : 'deviceCheck.facts.no');
  const screen = t('deviceCheck.facts.screenValue', {
    // The screen's real pixels; the points and the ratio are in the saved file.
    width: String(Math.round(facts.width * facts.ratio)),
    height: String(Math.round(facts.height * facts.ratio)),
  });
  return [
    [t('deviceCheck.facts.screen'), screen],
    [t('deviceCheck.facts.hdr'), answer(facts.hdr)],
    [t('deviceCheck.facts.color'), facts.wideColor ?? answer(false)],
    [t('deviceCheck.facts.channels'), String(facts.channels ?? t('deviceCheck.facts.unknown'))],
  ];
}

export function Facts({ facts }: { facts: DeviceFacts | undefined }) {
  return (
    <section aria-labelledby="device-facts">
      <h2 id="device-facts">{t('deviceCheck.facts.title')}</h2>
      {facts && (
        <dl className="not-prose grid grid-cols-2 gap-x-4 gap-y-1 text-base sm:grid-cols-4 sm:text-sm">
          {factList(facts).map(([label, value]) => (
            <div key={label}>
              <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
              <dd className="font-medium text-zinc-900 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
