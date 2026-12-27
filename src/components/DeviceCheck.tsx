/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
'use client';

import { useRef, useState } from 'react';

import { Button } from '@/components/protocol/Button';
import type { RunMode } from '@/lib/device-check/clips';
import { summarize, type Row } from '@/lib/device-check/summary';
import { summarySentences } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { Controls } from './device-check/Controls';
import { Export } from './device-check/Export';
import { factList, Facts } from './device-check/Facts';
import { ResultTables } from './device-check/ResultTable';
import { Running } from './device-check/Running';
import { useCatalog, useRun, type Status } from './device-check/useDeviceCheck';

type Loaded = ReturnType<typeof useCatalog>;

function Result({ rows, status, facts }: { rows: Row[]; status: Status; facts: Loaded['facts'] }) {
  if (!rows.length) return null;
  const finished = status === 'done' || status === 'stopped';
  const sentences = finished ? summarySentences(summarize(rows), t) : [];
  const report = { sentences, rows, facts: facts ? factList(facts) : [] };
  return (
    <section aria-labelledby="device-result">
      <h3 id="device-result">{t('deviceCheck.results.title')}</h3>
      {sentences.map((sentence) => (
        <p key={sentence} className="my-1! font-medium">
          {sentence}
        </p>
      ))}
      {finished && <Export report={report} facts={facts} rows={rows} />}
      <ResultTables rows={rows} />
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

export function DeviceCheck() {
  const video = useRef<HTMLVideoElement>(null);
  const { facts, catalog, error, retry } = useCatalog();
  const { progress, start, stop } = useRun(video);
  const [mode, setMode] = useState<RunMode>('quick');
  const busy = progress.status === 'running' || progress.status === 'paused';
  return (
    <div>
      <Facts facts={facts} overview={catalog?.overview ?? []} />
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
      <Result rows={progress.rows} status={progress.status} facts={facts} />
    </div>
  );
}
