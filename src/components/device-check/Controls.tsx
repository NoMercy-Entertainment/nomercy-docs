/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Button } from '@/components/protocol/Button';
import { selectClips, type RunMode } from '@/lib/device-check/clips';
import type { MainAction } from '@/lib/device-check/result';
import { t } from '@/lib/i18n';

import type { Catalog } from './useDeviceCheck';

/** 44 px high on touch; the border keeps an outline in forced colors. */
export const buttonSize =
  'h-9 items-center border border-transparent px-4 pointer-coarse:h-11 disabled:cursor-not-allowed disabled:opacity-50';

/** White on the filled button's green is 2.5 to 1 in the dark theme. */
export const filledText = 'dark:text-zinc-950!';

interface ControlsProps {
  catalog: Catalog;
  mode: RunMode;
  busy: boolean;
  action: MainAction;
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

interface ChoiceProps {
  option: RunMode;
  checked: boolean;
  size: string;
  onMode: (mode: RunMode) => void;
}

function Choice({ option, checked, size, onMode }: ChoiceProps) {
  const warning = option === 'full' ? t('deviceCheck.mode.wifi') : '';
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-3 pointer-coarse:min-h-11">
      <input
        type="radio"
        name="device-check-mode"
        className="h-4 w-4 flex-none accent-zinc-700 dark:accent-zinc-300"
        checked={checked}
        onChange={() => onMode(option)}
      />
      <span>
        {t(`deviceCheck.mode.${option}`)}
        {(size || warning) && (
          <span className="block font-medium text-zinc-900 dark:text-white">
            {size} {warning}
          </span>
        )}
      </span>
    </label>
  );
}

function RunButton({
  busy,
  action,
  onStart,
  onStop,
}: Omit<ControlsProps, 'catalog' | 'mode' | 'onMode'>) {
  if (busy) {
    return (
      <Button type="button" variant="outline" className={buttonSize} onClick={onStop}>
        {t('deviceCheck.stop')}
      </Button>
    );
  }
  // Where saving is the main action, testing again steps back.
  const quietly = action === 'save';
  return (
    <Button
      type="button"
      variant={quietly ? 'outline' : 'filled'}
      className={quietly ? buttonSize : `${buttonSize} ${filledText}`}
      onClick={onStart}
    >
      {t(action === 'start' ? 'deviceCheck.start' : 'deviceCheck.again')}
    </Button>
  );
}

export function Controls({ catalog, mode, onMode, ...run }: ControlsProps) {
  return (
    <div className="not-prose my-6 space-y-4">
      <fieldset
        disabled={run.busy}
        className="space-y-2 text-base text-zinc-700 sm:text-sm dark:text-zinc-300"
      >
        <legend className="mb-2 font-semibold text-zinc-900 dark:text-white">
          {t('deviceCheck.mode.legend')}
        </legend>
        {(['quick', 'full'] as const).map((option) => (
          <Choice
            key={option}
            option={option}
            checked={mode === option}
            size={downloadSize(catalog, option)}
            onMode={onMode}
          />
        ))}
      </fieldset>
      <RunButton {...run} />
    </div>
  );
}
