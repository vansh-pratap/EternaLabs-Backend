import express, { Request, Response } from 'express';
    import { createServer } from 'http';
    import { Server } from 'socket.io';
    import { config } from './config/config';
    import { webSocketService } from './services/WebSocketService';
    import { startTokenRefresher } from './jobs/tokenRefresher';
    import { aggregationService } from './services/AggregationService';
    import tokenRoutes from './api/tokenRoutes';
    
    const app = express();
    const port = config.port;
    
    export const httpServer = createServer(app);
    export const io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
    });
    
    webSocketService.init(io);
    
    app.use(express.json());
    
    app.use('/api', tokenRoutes);
    
    app.get('/health', (req: Request, res: Response) => {
      res.status(200).json({ status: 'ok' });
    });
    
    export const startServer = async () => {
      httpServer.listen(port, () => {
        console.log(`Server with WebSockets running at http://localhost:${port}`);
      });
    
      try {
        console.log('Priming cache on server boot...');
        await aggregationService.refreshCache();
        console.log('Cache primed successfully.');
    
        startTokenRefresher();
        
      } catch (error) {
        console.error('Failed to prime cache or start cron job:', error);
      }
    };
    
    if (require.main === module) {
      startServer();
    }