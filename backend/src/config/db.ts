import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri, {
    autoIndex: env.nodeEnv !== 'production',
  });
  console.log(`[DB] Connected to MongoDB`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
