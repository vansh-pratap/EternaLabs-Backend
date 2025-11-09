import { Socket } from 'socket.io-client';
import { connect as ClientSocket } from 'socket.io-client';
import { httpServer, io as serverIO } from '../../src/index';
import { webSocketService } from '../../src/services/WebSocketService';
import { TokenData } from '../../src/types/token';
import { AddressInfo } from 'net';

// Test 5
describe('Integration: WebSocket', () => {
  let clientSocket = Socket;

  beforeAll((done) => {
    httpServer.listen(() => {
      const port = (httpServer.address() as AddressInfo).port;
      clientSocket = ClientSocket(`http://localhost:${port}`);
      clientSocket.on('connect', done);
    });
  });

  afterAll(() => {
    serverIO.close();
    httpServer.close();
    clientSocket.close();
  });

  it('should receive a "data_update" event from the server', (done) => {
    const mockUpdate: Partial<TokenData> = {
      tokenAddress: 'TOKEN_A',
      priceSol: 99.9,
    };

    clientSocket.on('data_update', (payload: any) => {
      try {
        expect(payload).toEqual([mockUpdate]);
        done(); 
      } catch (error) {
        done(error);
      }
    });

    webSocketService.getIO().emit('data_update', [mockUpdate]);
  });
});