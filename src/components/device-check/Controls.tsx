/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Button } from '@/components/protocol/Button';
import { selectClips, type RunMode } from '@/lib/device-check/clips';
import { t } from '@/lib/i18n';

import type { Catalog } from './useDeviceCheck';

interface ControlsProps {
  catalog: Catalog;
  mode: RunMode;
  busy: boolean;
  onMode: (mode: RunMode) => void;
  onStart: () => void;
  onStop: () => void;
}

function downloadSize(catalog: Catalog, mode: RunMode): string {
  const chosen = selectClips(catalog.clips, mode);
  if (!chosen.every((clip) => catalog.sizes[clip.name])) return '';
  const bytes = chosen.reduce((total, clip) => total + (catalog.sizes[clip.name] ?? 0), 0);
  const size = new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(bytes / 1_000_000);
  return t('deviceCheck.mode.size', { size });
}

export function Controls({ catalog, mode, busy, onMode, onStart, onStop }: ControlsProps) {
  return (
    <div className="not-prose my-6 space-y-4">
      <fieldset disabled={busy} className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
        <legend className="mb-2 font-semibold text-zinc-900 dark:text-white">
          {t('deviceCheck.mode.legend')}
        </legend>
        {(['quick', 'full'] as const).map((option) => (
          <label key={option} className="flex items-start gap-2">
            <input
              type="radio"
              name="device-check-mode"
              className="mt-1 accent-emerald-500"
              checked={mode === option}
              onChange={() => onMode(option)}
            />
            <span>
              {t(`deviceCheck.mode.${option}`)}{' '}
              <span className="text-zinc-500 dark:text-zinc-400">
                {downloadSize(catalog, option)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {busy ? (
        <Button type="button" variant="outline" onClick={onStop}>
          {t('deviceCheck.stop')}
        </Button>
      ) : (
        <Button type="button" variant="filled" onClick={onStart}>
          {t('deviceCheck.start')}
        </Button>
      )}
    </div>
  );
}
