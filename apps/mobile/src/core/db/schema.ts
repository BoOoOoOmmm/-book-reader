import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const books = sqliteTable(
  'books',
  {
    id: text('id').primaryKey(),
    sha256: text('sha256').notNull(),
    format: text('format', { enum: ['epub', 'pdf'] }).notNull(),
    title: text('title').notNull(),
    sortTitle: text('sort_title'),
    author: text('author'),
    series: text('series'),
    seriesIndex: real('series_index'),
    language: text('language'),
    publisher: text('publisher'),
    publishedYear: integer('published_year'),
    description: text('description'),
    filePath: text('file_path').notNull(),
    fileSize: integer('file_size').notNull(),
    coverPath: text('cover_path'),
    pageCount: integer('page_count'),
    hasTextLayer: integer('has_text_layer').notNull().default(1),
    parseStatus: text('parse_status', { enum: ['ok', 'partial', 'failed'] })
      .notNull()
      .default('ok'),
    parseWarnings: text('parse_warnings'),
    isMissing: integer('is_missing').notNull().default(0),
    addedAt: integer('added_at').notNull(),
    lastOpenedAt: integer('last_opened_at'),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  table => [
    uniqueIndex('idx_books_sha256').on(table.sha256),
    index('idx_books_last_opened').on(table.lastOpenedAt),
    index('idx_books_author').on(table.sortTitle),
  ],
);

export const readingState = sqliteTable('reading_state', {
  bookId: text('book_id')
    .primaryKey()
    .references(() => books.id, { onDelete: 'cascade' }),
  locatorJson: text('locator_json').notNull(),
  progress: real('progress').notNull(),
  chapterTitle: text('chapter_title'),
  updatedAt: integer('updated_at').notNull(),
  deviceId: text('device_id').notNull(),
});

export const settings = sqliteTable('settings', {
  scope: text('scope', { enum: ['global', 'collection', 'book'] }).notNull(),
  scopeId: text('scope_id').notNull().default(''),
  key: text('key').notNull(),
  value: text('value').notNull(),
}, table => [
  sql`PRIMARY KEY (${table.scope}, ${table.scopeId}, ${table.key})`,
]);

export type BookRow = typeof books.$inferSelect;
export type ReadingStateRow = typeof readingState.$inferSelect;
