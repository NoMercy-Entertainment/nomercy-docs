/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useRef, type RefObject } from 'react';

import { clipLabel } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import type { Progress } from './useDeviceCheck';

function Bar({ progress }: { progress: Progress }) {
  const format = progress.clip ? clipLabel(progress.clip, t) : '';
  const params = { index: String(progress.index), total: String(progress.total), format };
  return (
    <div className="min-w-0 flex-1 space-y-2 text-base text-zinc-700 sm:text-sm dark:text-zinc-300">
      <p>{progress.clip ? t('deviceCheck.progress', params) : t('deviceCheck.warmUp')}</p>
      <progress
        className="h-2 w-full appearance-none overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 [&::-moz-progress-bar]:bg-emerald-500 [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-emerald-500"
        aria-label={t('deviceCheck.progressLabel')}
        max={progress.total}
        value={progress.rows.length}
      />
      {progress.status === 'paused' && (
        <p className="text-amber-700 dark:text-amber-300">{t('deviceCheck.paused')}</p>
      )}
    </div>
  );
}

export function Running({
  progress,
  video,
}: {
  progress: Progress;
  video: RefObject<HTMLVideoElement | null>;
}) {
  const busy = progress.status === 'running' || progress.status === 'paused';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (busy) box.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  }, [busy]);
  return (
    <div className="not-prose">
      <p className="sr-only" role="status" aria-live="polite">
        {progress.announcement}
      </p>
      {/* The player stays in the page between runs, so a run can start at once. */}
      <div
        ref={box}
        className={busy ? 'my-6 flex flex-col gap-4 sm:flex-row sm:items-center' : 'hidden'}
      >
        <video
          ref={video}
          muted
          playsInline
          crossOrigin="anonymous"
          aria-label={t('deviceCheck.preview')}
          className="aspect-video w-48 max-w-full rounded-lg bg-black"
        />
        <Bar progress={progress} />
      </div>
    </div>
  );
}
