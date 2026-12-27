/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Fragment } from 'react';

import { clipGroups, type ClipGroup } from '@/lib/device-check/clips';
import type { Row } from '@/lib/device-check/summary';
import { claimWord, clipLabel, differenceSentence } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { OutcomeLabel } from './OutcomeLabel';

function ResultRow({ row }: { row: Row }) {
  const { difference, outcome } = row.verdict;
  const note = differenceSentence(row, t);
  const marked = difference ? 'bg-amber-400/10' : '';
  return (
    <Fragment>
      <tr className={`${marked} ${note ? 'border-b-0!' : ''}`}>
        <th scope="row" className="pr-2 text-left font-normal">
          {clipLabel(row.clip, t)}
        </th>
        <td>{claimWord(row.claim, t)}</td>
        <td>
          <OutcomeLabel outcome={outcome} />
        </td>
      </tr>
      {note && (
        <tr className={marked}>
          <td colSpan={3} className="font-semibold">
            <span aria-hidden="true">&#9888; </span>
            {note}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function GroupTable({ group, rows }: { group: ClipGroup; rows: Row[] }) {
  return (
    <>
      <h4>{t(`deviceCheck.group.${group}`)}</h4>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('deviceCheck.results.format')}</th>
            <th scope="col">{t('deviceCheck.results.claim')}</th>
            <th scope="col">{t('deviceCheck.results.outcome')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <ResultRow key={row.clip.name} row={row} />
          ))}
        </tbody>
      </table>
    </>
  );
}

export function ResultTables({ rows }: { rows: Row[] }) {
  return clipGroups.map((group) => {
    const mine = rows.filter((row) => row.clip.group === group);
    return mine.length ? <GroupTable key={group} group={group} rows={mine} /> : null;
  });
}
