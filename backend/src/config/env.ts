import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/skenetic_callflow',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_in_prod_32chars',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_prod_32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  telephonyProvider: process.env.TELEPHONY_PROVIDER || 'none',
  telephonyApiKey: process.env.TELEPHONY_API_KEY || '',
  telephonyApiSecret: process.env.TELEPHONY_API_SECRET || '',
  telephonyCallerId: process.env.TELEPHONY_CALLER_ID || '',
  telephonyWebhookSecret: process.env.TELEPHONY_WEBHOOK_SECRET || '',
};
