/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';

import { coverage, mainAction, type Coverage } from '@/lib/device-check/result';
import type { Row } from '@/lib/device-check/summary';
import { summarize } from '@/lib/device-check/summary';
import { lostReason, summarySentences, type Report } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { CopyActions, ModelField, SaveAction } from './Export';
import { quiet } from './text';
import type { Progress } from './useDeviceCheck';

/** What a run that did not cover everything has to say first. */
function gaps(run: Progress, tested: Row[], { measured, lost }: Coverage): string[] {
  const counts = { tested: String(measured), total: String(run.total) };
  const early = run.status === 'stopped' ? [t('deviceCheck.results.stopped', counts)] : [];
  if (!lost.length) return early;
  const reasons = [...new Set(lost.map((error) => lostReason(error, t)))].join(', ');
  return [...early, t('deviceCheck.results.lost', { count: String(lost.length), reasons })];
}

const when = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

/** Where a result that was not just measured comes from, or that this one will not stay. */
function Kept({ run }: { run: Progress }) {
  if (run.restored) {
    const date = when.format(new Date(run.endedAt));
    return <p className={quiet}>{t('deviceCheck.results.restored', { date })}</p>;
  }
  if (!run.unkept) return null;
  return (
    <p role="alert" className="text-base font-medium text-amber-700 sm:text-sm dark:text-amber-300">
      {t('deviceCheck.results.notKept')}
    </p>
  );
}

function Lines({ lines, className }: { lines: string[]; className: string }) {
  return lines.map((line) => (
    <p key={line} className={className}>
      {line}
    </p>
  ));
}

interface AnswerProps {
  run: Progress;
  tested: Row[];
  facts: Report['facts'];
}

export function Answer({ run, tested, facts }: AnswerProps) {
  const [model, setModel] = useState('');
  const covered = coverage(run.status, tested);
  const partialOf = covered.partial ? covered.measured : undefined;
  const sentences = covered.measured ? summarySentences(summarize(tested), t, partialOf) : [];
  const [headline, ...more] = sentences;
  const save = { report: { sentences, rows: tested, facts }, run, rows: tested, model };
  return (
    <div className="not-prose space-y-4">
      <div className="max-w-2xl space-y-3 rounded-2xl border border-emerald-500/20 bg-emerald-50/50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/5">
        <Kept run={run} />
        <Lines
          lines={gaps(run, tested, covered)}
          className="text-base font-medium text-amber-700 sm:text-sm dark:text-amber-300"
        />
        {headline && (
          <p className="text-xl/7 font-semibold text-balance text-zinc-900 dark:text-white">
            {headline}
          </p>
        )}
        <p className="text-base text-zinc-900 sm:text-sm dark:text-white">
          {t('deviceCheck.results.instruction')}
        </p>
        <SaveAction {...save} main={mainAction(run.status, covered.lost.length) === 'save'} />
        <CopyActions {...save} />
        <div className="space-y-1">
          <Lines lines={more} className={quiet} />
        </div>
      </div>
      <ModelField model={model} onModel={setModel} />
    </div>
  );
}
