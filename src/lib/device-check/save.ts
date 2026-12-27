/*
 * Copyright (c) NoMercy Entertainment
 * Licensed under the Apache License, Version 2.0. See LICENSE for details.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Agent } from './agent.ts';
import type { Clip, RunMode } from './clips.ts';
import type { Row } from './summary.ts';
import type { Measurement } from './verdict.ts';

/** Raise this when a field changes meaning, so old files stay readable. */
export const schemaVersion = 3;

export interface Visibility {
  at: string;
  hidden: boolean;
}

export interface DeviceDetails extends Agent {
  userAgent: string;
  /** What `userAgentData` offers; `null` where the browser has none. */
  userAgentData: unknown;
  screen: { width: number; height: number; devicePixelRatio: number; orientation: string | null };
  viewport: { width: number; height: number };
  /** The answer to each media query, keyed by the query itself. */
  mediaQueries: Record<string, boolean>;
  /** How often the page draws, which is not the refresh rate of the screen. */
  pageFrameRate: number | null;
  cores: number | null;
  memoryGigabytes: number | null;
  touchPoints: number;
  webglRenderer: string | null;
  apis: { mediaSource: boolean; managedMediaSource: boolean; mediaCapabilities: boolean };
  audioChannels: number | null;
  power: { saveData: boolean | null; charging: boolean | null; batteryLevel: number | null };
  standalone: boolean;
}

export interface SaveInput {
  commit: string;
  mode: RunMode;
  stopped: boolean;
  startedAt: string;
  endedAt: string;
  planned: number;
  visibility: Visibility[];
  device: DeviceDetails | undefined;
  /** Typed by the visitor; phones often do not say which model they are. */
  model: string;
  rows: Row[];
}

/** A button that saves or copies works once a run has ended, however it ended. */
export function canSave(status: string): boolean {
  return status === 'done' || status === 'stopped';
}

function errorParts(error: string): { errorCode: string | null; errorText: string | null } {
  const code = /^([\w-]+):\s?/.exec(error);
  const text = code ? error.slice(code[0].length) : error;
  return { errorCode: code?.[1] ?? null, errorText: text || null };
}

function playOf(run: Measurement, expected: number) {
  return {
    route: run.route ?? null,
    startMs: run.startMs ?? null,
    framesShown: run.shown ?? null,
    framesDecoded: run.frames ?? null,
    framesDropped: run.dropped,
    framesExpected: expected,
    speed: Math.round(run.speed * 100) / 100,
    pictureWidth: run.width,
    brightness: run.brightness,
    soundHeard: run.peak === undefined ? null : run.peak > 0,
    soundPeak: run.peak ?? null,
    audioBytesDecoded: run.audioBytes ?? null,
    ...errorParts(run.error),
    downloadFailed: run.lost ?? false,
  };
}

function clipOf({ name, group, codec, container, size, fps, hdr, layout, file }: Clip) {
  return { name, group, codec, container, size, fps, hdr, layout, file };
}

function resultOf({ clip, claim, verdict, runs = [], otherRoute, interrupted = 0 }: Row) {
  const plays = otherRoute ? [...runs, otherRoute] : runs;
  return {
    clip: clipOf(clip),
    browser: { answer: claim.answer, smooth: claim.smooth ?? null, asked: claim.asked ?? [] },
    outcome: verdict.outcome,
    difference: verdict.difference ?? null,
    framesShown: verdict.shownFrames,
    framesExpected: verdict.expectedFrames,
    route: runs.at(-1)?.route ?? null,
    retries: Math.max(0, runs.length - 1),
    hiddenDuringRun: interrupted > 0,
    plays: plays.map((run) => playOf(run, verdict.expectedFrames)),
  };
}

export function buildSave(input: SaveInput) {
  const { commit, mode, stopped, startedAt, endedAt, planned, visibility } = input;
  return {
    schema: schemaVersion,
    page: { name: 'device-check', commit },
    run: {
      type: mode,
      ended: stopped ? 'stopped' : 'finished',
      startedAt,
      endedAt,
      clipsPlanned: planned,
      clipsTested: input.rows.length,
      visibilityChanges: visibility,
    },
    deviceModel: input.model.trim() || null,
    device: input.device ?? null,
    results: input.rows.map(resultOf),
  };
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'unknown';
}

export function fileName({ system, browser }: Partial<Agent>, endedAt: string): string {
  const names = [system?.name ?? '', browser?.name ?? ''].map(slug);
  return `device-check-${names.join('-')}-${endedAt.slice(0, 10)}.json`;
}
