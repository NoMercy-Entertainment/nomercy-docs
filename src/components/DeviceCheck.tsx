/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/protocol/Button';
import { selectClips, type RunMode } from '@/lib/device-check/clips';
import { createLoader } from '@/lib/device-check/loader';
import { coverage, goToResult, hasResult, mainAction } from '@/lib/device-check/result';
import { canSave } from '@/lib/device-check/save';
import type { Row } from '@/lib/device-check/summary';
import { t } from '@/lib/i18n';

import { Answer } from './device-check/Answer';
import { buttonSize, Controls } from './device-check/Controls';
import { factList, Facts } from './device-check/Facts';
import { Matrix } from './device-check/Matrix';
import { Running } from './device-check/Running';
import { quiet } from './device-check/text';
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

/** Takes the reader, and the focus, to the result when a run ends. */
function useGoToResult(ended: boolean) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!ended || !heading.current) return;
    goToResult(heading.current, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, [ended]);
  return heading;
}

function Result({ rows, tested, run, facts }: ResultProps) {
  const { status } = run;
  const heading = useGoToResult(canSave(status));
  if (!rows.length) return null;
  const title = status === 'idle' ? 'deviceCheck.matrix.before' : 'deviceCheck.results.title';
  return (
    <section aria-labelledby="device-result">
      <h2 id="device-result" ref={heading} tabIndex={-1} className="scroll-mt-24">
        {t(title)}
      </h2>
      {hasResult(status, tested.length) && (
        <Answer run={run} tested={tested} facts={facts ? factList(facts) : []} />
      )}
      <div className="not-prose mt-6">
        <Matrix rows={rows} />
        <Wrong rows={tested} />
      </div>
    </section>
  );
}

function useLoader(loading: boolean): boolean {
  const [visible, setVisible] = useState(false);
  const [loader] = useState(() => createLoader(setVisible));
  useEffect(() => {
    loader.load(loading);
    return loader.stop;
  }, [loader, loading]);
  return visible;
}

interface LoadStateProps {
  error: string;
  retry: () => void;
  spinner: boolean;
}

function LoadState({ error, retry, spinner }: LoadStateProps) {
  if (!error) return <p role="status">{spinner ? t('deviceCheck.loading') : ''}</p>;
  return (
    <div role="alert" className="mb-8">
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
  const spinner = useLoader(!catalog && !error);
  const action = mainAction(progress.status, coverage(progress.status, progress.rows).lost.length);
  return (
    // The site's green ring is 2.5 to 1 on white.
    <div className="[&_:focus-visible]:outline-emerald-700 dark:[&_:focus-visible]:outline-emerald-500">
      {catalog && !spinner ? (
        <Controls
          catalog={catalog}
          mode={mode}
          busy={busy}
          action={action}
          onMode={setMode}
          onStart={() => void start(catalog.clips, mode)}
          onStop={stop}
        />
      ) : (
        <LoadState error={error} retry={retry} spinner={spinner} />
      )}
      <Running progress={progress} video={video} />
      <p className={`not-prose my-4 ${quiet}`}>{t('deviceCheck.private')}</p>
      <Facts facts={facts} />
      <Result
        rows={shownRows(catalog, mode, progress)}
        tested={progress.rows}
        run={progress}
        facts={facts}
      />
    </div>
  );
}
