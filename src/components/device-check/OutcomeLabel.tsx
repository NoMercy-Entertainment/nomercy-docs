/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Tag } from '@/components/protocol/Tag';
import type { Outcome } from '@/lib/device-check/verdict';
import { t } from '@/lib/i18n';

const looks: Record<Outcome, { color: 'emerald' | 'amber' | 'rose' | 'zinc'; icon: string }> = {
  plays: { color: 'emerald', icon: 'M3 8.5 6.5 12 13 4.5' },
  stutters: { color: 'amber', icon: 'M2 8h2l2-4 4 8 2-4h2' },
  'no-sound': { color: 'rose', icon: 'M2 6h3l3-3v10l-3-3H2zM11 6l3 4M14 6l-3 4' },
  'sound-untested': { color: 'zinc', icon: 'M2 6h3l3-3v10l-3-3H2zM11 6a2 2 0 1 1 2 2v1M13 12v.5' },
  fails: { color: 'rose', icon: 'M4 4l8 8M12 4l-8 8' },
  'not-tested': { color: 'zinc', icon: 'M3 8h10' },
};

export function OutcomeLabel({ outcome }: { outcome: Outcome }) {
  const { color, icon } = looks[outcome];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 fill-none stroke-current stroke-2"
      >
        <path d={icon} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Tag color={color} variant="medium">
        {t(`deviceCheck.outcome.${outcome}`)}
      </Tag>
    </span>
  );
}
