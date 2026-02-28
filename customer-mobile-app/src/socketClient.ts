import { io } from 'socket.io-client';

// Use the local Wi-Fi IP so physical Android/iOS devices can reach your PC's localhost!
const SOCKET_URL = 'http://10.102.163.26:3000';

export const socket = io(SOCKET_URL, {
    transports: ['websocket'],
    autoConnect: true,
});
