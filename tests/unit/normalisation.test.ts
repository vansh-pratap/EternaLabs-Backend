import { TokenData } from '../../src/types/token';
import { normalizeDexScreenerData, normalizeGeckoTerminalData } from '../../src/services/apiClient';

// Test 1
describe('Unit: normalizeDexScreenerData', () => {
  const mockPair = {
    pairAddress: 'HgyP7jJ1kPDBP1wBQDJmS13uQyX1Aot11HiM2CRaB5yD',
    dexId: 'raydium',
    baseToken: { address: 'PIPE111', name: 'PIPE', symbol: 'PIPE' },
    quoteToken: { symbol: 'SOL' },
    priceNative: '0.000004414',
    priceChange: { h1: '120.61' },
    volume: { h24: '1322.43' },
    liquidity: { quote: '149.35' },
    marketCap: '441.41',
    txns: { h24: { buys: 1100, sells: 1105 } },
  };
  const solPriceUsd = 150.00;

  it('should correctly normalize valid DexScreener data', () => {
    const normalized = normalizeDexScreenerData(mockPair, solPriceUsd);
    expect(normalized).not.toBeNull();
    expect(normalized?.tokenAddress).toBe('PIPE111');
    expect(normalized?.price1hrChange).toBe(120.61);
    expect(normalized?.transactionCount).toBe(2205);
    expect(normalized?.volumeSol).toBeCloseTo(1322.43 / solPriceUsd);
  });

  it('should return null if quote token is not SOL', () => {
    const nonSolPair = { ...mockPair, quoteToken: { symbol: 'USDC' } };
    const normalized = normalizeDexScreenerData(nonSolPair, solPriceUsd);
    expect(normalized).toBeNull();
  });
});

// Test 2
describe('Unit: normalizeGeckoTerminalData', () => {
  const mockPool = {
    attributes: {
      name: 'WIF/SOL',
      base_token_price_native: '0.018',
      price_change_percentage: { h1: '-5.2' },
      volume_usd: { h24: '1000000' },
      market_cap_usd: '2000000000',
      reserve_in_quote_token: '50000',
      transactions: { h24: { buys: 500, sells: 400 } }
    },
    relationships: {
      quote_token: { data: { id: 'sol-token' } },
      base_token: { data: { id: 'wif-token' } },
      dex: { data: { id: 'raydium' } }
    }
  };
  const solPriceUsd = 150.00;
  const includedMap = new Map<string, any>([
    ['sol-token', { attributes: { symbol: 'SOL' } }],
    ['wif-token', { attributes: { address: 'WIF111', name: 'dogwifhat', symbol: 'WIF' } }]
  ]);

  it('should correctly normalize valid GeckoTerminal data', () => {
    const normalized = normalizeGeckoTerminalData(mockPool, solPriceUsd, includedMap);
    expect(normalized).not.toBeNull();
    expect(normalized?.tokenAddress).toBe('WIF111');
    expect(normalized?.price1hrChange).toBe(-5.2);
    expect(normalized?.transactionCount).toBe(900);
    expect(normalized?.volumeSol).toBeCloseTo(1000000 / solPriceUsd);
  });
});