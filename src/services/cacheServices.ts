import Redis from 'ioredis';
import { config } from '../config/config';

const redisClient = new Redis(config.redisUrl);

redisClient.on('connect', () => {
  console.log('Connected to Redis');
});

redisClient.on('error', (err) => {
  console.error('Redis connection error:', err);
});

export const cacheService = {
  get: async (key: string): Promise<string | null> => {
    return redisClient.get(key);
  },


  set: async (key: string, value: string, ttlInSeconds: number): Promise<'OK'> => {
    return redisClient.set(key, value, 'EX', ttlInSeconds);
  },
  
};