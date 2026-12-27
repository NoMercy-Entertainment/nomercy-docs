/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useId, useState } from 'react';

import { Button } from '@/components/protocol/Button';
import { deliver } from '@/lib/device-check/deliver';
import { buildSave, canSave, fileName } from '@/lib/device-check/save';
import { buildCommit } from '@/lib/device-check/settings';
import type { Row } from '@/lib/device-check/summary';
import { plainReport, type Report } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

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
        className="mt-1 w-full max-w-xs rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-base text-zinc-900 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
      />
    </div>
  );
}

function Action({ ready, onClick, label, main = false }: ActionProps) {
  return (
    <Button
      type="button"
      variant={main ? 'filled' : 'outline'}
      className="disabled:cursor-not-allowed disabled:opacity-50"
      disabled={!ready}
      onClick={onClick}
    >
      {t(label)}
    </Button>
  );
}

interface ActionProps {
  ready: boolean;
  onClick: () => void;
  label: string;
  main?: boolean;
}

interface ExportProps {
  report: Report;
  run: Progress;
  rows: Row[];
}

export function Export({ report, run, rows }: ExportProps) {
  const [model, setModel] = useState('');
  const [said, setSaid] = useState('');
  const ready = canSave(run.status);
  const copy = (text: string): void => {
    navigator.clipboard.writeText(text).then(
      () => setSaid(t('deviceCheck.copied')),
      () => setSaid(t('deviceCheck.copyFailed')),
    );
  };
  return (
    <div className="not-prose space-y-3">
      <ModelField model={model} onModel={setModel} />
      <div className="flex flex-wrap items-center gap-3">
        <Action
          main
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
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{t('deviceCheck.holds')}</p>
    </div>
  );
}
