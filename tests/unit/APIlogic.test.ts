import { TokenData } from '../../src/types/token';
import { sortTokens, applyPagination } from '../../src/api/tokenRoutes';

const partialMock = (addr: string, vol: number, cap: number): TokenData => ({
  tokenAddress: addr, volumeSol: vol, marketCapSol: cap,
} as TokenData);

const tokens: TokenData[] = [
  partialMock('A', 100, 1000),
  partialMock('B', 300, 500),
  partialMock('C', 200, 2000),
];

// Test 4
describe('Unit: sortTokens', () => {
  it('should sort tokens by volumeSol correctly', () => {
    const sorted = sortTokens(tokens, 'volumeSol');
    const addresses = sorted.map(t => t.tokenAddress);
    expect(addresses).toEqual(['B', 'C', 'A']); 
  });

  it('should sort tokens by marketCapSol correctly', () => {
    const sorted = sortTokens(tokens, 'marketCapSol');
    const addresses = sorted.map(t => t.tokenAddress);
    expect(addresses).toEqual(['C', 'A', 'B']); 
  });
});

// Test 5
describe('Unit: applyPagination', () => {
  it('should apply pagination with no cursor (first page)', () => {
    const { data, nextCursor } = applyPagination(tokens, 2);
    expect(data).toHaveLength(2);
    expect(data[0].tokenAddress).toBe('A');
    expect(nextCursor).toBe('B');
  });

  it('should apply pagination with a cursor (second page)', () => {
    const { data, nextCursor } = applyPagination(tokens, 2, 'B'); 
    expect(data).toHaveLength(1);
    expect(data[0].tokenAddress).toBe('C');
    expect(nextCursor).toBeNull(); 
  });
});