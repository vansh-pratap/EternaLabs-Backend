import cron from 'node-cron';
import { aggregationService } from '../services/AggregationService';

let isTaskRunning = false;

const task = async () => {
  if (isTaskRunning) {
    console.log('Token refresh task is already running. Skipping this cycle.');
    return;
  }

  console.log('Running scheduled token refresh...');
  isTaskRunning = true;

  try {
    await aggregationService.refreshCache();
  } catch (error) {
    console.error('Error during scheduled token refresh:', error);
  } finally {
    isTaskRunning = false;
    console.log('Token refresh task finished.');
  }
};

export const startTokenRefresher = () => {
  console.log('Initializing token refresher (runs every 25 seconds)...');
  cron.schedule('*/25 * * * * *', task, {
    timezone: 'UTC',
  });
};