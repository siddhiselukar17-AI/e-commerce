import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { assertLocalMirrorMongoTarget, isLocalMirrorMode } from './localMirror';

let MONGODB_URI = process.env.MONGODB_URI?.trim();

if (isLocalMirrorMode()) {
  MONGODB_URI = process.env.LOCAL_MONGO_URI?.trim();

  if (!MONGODB_URI) {
    throw new Error('LOCAL_MIRROR_MODE=true requires LOCAL_MONGO_URI to point at local MongoDB');
  }

  assertLocalMirrorMongoTarget(MONGODB_URI);
}

if (MONGODB_URI?.includes('=')) {
  const parts = MONGODB_URI.split('=');
  if (parts[0]?.trim() === 'MONGODB_URI') {
    const fullValue = parts.slice(1).join('=').trim();
    const whatsappIndex = fullValue.indexOf('WHATSAPP_API_KEY');
    MONGODB_URI = whatsappIndex > 0 
      ? fullValue.substring(0, whatsappIndex).trim()
      : fullValue;
  }
}

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

interface CachedConnection {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

let cached: CachedConnection = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

// Mobile number on registration customers is optional now. The legacy plain
// unique index would reject a second customer without a number, so replace it
// with a partial unique index that only applies when a number is stored.
// Existing data is left untouched.
async function migrateOptionalMobileIndex(conn: typeof mongoose) {
  try {
    const coll = conn.connection.collection('registrationcustomers');
    const indexes = await coll.indexes().catch(() => [] as any[]);
    const legacy = indexes.find((i: any) => i.key?.mobileNumber === 1 && i.unique && !i.partialFilterExpression);
    if (legacy?.name) {
      await coll.dropIndex(legacy.name);
      console.log('🔧 Replaced legacy unique mobileNumber index with partial unique index');
    }
    if (!indexes.some((i: any) => i.name === 'mobileNumber_unique_when_set')) {
      await coll.createIndex(
        { mobileNumber: 1 },
        { unique: true, name: 'mobileNumber_unique_when_set', partialFilterExpression: { mobileNumber: { $type: 'string' } } },
      );
    }
  } catch (error) {
    console.warn('⚠️ Could not migrate mobileNumber index:', error);
  }
  return conn;
}

export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = mongoose.connect(MONGODB_URI!, opts).then((mongoose) => {
      console.log('✅ MongoDB connected successfully');
      return migrateOptionalMobileIndex(mongoose);
    }).catch((error) => {
      console.error('❌ MongoDB connection error:', error);
      throw error;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

declare global {
  var mongoose: CachedConnection;
}
