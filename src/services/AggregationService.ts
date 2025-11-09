import { TokenData } from '../types/token';
import { 
  fetchFromDexScreener, 
  fetchFromGeckoTerminal,
  getSharedSolPrice 
} from './apiClient';
import { cacheService } from './cacheServices';
import { webSocketService } from './WebSocketService';

const CACHE_KEY = 'tokens:all';
const CACHE_TTL_SECONDS = 30;

export function generateDiff(oldTokenMap: Map<string, TokenData>, newTokens: TokenData[]): TokenData[] {
  const diff: TokenData[] = [];
  for (const newToken of newTokens) {
    const oldToken = oldTokenMap.get(newToken.tokenAddress);
    if (!oldToken) { continue; } 

    const hasPriceChanged = newToken.priceSol !== oldToken.priceSol;
    const hasVolumeChanged = newToken.volumeSol !== oldToken.volumeSol;
    const hasMarketCapChanged = newToken.marketCapSol !== oldToken.marketCapSol;

    if (hasPriceChanged || hasVolumeChanged || hasMarketCapChanged) {
      diff.push(newToken);
    }
  }
  return diff;
}

export async function refreshCache(): Promise<TokenData[]> {
  console.log('Starting data aggregation...');
  
  let oldTokenMap = new Map<string, TokenData>();
  try {
    const oldDataString = await cacheService.get(CACHE_KEY);
    if (oldDataString) {
      const oldTokens = JSON.parse(oldDataString) as TokenData[];
      oldTokenMap = new Map<string, TokenData>(oldTokens.map(t => [t.tokenAddress, t]));
    }
  } catch (error) {
    console.warn('Could not get old cache data for diffing:', error);
  }

  const solPriceUsd = await getSharedSolPrice();
  if (solPriceUsd === 0) {
    console.error('CRITICAL: Aborting aggregation, could not determine SOL price.');
    return []; 
  }

  const allFetchers = [
    fetchFromDexScreener(solPriceUsd),
    fetchFromGeckoTerminal(solPriceUsd),
  ];

  const results = await Promise.allSettled(allFetchers);
  const tokenMap = new Map<string, TokenData>();

  results.forEach((result, index) => {
    const sourceName = index === 0 ? 'DexScreener' : 'GeckoTerminal';
    if (result.status === 'fulfilled') {
      console.log(`Successfully fetched from ${sourceName}. Merging ${result.value.length} tokens.`);
      for (const token of result.value) {
        tokenMap.set(token.tokenAddress, token);
      }
    } else {
      console.error(`Failed to fetch from ${sourceName}:`, result.reason);
    }
  });

  const mergedTokens = Array.from(tokenMap.values());
  console.log(`Aggregation complete. Total unique tokens: ${mergedTokens.length}`);
  
  if (mergedTokens.length > 0) {
    try {
      const stringifiedData = JSON.stringify(mergedTokens);
      await cacheService.set(CACHE_KEY, stringifiedData, CACHE_TTL_SECONDS);
      console.log(`Successfully cached ${mergedTokens.length} tokens.`);
    } catch (error) {
      console.error('Failed to write to cache:', error);
    }
  }
  
  const diffPayload = generateDiff(oldTokenMap, mergedTokens);
  if (diffPayload.length > 0) {
    console.log(`Broadcasting data update for ${diffPayload.length} tokens.`);
    webSocketService.getIO().emit('data_update', diffPayload);
  } else {
    console.log('No significant changes detected. Skipping broadcast.');
  }

  return mergedTokens;
}

async function getAggregatedTokens(): Promise<TokenData[]> {
  try {
    const cachedData = await cacheService.get(CACHE_KEY);
    if (cachedData) {
      return JSON.parse(cachedData) as TokenData[];
    }
  } catch (error) {
    console.error('Failed to read from cache:', error);
  }
  console.log('Cache MISS. Returning empty array. (Will be populated by cron job)');
  return [];
}

export const aggregationService = {
  getAggregatedTokens,
  refreshCache, 
};