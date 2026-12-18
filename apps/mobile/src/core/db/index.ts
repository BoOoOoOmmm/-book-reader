import { drizzle } from 'drizzle-orm/op-sqlite';
import { open } from '@op-engineering/op-sqlite';
import * as schema from './schema';

export const db = drizzle(
  open({ name: 'reader.sqlite', encryptionKey: undefined }),
  { schema },
);

export { schema };
