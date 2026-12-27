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
import { OutcomeIcon, WrongIcon } from './Marks';

// An untested clip shows the browser's word, not a mark.
const outcomes: Outcome[] = ['plays', 'stutters', 'no-sound', 'sound-untested', 'fails'];
const sticky = 'sticky left-0 bg-white dark:bg-zinc-900';

function LegendLine({ mark, text }: { mark: ReactNode; text: string }) {
  return (
    <li className="flex items-start gap-2">
      <span className="flex h-5 w-5 flex-none items-center justify-center">{mark}</span>
      {text}
    </li>
  );
}

/** Explains only the marks this result holds. */
function Legend({ rows }: { rows: Row[] }) {
  const present = outcomes.filter((outcome) => rows.some((row) => row.verdict.outcome === outcome));
  const wrong = rows.some((row) => row.verdict.difference);
  const words = rows.some((row) => row.verdict.outcome === 'not-tested');
  return (
    <>
      <ul
        aria-label={t('deviceCheck.matrix.legend')}
        className="space-y-1 text-sm text-zinc-700 dark:text-zinc-300"
      >
        {present.map((outcome) => (
          <LegendLine
            key={outcome}
            mark={<OutcomeIcon outcome={outcome} />}
            text={t(`deviceCheck.meaning.${outcome}`)}
          />
        ))}
        {wrong && <LegendLine mark={<WrongIcon />} text={t('deviceCheck.meaning.wrong')} />}
      </ul>
      {words && (
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {t('deviceCheck.meaning.words')}
        </p>
      )}
    </>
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
      <th scope="row" className={`${sticky} py-0.5 pr-2 text-left align-middle font-normal`}>
        {name}
      </th>
      {line.cells.map((row, index) => (
        <td key={columns[index]} className="w-12 min-w-12 py-0.5 align-middle sm:w-16 sm:min-w-16">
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
    <div>
      <h4 className="mt-6 mb-2 font-semibold text-zinc-900 dark:text-white">{title}</h4>
      <table data-matrix className="border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${sticky} pr-2 text-left align-bottom`}>
              {t('deviceCheck.matrix.format')}
            </th>
            {grid.columns.map((column) => (
              <th key={column} scope="col" className="text-center align-bottom text-xs sm:text-sm">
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
    </div>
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
            className="flex items-center justify-between gap-3 border-b border-zinc-900/10 py-0.5 dark:border-white/10"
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
      <Legend rows={rows} />
      <div className="flex flex-wrap items-start gap-x-12">
        <GridTable title={t('deviceCheck.matrix.video')} grid={video} named={videoName} />
        <GridTable
          title={t('deviceCheck.matrix.sound')}
          grid={sound}
          named={(line) => codecName(line.name)}
        />
      </div>
      <Others rows={others} />
    </>
  );
}
