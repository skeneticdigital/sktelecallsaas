import mongoose from 'mongoose';
import { env } from './env';
import { ensureSeeded } from './seedOnEmpty';

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    await ensureSeeded();
    return;
  }
  mongoose.set('strictQuery', true);
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(env.mongodbUri, {
      autoIndex: env.nodeEnv !== 'production',
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
      maxPoolSize: 10,
    });
  }
  await connectionPromise;
  await ensureSeeded();
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  connectionPromise = null;
}
