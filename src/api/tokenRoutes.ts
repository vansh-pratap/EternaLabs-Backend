import { Router, Request, Response } from 'express';
import { aggregationService } from '../services/AggregationService';
import { TokenData } from '../types/token';

const router = Router();

type SortBy = 'volumeSol' | 'marketCapSol' | 'price1hrChange' | 'transactionCount';

export function sortTokens(tokens: TokenData[], sortBy: SortBy): TokenData[] {
  return tokens.slice().sort((a, b) => {
    switch (sortBy) {
      case 'volumeSol':
        return b.volumeSol - a.volumeSol;
      case 'marketCapSol':
        return b.marketCapSol - a.marketCapSol;
      case 'price1hrChange':
        return b.price1hrChange - a.price1hrChange;
      case 'transactionCount':
        return b.transactionCount - a.transactionCount;
      default:
        return b.volumeSol - a.volumeSol;
    }
  });
}

export function applyPagination(tokens: TokenData[], limit: number, cursor?: string) {
  let startIndex = 0;

  if (cursor) {
    const cursorIndex = tokens.findIndex(t => t.tokenAddress === cursor);
    if (cursorIndex > -1) {
      startIndex = cursorIndex + 1;
    }
  }

  const data = tokens.slice(startIndex, startIndex + limit);
  
  const nextCursor = data.length === limit ? data[data.length - 1].tokenAddress : null;

  return { data, nextCursor };
}

router.get('/tokens', async (req: Request, res: Response) => {
  try {
    const { 
      sortBy = 'volumeSol', 
      limit = '20', 
      cursor 
    } = req.query;

    const numLimit = Math.min(parseInt(limit as string, 10), 100);
    const allTokens = await aggregationService.getAggregatedTokens();
    const filteredTokens = allTokens; 
    const sortedTokens = sortTokens(filteredTokens, sortBy as SortBy);
    const { data, nextCursor } = applyPagination(sortedTokens, numLimit, cursor as string);
    res.status(200).json({ data, nextCursor });

  } catch (error) {
    console.error('Error in /api/tokens:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;