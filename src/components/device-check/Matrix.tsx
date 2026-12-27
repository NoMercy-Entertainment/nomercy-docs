/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { ReactNode } from 'react';

import { buildMatrix, type Grid, type Line } from '@/lib/device-check/matrix';
import type { Row } from '@/lib/device-check/summary';
import type { Outcome } from '@/lib/device-check/verdict';
import { clipLabel, codecName, formatName } from '@/lib/device-check/words';
import { t } from '@/lib/i18n';

import { Cell } from './Cell';
import { OutcomeIcon, wrongBackground, WrongIcon } from './Marks';

const outcomes: Outcome[] = [
  'plays',
  'stutters',
  'no-sound',
  'sound-untested',
  'fails',
  'not-tested',
];
const sticky = 'sticky left-0 bg-white dark:bg-zinc-900';

function Legend() {
  return (
    <ul
      aria-label={t('deviceCheck.matrix.legend')}
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-700 dark:text-zinc-300"
    >
      {outcomes.map((outcome) => (
        <li key={outcome} className="flex items-center gap-1.5">
          <OutcomeIcon outcome={outcome} />
          {t(`deviceCheck.outcome.${outcome}`)}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className={`inline-flex p-0.5 ${wrongBackground}`}>
          <WrongIcon />
        </span>
        {t('deviceCheck.matrix.wrong')}
      </li>
    </ul>
  );
}

/** `4K` over `60 fps` for a video column, the layout for a sound column. */
function columnHead(column: string): ReactNode {
  const [size, fps] = column.split(/(?<=p)/);
  if (!fps) return column;
  return (
    <>
      {size === '2160p' ? '4K' : size}
      <br />
      {fps} fps
    </>
  );
}

function GridRow({ name, line, columns }: { name: string; line: Line; columns: string[] }) {
  return (
    <tr className="border-t border-zinc-900/10 dark:border-white/10">
      <th scope="row" className={`${sticky} py-1.5 pr-2 text-left font-normal`}>
        {name}
      </th>
      {line.cells.map((row, index) => (
        <td key={columns[index]} className="min-w-10 px-0.5 py-1.5 text-center sm:min-w-16">
          {row && <Cell row={row} />}
        </td>
      ))}
    </tr>
  );
}

function GridTable({
  title,
  grid,
  named,
}: {
  title: string;
  grid: Grid;
  named: (l: Line) => string;
}) {
  if (!grid.lines.length) return null;
  return (
    <>
      <h4 className="mt-6 mb-2 font-semibold text-zinc-900 dark:text-white">{title}</h4>
      <table data-matrix className="border-collapse text-[0.8125rem] sm:text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${sticky} pr-2 text-left align-bottom`}>
              {t('deviceCheck.matrix.format')}
            </th>
            {grid.columns.map((column) => (
              <th key={column} scope="col" className="px-0.5 text-center text-[0.6875rem]/4">
                {columnHead(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.lines.map((line) => (
            <GridRow key={line.name} name={named(line)} line={line} columns={grid.columns} />
          ))}
        </tbody>
      </table>
    </>
  );
}

function Others({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <>
      <h4 className="mt-6 mb-2 font-semibold text-zinc-900 dark:text-white">
        {t('deviceCheck.matrix.others')}
      </h4>
      <ul className="grid gap-x-8 text-sm text-zinc-700 sm:grid-cols-2 dark:text-zinc-300">
        {rows.map((row) => (
          <li
            key={row.clip.name}
            className="flex items-center justify-between gap-3 border-b border-zinc-900/10 py-1 dark:border-white/10"
          >
            <span>{clipLabel(row.clip, t)}</span>
            <span className="text-right">
              <Cell row={row} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function firstClip(line: Line) {
  return line.cells.find((row) => row)?.clip;
}

function videoName(line: Line): string {
  const clip = firstClip(line);
  return clip ? formatName(clip) : line.name;
}

export function Matrix({ rows }: { rows: Row[] }) {
  const { video, sound, others } = buildMatrix(rows);
  return (
    <>
      <Legend />
      <GridTable title={t('deviceCheck.matrix.video')} grid={video} named={videoName} />
      <GridTable
        title={t('deviceCheck.matrix.sound')}
        grid={sound}
        named={(line) => codecName(line.name)}
      />
      <Others rows={others} />
    </>
  );
}
