import supertest from 'supertest';
import { httpServer, io as serverIO } from '../../src/index'; 
import { cacheService } from '../../src/services/cacheServices';
import { TokenData } from '../../src/types/token';
import { AddressInfo } from 'net';

const request = supertest(httpServer);

jest.mock('../../src/services/cacheServices', () => ({
  cacheService: {
    get: jest.fn(),
    set: jest.fn(),
  },
}));

const mockCachedData: TokenData[] = [
  { tokenAddress: 'A', volumeSol: 100, price1hrChange: 10 } as TokenData,
  { tokenAddress: 'B', volumeSol: 300, price1hrChange: 5 } as TokenData,
  { tokenAddress: 'C', volumeSol: 200, price1hrChange: 20 } as TokenData,
  { tokenAddress: 'D', volumeSol: 50, price1hrChange: 50 } as TokenData,
];

describe('Integration: API Endpoints', () => {
  
  beforeAll((done) => {
    httpServer.listen(done);
  });

  afterAll((done) => {
    serverIO.close();
    httpServer.close(done); 
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (cacheService.get as jest.Mock).mockResolvedValue(JSON.stringify(mockCachedData));
  });

  // Test 1
  it('GET /health :: should return 200 OK', async () => {
    const res = await request.get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  // Test 2
  it('GET /api/tokens :: should return 200 and data from cache', async () => {
    const res = await request.get('/api/tokens');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4);
    expect(cacheService.get).toHaveBeenCalledWith('tokens:all');
  });

  // Test 3
  it('GET /api/tokens?sortBy=volumeSol :: should return sorted data', async () => {
    const res = await request.get('/api/tokens?sortBy=volumeSol');
    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data[0].tokenAddress).toBe('B'); 
    expect(data[1].tokenAddress).toBe('C'); 
  });

  // Test 4
  it('GET /api/tokens :: should handle pagination flow', async () => {
    const res1 = await request.get('/api/tokens?limit=2&sortBy=volumeSol');
    expect(res1.body.data).toHaveLength(2);
    expect(res1.body.data[0].tokenAddress).toBe('B');
    const nextCursor = res1.body.nextCursor;
    expect(nextCursor).toBe('C');

    const res2 = await request.get(`/api/tokens?limit=2&sortBy=volumeSol&cursor=${nextCursor}`);
    expect(res2.body.data).toHaveLength(2);
    expect(res2.body.data[0].tokenAddress).toBe('A');
  });
});