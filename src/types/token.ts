export interface TokenData {
  tokenAddress: string;     
  tokenName: string;        
  tokenTicker: string;      

  priceSol: number;         
  marketCapSol: number;     
  volumeSol: number;        
  liquiditySol: number;     

  transactionCount: number; 
  price1hrChange: number;   
  protocol: string;         


  lastUpdated: number;
  source: 'dexscreener' | 'geckoterminal';
}