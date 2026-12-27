/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Row } from '@/lib/device-check/summary';
import { wrongSentences } from '@/lib/device-check/wrong';
import { t } from '@/lib/i18n';

import { WrongIcon } from './Marks';

/** Empty when nothing differs: the words on top already say that. */
export function Wrong({ rows }: { rows: Row[] }) {
  const sentences = wrongSentences(rows, t);
  if (!sentences.length) return null;
  return (
    <>
      <h4 className="mt-6 mb-2 font-semibold text-zinc-900 dark:text-white">
        {t('deviceCheck.wrong.title')}
      </h4>
      <ul className="max-w-[65ch] space-y-1.5 text-base text-zinc-800 sm:text-sm dark:text-zinc-200">
        {sentences.map((sentence) => (
          <li key={sentence} className="flex items-start gap-2">
            <span className="mt-0.5">
              <WrongIcon />
            </span>
            {sentence}
          </li>
        ))}
      </ul>
    </>
  );
}
