/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Row } from '@/lib/device-check/summary';
import type { Claim } from '@/lib/device-check/verdict';
import { claimWord, clipLabel, differenceSentence } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { OutcomeIcon, WrongIcon } from './Marks';

// One height for every state, so a row never moves during a run.
const room = 'flex h-9 items-center justify-center';

function shortClaim(claim: Claim): string {
  if (claim.answer === 'yes' && claim.smooth === false) return t('deviceCheck.matrix.short.slow');
  return t(`deviceCheck.matrix.short.${claim.answer}`);
}

/** An untested clip: the browser's own answer, in a quiet style. */
function Says({ row }: { row: Row }) {
  const claim = claimWord(row.claim, t);
  const says = t('deviceCheck.matrix.cellSays', { format: clipLabel(row.clip, t), claim });
  const note = differenceSentence(row, t);
  const title = note ? `${says}. ${note}` : says;
  return (
    <span title={title} className={`${room} text-base text-zinc-500 sm:text-sm dark:text-zinc-400`}>
      <span aria-hidden="true">{shortClaim(row.claim)}</span>
      <span className="sr-only">{title}</span>
    </span>
  );
}

export function Cell({ row }: { row: Row }) {
  const { outcome, difference } = row.verdict;
  if (outcome === 'not-tested') return <Says row={row} />;
  const format = clipLabel(row.clip, t);
  const word = t(`deviceCheck.outcome.${outcome}`);
  const result = t('deviceCheck.matrix.cell', { format, outcome: word });
  const note = differenceSentence(row, t);
  const title = note ? `${result}. ${note}` : result;
  return (
    <span title={title} className={room}>
      <span className="relative inline-flex">
        <OutcomeIcon outcome={outcome} />
        {difference && (
          <span className="absolute top-0 left-full inline-flex">
            <WrongIcon />
          </span>
        )}
      </span>
      <span className="sr-only">{title}</span>
    </span>
  );
}
