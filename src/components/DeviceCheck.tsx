/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
'use client';

import { useRef, useState } from 'react';

import { Button } from '@/components/protocol/Button';
import { selectClips, type RunMode } from '@/lib/device-check/clips';
import { summarize, type Row } from '@/lib/device-check/summary';
import { summarySentences } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { Controls } from './device-check/Controls';
import { Export } from './device-check/Export';
import { factList, Facts } from './device-check/Facts';
import { Matrix } from './device-check/Matrix';
import { Running } from './device-check/Running';
import { useCatalog, useRun, type Progress, type Status } from './device-check/useDeviceCheck';
import { Wrong } from './device-check/Wrong';

type Loaded = ReturnType<typeof useCatalog>;

interface ResultProps {
  /** One per clip of the run, or of the run that would start. */
  rows: Row[];
  tested: Row[];
  status: Status;
  facts: Loaded['facts'];
}

function Result({ rows, tested, status, facts }: ResultProps) {
  if (!rows.length) return null;
  const finished = (status === 'done' || status === 'stopped') && tested.length > 0;
  const sentences = finished ? summarySentences(summarize(tested), t) : [];
  const report = { sentences, rows: tested, facts: facts ? factList(facts) : [] };
  const title = status === 'idle' ? 'deviceCheck.matrix.before' : 'deviceCheck.results.title';
  return (
    <section aria-labelledby="device-result">
      <h3 id="device-result">{t(title)}</h3>
      {sentences.map((sentence) => (
        <p key={sentence} className="my-1! font-medium">
          {sentence}
        </p>
      ))}
      <div className="not-prose mt-4">
        <Matrix rows={rows} />
        <Wrong rows={tested} />
        {finished && (
          <div className="mt-6">
            <Export report={report} facts={facts} rows={tested} />
          </div>
        )}
      </div>
    </section>
  );
}

function LoadState({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <p role="status">{t('deviceCheck.loading')}</p>;
  return (
    <div role="alert">
      <p>{t('deviceCheck.loadError', { message: error })}</p>
      <Button type="button" variant="outline" className="not-prose" onClick={retry}>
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
        status={progress.status}
        facts={facts}
      />
    </div>
  );
}
