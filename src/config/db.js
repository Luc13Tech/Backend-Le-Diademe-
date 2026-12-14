import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);
// Neutralise les opérateurs MongoDB ($ne, $gt…) injectés dans les filtres.
mongoose.set('sanitizeFilter', true);

export async function connectDB(uri = env.mongoUri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, maxPoolSize: 10 });
  console.log('[db] MongoDB connecté');
}
