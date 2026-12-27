/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
'use client';

import { useRef, useState } from 'react';

import { Button } from '@/components/protocol/Button';
import { selectClips, type RunMode } from '@/lib/device-check/clips';
import { canSave } from '@/lib/device-check/save';
import { summarize, type Row } from '@/lib/device-check/summary';
import { summarySentences } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { buttonSize, Controls } from './device-check/Controls';
import { Export } from './device-check/Export';
import { factList, Facts } from './device-check/Facts';
import { Matrix } from './device-check/Matrix';
import { Running } from './device-check/Running';
import { useCatalog, useRun, type Progress } from './device-check/useDeviceCheck';
import { Wrong } from './device-check/Wrong';

type Loaded = ReturnType<typeof useCatalog>;

interface ResultProps {
  /** One per clip of the run, or of the run that would start. */
  rows: Row[];
  tested: Row[];
  run: Progress;
  facts: Loaded['facts'];
}

function Result({ rows, tested, run, facts }: ResultProps) {
  const { status } = run;
  if (!rows.length) return null;
  const finished = canSave(status) && tested.length > 0;
  const sentences = finished ? summarySentences(summarize(tested), t) : [];
  const report = { sentences, rows: tested, facts: facts ? factList(facts) : [] };
  const title = status === 'idle' ? 'deviceCheck.matrix.before' : 'deviceCheck.results.title';
  return (
    <section aria-labelledby="device-result">
      <h3 id="device-result">{t(title)}</h3>
      <Answer sentences={sentences} run={run} tested={tested} />
      <div className="not-prose mt-4">
        <Export report={report} run={run} rows={tested} />
        <div className="mt-6">
          <Matrix rows={rows} />
          <Wrong rows={tested} />
        </div>
      </div>
    </section>
  );
}

/** What a run that did not cover everything has to say first. */
function gaps(run: Progress, tested: Row[]): string[] {
  const lost = tested.filter((row) => row.runs?.at(-1)?.lost).length;
  const counts = { tested: String(tested.length), total: String(run.total) };
  const early = run.status === 'stopped' ? [t('deviceCheck.results.stopped', counts)] : [];
  const missed = lost ? [t('deviceCheck.results.lost', { count: String(lost) })] : [];
  return canSave(run.status) ? [...early, ...missed] : [];
}

function Answer({ sentences, run, tested }: { sentences: string[]; run: Progress; tested: Row[] }) {
  const [headline, ...more] = sentences;
  return (
    <>
      {gaps(run, tested).map((gap) => (
        <p key={gap} className="my-1! font-medium text-amber-700 dark:text-amber-300">
          {gap}
        </p>
      ))}
      {headline && <p className="my-2! text-xl/7 font-semibold text-balance">{headline}</p>}
      {more.map((sentence) => (
        <p key={sentence} className="my-1! text-sm text-zinc-600 dark:text-zinc-400">
          {sentence}
        </p>
      ))}
    </>
  );
}

function LoadState({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <p role="status">{t('deviceCheck.loading')}</p>;
  return (
    <div role="alert">
      <p>{t('deviceCheck.loadError')}</p>
      <Button type="button" variant="outline" className={`not-prose ${buttonSize}`} onClick={retry}>
        {t('deviceCheck.retry')}
      </Button>
    </div>
  );
}

/** The clips of the last run, else of the chosen mode, each with what is known of it. */
function shownRows(catalog: Loaded['catalog'], mode: RunMode, run: Progress): Row[] {
  if (!catalog) return [];
  const clips = run.clips.length ? run.clips : selectClips(catalog.clips, mode);
  const known = new Map([...catalog.asked, ...run.rows].map((row) => [row.clip.name, row]));
  return clips.flatMap((clip) => known.get(clip.name) ?? []);
}

export function DeviceCheck() {
  const video = useRef<HTMLVideoElement>(null);
  const { facts, catalog, error, retry } = useCatalog();
  const { progress, start, stop } = useRun(video);
  const [mode, setMode] = useState<RunMode>('quick');
  const busy = progress.status === 'running' || progress.status === 'paused';
  return (
    <div>
      <Facts facts={facts} />
      {catalog ? (
        <Controls
          catalog={catalog}
          mode={mode}
          busy={busy}
          again={canSave(progress.status)}
          onMode={setMode}
          onStart={() => void start(catalog.clips, mode)}
          onStop={stop}
        />
      ) : (
        <LoadState error={error} retry={retry} />
      )}
      <p className="not-prose text-sm text-zinc-500 dark:text-zinc-400">
        {t('deviceCheck.private')}
      </p>
      <Running progress={progress} video={video} />
      <Result
        rows={shownRows(catalog, mode, progress)}
        tested={progress.rows}
        run={progress}
        facts={facts}
      />
    </div>
  );
}
