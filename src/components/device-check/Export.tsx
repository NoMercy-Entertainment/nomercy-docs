/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';

import { Button } from '@/components/protocol/Button';
import type { DeviceFacts } from '@/lib/device-check/browser/page';
import type { Row } from '@/lib/device-check/summary';
import { plainReport, type Report } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

interface ExportProps {
  report: Report;
  facts: DeviceFacts | undefined;
  rows: Row[];
}

function download(facts: DeviceFacts | undefined, rows: Row[]): void {
  const results = rows.map(({ clip, claim, verdict, attempts }) => ({
    clip: clip.name,
    claim,
    ...verdict,
    attempts,
  }));
  const data = { userAgent: navigator.userAgent, device: facts, results };
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'device-check.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

export function Export({ report, facts, rows }: ExportProps) {
  const [copied, setCopied] = useState('');
  const copy = (): void => {
    navigator.clipboard.writeText(plainReport(report, t)).then(
      () => setCopied(t('deviceCheck.copied')),
      () => setCopied(t('deviceCheck.copyFailed')),
    );
  };
  return (
    <div className="not-prose flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" onClick={copy}>
        {t('deviceCheck.copy')}
      </Button>
      <Button type="button" variant="outline" onClick={() => download(facts, rows)}>
        {t('deviceCheck.download')}
      </Button>
      <span role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
        {copied}
      </span>
    </div>
  );
}
