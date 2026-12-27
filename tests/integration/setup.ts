import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { freePort, migrateDatabase, startPostgres } from '../../scripts/pg';

declare module 'vitest' { interface ProvidedContext { databaseUrl: string } }
export default async function setup(project: TestProject) {
  const pg = await startPostgres(mkdtempSync(join(tmpdir(), 'senduk-test-')), await freePort(), false);
  await migrateDatabase(pg.url);
  project.provide('databaseUrl', pg.url);
  return pg.stop;
}
