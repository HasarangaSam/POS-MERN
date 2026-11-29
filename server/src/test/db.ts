import { afterAll, afterEach, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../config/db';

/**
 * Call once at the top of a DB-backed test file. Starts a single-node in-memory
 * replica set (needed for transactions), wipes collections between tests.
 */
export function useTestDb(): void {
  let replSet: MongoMemoryReplSet | undefined;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDb(replSet.getUri());
    await mongoose.connection.syncIndexes();
  }, 120_000);

  afterEach(async () => {
    const collections = await mongoose.connection.db?.collections();
    await Promise.all((collections ?? []).map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDb();
    await replSet?.stop();
  });
}
