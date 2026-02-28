import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:3000'; // Web Dashboard runs on same PC typically

export const socket = io(SOCKET_URL, {
    transports: ['websocket'],
    autoConnect: true,
});
