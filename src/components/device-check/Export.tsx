/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useId, useState } from 'react';

import { MoooomIcon, type MoooomName } from '@/components/moooom/MoooomIcon';
import { Button } from '@/components/protocol/Button';
import { deliver } from '@/lib/device-check/deliver';
import { buildSave, fileName } from '@/lib/device-check/save';
import { buildCommit } from '@/lib/device-check/settings';
import type { Row } from '@/lib/device-check/summary';
import { plainReport, type Report } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { buttonSize, filledText } from './Controls';
import { quiet } from './text';
import type { Progress } from './useDeviceCheck';

function download(file: File): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // Some phone browsers read the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

interface SaveData {
  run: Progress;
  rows: Row[];
  model: string;
}

function dataOf({ run, rows, model }: SaveData): string {
  const { mode, status, startedAt, endedAt, total, visibility, device } = run;
  const stopped = status === 'stopped';
  const timing = { startedAt, endedAt, planned: total, visibility };
  const data = { commit: buildCommit, mode, stopped, ...timing, device, model, rows };
  return JSON.stringify(buildSave(data), null, 2);
}

function save(data: SaveData) {
  const name = fileName(data.run.device ?? {}, data.run.endedAt);
  const file = new File([dataOf(data)], name, { type: 'application/json' });
  return deliver(file, {
    phone: window.matchMedia('(pointer: coarse)').matches,
    canShare: (shared) => navigator.canShare?.({ files: [shared] }) ?? false,
    share: (shared) => navigator.share({ files: [shared] }),
    download,
  });
}

export function ModelField({
  model,
  onModel,
}: {
  model: string;
  onModel: (model: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-base font-medium text-zinc-900 sm:text-sm dark:text-white"
      >
        {t('deviceCheck.model.label')}
      </label>
      <input
        id={id}
        type="text"
        value={model}
        maxLength={60}
        autoComplete="off"
        placeholder={t('deviceCheck.model.example')}
        onChange={(event) => onModel(event.target.value)}
        className="mt-1 h-9 w-full max-w-xs rounded-md border border-zinc-500 bg-white px-3 text-base text-zinc-900 sm:text-sm pointer-coarse:h-11 dark:border-zinc-500 dark:bg-zinc-900 dark:text-white"
      />
      <p className={`mt-2 ${quiet}`}>{t('deviceCheck.holds')}</p>
    </div>
  );
}

/** Whether saving will open the share sheet, so the button can show that. */
function opensShareSheet(): boolean {
  const probe = new File(['{}'], 'probe.json', { type: 'application/json' });
  const phone = window.matchMedia('(pointer: coarse)').matches;
  return phone && (navigator.canShare?.({ files: [probe] }) ?? false);
}

interface SaveProps extends SaveData {
  report: Report;
}

/** The main action of a whole result; after failed downloads testing again is. */
export function SaveAction({ main, ...data }: SaveData & { main: boolean }) {
  const icon: MoooomName = opensShareSheet() ? 'shareSquare' : 'download';
  // Beside an icon the padding is as wide as the gap above it, and twice that on the text side.
  const padding = 'gap-2 pl-2 pr-4 pointer-coarse:pl-3 pointer-coarse:pr-6';
  return (
    <div>
      <Button
        type="button"
        variant={main ? 'filled' : 'outline'}
        className={`${buttonSize} ${padding} ${main ? filledText : ''}`}
        onClick={() => void save(data)}
      >
        <MoooomIcon name={icon} className="h-5 w-5" />
        {t('deviceCheck.save')}
      </Button>
    </div>
  );
}

/** Says it copied only after the clipboard took the text. */
function useCopy(): [said: string, copy: (text: string) => void] {
  const [said, setSaid] = useState('');
  const say = (key: string) => () => setSaid(t(key));
  const copy = (text: string): void => {
    void navigator.clipboard
      .writeText(text)
      .then(say('deviceCheck.copied'), say('deviceCheck.copyFailed'));
  };
  return [said, copy];
}

export function CopyActions({ report, ...data }: SaveProps) {
  const [said, copy] = useCopy();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        className={buttonSize}
        onClick={() => copy(plainReport(report, t))}
      >
        {t('deviceCheck.copy')}
      </Button>
      <Button
        type="button"
        variant="outline"
        className={buttonSize}
        onClick={() => copy(dataOf(data))}
      >
        {t('deviceCheck.copyData')}
      </Button>
      <span role="status" className={quiet}>
        {said}
      </span>
    </div>
  );
}
