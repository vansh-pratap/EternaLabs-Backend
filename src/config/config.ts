import dotenv from 'dotenv';
dotenv.config();

export const config = {
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  port: process.env.PORT || 3000,
};