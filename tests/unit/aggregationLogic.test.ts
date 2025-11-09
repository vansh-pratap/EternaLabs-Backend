import { TokenData } from '../../src/types/token';
import { generateDiff } from '../../src/services/AggregationService';

const mockToken = (addr: string, price: number, volume: number): TokenData => ({
  tokenAddress: addr, priceSol: price, volumeSol: volume,
  tokenName: 'Mock', tokenTicker: 'MOCK', marketCapSol: 1000,
  liquiditySol: 50, transactionCount: 10, price1hrChange: 1,
  protocol: 'test', lastUpdated: 123, source: 'dexscreener'
});

// Test 3
describe('Unit: generateDiff', () => {
  it('should generate a diff when price changes', () => {
    const oldToken = mockToken('TOKEN_A', 1.0, 100);
    const newToken = mockToken('TOKEN_A', 1.5, 100); 
    const oldMap = new Map<string, TokenData>([['TOKEN_A', oldToken]]);
    const diff = generateDiff(oldMap, [newToken]);
    expect(diff).toHaveLength(1);
    expect(diff[0].priceSol).toBe(1.5);
  });

  it('should not generate a diff if nothing changes', () => {
    const oldToken = mockToken('TOKEN_A', 1.0, 100);
    const newToken = mockToken('TOKEN_A', 1.0, 100); 
    const oldMap = new Map<string, TokenData>([['TOKEN_A', oldToken]]);
    const diff = generateDiff(oldMap, [newToken]);
    expect(diff).toHaveLength(0);
  });

  it('should not include new tokens in the diff', () => {
    const oldMap = new Map<string, TokenData>(); 
    const newToken = mockToken('TOKEN_A', 1.0, 100); 
    const diff = generateDiff(oldMap, [newToken]);
    expect(diff).toHaveLength(0);
  });
});