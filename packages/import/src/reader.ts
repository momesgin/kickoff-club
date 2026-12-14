import type { CsvSheet } from './csv.ts';
import type { LogoSheet } from './logo-sheet.ts';
import type { Screenshot } from './screenshot.ts';

/** An uploaded screenshot. Only JPEG and PNG: what phones and group chats save. */
export interface ScreenshotImage {
  readonly data: Uint8Array;
  readonly mediaType: 'image/jpeg' | 'image/png';
}

export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface ScreenshotReading {
  readonly screenshot: Screenshot;
  /** The model that read it, for the cost and the record. */
  readonly model: string;
  readonly usage: TokenUsage;
}

/** Why a screenshot couldn't be read: the reader declined, ran out of room, or failed. */
export class ScreenshotReadError extends Error {
  override readonly name = 'ScreenshotReadError';
  readonly reason: 'declined' | 'too-long' | 'unreadable';

  constructor(reason: 'declined' | 'too-long' | 'unreadable') {
    super(`The screenshot couldn't be read (${reason}).`);
    this.reason = reason;
  }
}

/**
 * Reads one league screenshot into a `Screenshot`. The app depends on this interface only; the
 * Claude adapter lives in `adapters/anthropic` (ADR 0006), so another reader is one new folder.
 */
export interface ScreenshotReader {
  read(image: ScreenshotImage): Promise<ScreenshotReading>;
}

export interface LogoSheetReading {
  readonly sheet: LogoSheet;
  readonly model: string;
  readonly usage: TokenUsage;
}

/**
 * Finds the team logos in one image (a league poster, a grid of badges) and names them (#212).
 * Errors are the same `ScreenshotReadError` as the screenshot reader's.
 */
export interface LogoSheetReader {
  read(image: ScreenshotImage): Promise<LogoSheetReading>;
}

export interface CsvSheetReading {
  readonly sheet: CsvSheet;
  readonly model: string;
  readonly usage: TokenUsage;
}

/**
 * Reads a CSV of picks in any layout into one shape (#45). Errors are the same
 * `ScreenshotReadError` as the screenshot reader's.
 */
export interface CsvSheetReader {
  read(text: string): Promise<CsvSheetReading>;
}
