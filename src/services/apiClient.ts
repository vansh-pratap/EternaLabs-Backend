import axios from 'axios';
import https from 'https';
import { TokenData } from '../types/token';
import { sleep } from '../utils/sleep';

const httpsAgent = new https.Agent({ keepAlive: true });

const api = axios.create({ httpsAgent } as any);

const DEXSCREENER_API = 'https://api.dexscreener.com/latest/dex';
const GECKOTERMINAL_API = 'https://api.geckoterminal.com/api/v2';

const SOL_ADDRESS = 'So11111111111111111111111111111111111111112';
const USDC_ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_NETWORK = 'solana';

async function fetchWithRetry(url: string, retries = 3, backoff = 500) {
  try {
    const response = await api.get<any>(url);
    return response.data;

  } catch (error: any) {
    if (error.response) { 
      const status = error.response.status;

      if (status === 404) {
        console.error(`Failed to fetch from ${url}: 404 Not Found.`);
        throw new Error(`404 Not Found at ${url}`);
      }
      if (status === 429 && retries > 0) {
        console.warn(`Rate limit hit. Retrying in ${backoff}ms... (${retries} retries left)`);
        await sleep(backoff);
        return fetchWithRetry(url, retries - 1, backoff * 2);
      }
    }
    console.error(`Failed to fetch from ${url}:`, error.message);
    throw error;
  }
}

//dexscreener
async function getSolPriceFromDexScreener(): Promise<number> {
  const url = `${DEXSCREENER_API}/tokens/${SOL_ADDRESS}`;
  try {
    const data = await fetchWithRetry(url);
    if (!data || !data.pairs) {
      console.warn('DexScreener: No pairs found for SOL token.');
      return 0;
    }
    const solUsdcPair = data.pairs.find((p: any) => 
      p.quoteToken.address === USDC_ADDRESS
    );
    if (solUsdcPair && solUsdcPair.priceUsd) {
      const price = parseFloat(solUsdcPair.priceUsd);
      console.log(`DexScreener: Found SOL/USDC price: $${price}`);
      return price;
    }
  } catch (error: any) {
    console.error(`DexScreener: Error fetching SOL price:`, error.message);
  }
  console.warn('DexScreener: Could not determine SOL/USD price.');
  return 0;
}

//gecko terminal
async function getSolPriceFromGecko(): Promise<number> {
  const url = `${GECKOTERMINAL_API}/search/pools?query=SOL%2FUSDC&network=${SOL_NETWORK}&limit=5`;
  try {
    const data = await fetchWithRetry(url);
    const solUsdcPool = data?.data.find((p: any) => {
      const attrs = p.attributes;
      return attrs.name === 'SOL/USDC' &&
             attrs.base_token_price_usd &&
             attrs.quote_token_price_usd;
    });
    if (solUsdcPool) {
      const priceUsd = parseFloat(solUsdcPool.attributes.base_token_price_usd);
      if (priceUsd > 1) {
        console.log(`GeckoTerminal: Found SOL/USDC price: $${priceUsd}`);
        return priceUsd;
      }
    }
  } catch (error: any) {
    console.error('GeckoTerminal: Failed to fetch SOL/USD price from search.', error.message);
  }
  console.warn('GeckoTerminal: Could not get SOL/USD price.');
  return 0;
}

export async function getSharedSolPrice(): Promise<number> {
  let price = await getSolPriceFromDexScreener();
  if (price > 0) return price;
  
  console.warn('DexScreener failed to get SOL price, trying GeckoTerminal...');
  price = await getSolPriceFromGecko();
  
  if (price === 0) {
    console.error('CRITICAL: Could not determine SOL/USD price from any source.');
  }
  return price;
}

export function normalizeDexScreenerData(pair: any, solPriceUsd: number): TokenData | null {
  if (pair.quoteToken.symbol !== 'SOL' && pair.quoteToken.symbol !== 'WSOl') return null;
  if (pair.baseToken.address === SOL_ADDRESS) return null;

  const validSolPrice = solPriceUsd;
  const volumeUsd = parseFloat(pair.volume?.h24) || 0;
  const marketCapUsd = parseFloat(pair.marketCap) || 0;
  const buys = parseInt(pair.txns?.h24?.buys) || 0;
  const sells = parseInt(pair.txns?.h24?.sells) || 0;

  const token: TokenData = {
    tokenAddress: pair.baseToken.address,
    tokenName: pair.baseToken.name,
    tokenTicker: pair.baseToken.symbol,
    priceSol: parseFloat(pair.priceNative) || 0,
    liquiditySol: parseFloat(pair.liquidity?.quote) || 0,
    price1hrChange: parseFloat(pair.priceChange?.h1) || 0,
    volumeSol: (volumeUsd / validSolPrice),
    marketCapSol: (marketCapUsd / validSolPrice),
    transactionCount: buys + sells,
    protocol: pair.dexId || 'unknown',
    lastUpdated: Math.floor(Date.now() / 1000),
    source: 'dexscreener',
  };
  return token;
}

export async function fetchFromDexScreener(solPriceUsd: number): Promise<TokenData[]> {
  console.log('Fetching token list from DexScreener...');
  const url = `${DEXSCREENER_API}/search?q=solana&limit=50`;
  let data;
  try {
    data = await fetchWithRetry(url);
  } catch (error: any) {
    console.error('DexScreener: Fetch top pairs failed.', error.message);
    return [];
  }
  if (!data || !data.pairs) {
    console.error('DexScreener: No pairs found in search response.');
    return [];
  }

  const normalizedData: TokenData[] = [];
  for (const pair of data.pairs) {
    try {
      const normalizedToken = normalizeDexScreenerData(pair, solPriceUsd);
      if (normalizedToken) {
        normalizedData.push(normalizedToken);
      }
    } catch (error: any) {
      console.warn(`DexScreener: Failed to normalize pair ${pair.pairAddress}:`, error.message);
    }
  }
  console.log(`DexScreener: Fetched and normalized ${normalizedData.length} SOL-quoted pairs.`);
  return normalizedData;
}


export function normalizeGeckoTerminalData(pool: any, solPriceUsd: number, includedTokens: Map<string, any>): TokenData | null {
  const attributes = pool.attributes;
  const relationships = pool.relationships;

  const quoteTokenRef = relationships?.quote_token?.data;
  if (!quoteTokenRef) return null;
  const quoteToken = includedTokens.get(quoteTokenRef.id);
  if (!quoteToken || (quoteToken.attributes.symbol !== 'SOL' && quoteToken.attributes.symbol !== 'WSOL')) return null;

  const baseTokenRef = relationships?.base_token?.data;
  if (!baseTokenRef) return null;
  const baseToken = includedTokens.get(baseTokenRef.id);
  if (!baseToken || baseToken.attributes.address === SOL_ADDRESS) return null;
  
  const validSolPrice = solPriceUsd;
  const volumeUsd = parseFloat(attributes.volume_usd?.h24) || 0;
  const marketCapUsd = parseFloat(attributes.market_cap_usd) || 0;
  const txns = attributes.transactions?.h24;
  const buys = parseInt(txns?.buys) || 0;
  const sells = parseInt(txns?.sells) || 0;

  const token: TokenData = {
    tokenAddress: baseToken.attributes.address,
    tokenName: baseToken.attributes.name,
    tokenTicker: baseToken.attributes.symbol,
    priceSol: parseFloat(attributes.base_token_price_native) || 0,
    liquiditySol: parseFloat(attributes.reserve_in_quote_token) || 0,
    price1hrChange: parseFloat(attributes.price_change_percentage?.h1) || 0,
    volumeSol: (volumeUsd / validSolPrice),
    marketCapSol: (marketCapUsd / validSolPrice),
    transactionCount: buys + sells,
    protocol: relationships.dex.data.id || 'gecko',
    lastUpdated: Math.floor(Date.now() / 1000),
    source: 'geckoterminal',
  };
  return token;
}

export async function fetchFromGeckoTerminal(solPriceUsd: number): Promise<TokenData[]> {
  console.log('Fetching token list from GeckoTerminal...');
  const url = `${GECKOTERMINAL_API}/networks/${SOL_NETWORK}/pools?include=base_token,quote_token,dex&page=1`;
  let data;
  try {
    data = await fetchWithRetry(url); 
  } catch (error: any) {
    console.error('GeckoTerminal: Fetch top pools failed.', error.message);
    return [];
  }
  if (!data || !data.data || !data.included) {
    console.error('GeckoTerminal: No pools found in top pools response.');
    return [];
  }
  
  const pools = data.data;
  const includedMap = new Map<string, any>();
  for (const item of data.included) {
    includedMap.set(item.id, item);
  }

  const normalizedData: TokenData[] = [];
  for (const pool of pools) {
    try {
      const normalizedToken = normalizeGeckoTerminalData(pool, solPriceUsd, includedMap);
      if (normalizedToken) {
        normalizedData.push(normalizedToken);
      }
    } catch (error: any) {
      console.warn(`GeckoTerminal: Failed to normalize pool ${pool.id}:`, error.message);
    }
  }
  console.log(`GeckoTerminal: Fetched and normalized ${normalizedData.length} SOL-quoted pairs.`);
  return normalizedData;
}