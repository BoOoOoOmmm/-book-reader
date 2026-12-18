import { eq } from 'drizzle-orm';
import { db, schema } from './index';
import type { Locator } from '../../domain/reader-engine';

const DEVICE_ID = 'local';

export async function savePosition(
  bookId: string,
  locator: Locator,
  chapterTitle?: string,
): Promise<void> {
  const now = Date.now();
  await db
    .insert(schema.readingState)
    .values({
      bookId,
      locatorJson: JSON.stringify(locator),
      progress: locator.totalProgression,
      chapterTitle: chapterTitle ?? null,
      updatedAt: now,
      deviceId: DEVICE_ID,
    })
    .onConflictDoUpdate({
      target: schema.readingState.bookId,
      set: {
        locatorJson: JSON.stringify(locator),
        progress: locator.totalProgression,
        chapterTitle: chapterTitle ?? null,
        updatedAt: now,
        deviceId: DEVICE_ID,
      },
    });
}

export async function loadPosition(
  bookId: string,
): Promise<Locator | null> {
  const rows = await db
    .select()
    .from(schema.readingState)
    .where(eq(schema.readingState.bookId, bookId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return JSON.parse(row.locatorJson) as Locator;
}
