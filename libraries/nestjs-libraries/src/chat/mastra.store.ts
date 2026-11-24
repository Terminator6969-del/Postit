// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { PostgresStore } from '@mastra/pg';

export const pStore = new PostgresStore({
  id: 'postitza-store',
  connectionString: process.env.DATABASE_URL!,
});
