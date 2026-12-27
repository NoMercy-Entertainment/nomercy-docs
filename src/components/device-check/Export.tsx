/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useId, useState } from 'react';

import { MoooomIcon, type MoooomName } from '@/components/moooom/MoooomIcon';
import { Button } from '@/components/protocol/Button';
import { deliver } from '@/lib/device-check/deliver';
import { buildSave, canSave, fileName } from '@/lib/device-check/save';
import { buildCommit } from '@/lib/device-check/settings';
import type { Row } from '@/lib/device-check/summary';
import { plainReport, type Report } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { buttonSize, filledText } from './Controls';
import type { Progress } from './useDeviceCheck';

function download(file: File): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // Some phone browsers read the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

function dataOf(run: Progress, rows: Row[], model: string): string {
  const { mode, status, startedAt, endedAt, total, visibility, device } = run;
  const stopped = status === 'stopped';
  const timing = { startedAt, endedAt, planned: total, visibility };
  const data = { commit: buildCommit, mode, stopped, ...timing, device, model, rows };
  return JSON.stringify(buildSave(data), null, 2);
}

function save(run: Progress, rows: Row[], model: string) {
  const name = fileName(run.device ?? {}, run.endedAt);
  const file = new File([dataOf(run, rows, model)], name, { type: 'application/json' });
  return deliver(file, {
    phone: window.matchMedia('(pointer: coarse)').matches,
    canShare: (shared) => navigator.canShare?.({ files: [shared] }) ?? false,
    share: (shared) => navigator.share({ files: [shared] }),
    download,
  });
}

function ModelField({ model, onModel }: { model: string; onModel: (model: string) => void }) {
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="block font-medium text-zinc-900 dark:text-white">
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
    </div>
  );
}

function Action({ ready, onClick, label, icon }: ActionProps) {
  // Beside an icon the padding is as wide as the gap above it, and twice that on the text side.
  const padding = icon
    ? `gap-2 pl-2 pr-4 pointer-coarse:pl-3 pointer-coarse:pr-6 ${filledText}`
    : '';
  return (
    <Button
      type="button"
      variant={icon ? 'filled' : 'outline'}
      className={`${buttonSize} ${padding}`}
      disabled={!ready}
      onClick={onClick}
    >
      {icon && <MoooomIcon name={icon} className="h-5 w-5" />}
      {t(label)}
    </Button>
  );
}

interface ActionProps {
  ready: boolean;
  onClick: () => void;
  label: string;
  /** Only the main action has one. */
  icon?: MoooomName;
}

/** Whether saving will open the share sheet, so the button can show that. */
function opensShareSheet(): boolean {
  const probe = new File(['{}'], 'probe.json', { type: 'application/json' });
  const phone = window.matchMedia('(pointer: coarse)').matches;
  return phone && (navigator.canShare?.({ files: [probe] }) ?? false);
}

interface ExportProps {
  report: Report;
  run: Progress;
  rows: Row[];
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

export function Export({ report, run, rows }: ExportProps) {
  const [model, setModel] = useState('');
  const [said, copy] = useCopy();
  const ready = canSave(run.status);
  return (
    <div className="not-prose space-y-3">
      <ModelField model={model} onModel={setModel} />
      <div className="flex flex-wrap items-center gap-3">
        <Action
          icon={opensShareSheet() ? 'shareSquare' : 'download'}
          ready={ready}
          label="deviceCheck.save"
          onClick={() => void save(run, rows, model)}
        />
        <Action
          ready={ready}
          label="deviceCheck.copyData"
          onClick={() => copy(dataOf(run, rows, model))}
        />
        <Action
          ready={ready}
          label="deviceCheck.copy"
          onClick={() => copy(plainReport(report, t))}
        />
        <span role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
          {said}
        </span>
      </div>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        {ready ? '' : `${t('deviceCheck.waiting')} `}
        {t('deviceCheck.holds')}
      </p>
    </div>
  );
}
