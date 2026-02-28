require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Setup Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// In-Memory Database
const chats = []; // { id, status: 'open'|'resolved', handled_by: 'ai'|'agent', created_at }
const messages = []; // { id, chat_id, sender_type: 'customer'|'agent'|'ai', content, created_at }

const generateId = () => Math.random().toString(36).substring(2, 11);

// REST Endpoints to mimic Supabase for easy data fetching
app.get('/chats', (req, res) => {
    res.json(chats);
});

app.get('/messages', (req, res) => {
    const { chat_id } = req.query;
    const chatMessages = messages.filter(m => m.chat_id === chat_id);
    res.json(chatMessages);
});

// Real-time Chat Logic
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Agent dashboard joins the standard "agents" room to get broadcasted updates
    socket.on('join_agents_room', () => {
        socket.join('agents');
    });

    // Client creates a new chat
    socket.on('start_chat', async (callback) => {
        const newChat = {
            id: generateId(),
            status: 'open',
            handled_by: 'ai',
            created_at: new Date().toISOString()
        };
        chats.push(newChat);

        socket.join(`chat_${newChat.id}`);

        const welcomeMsg = {
            id: generateId(),
            chat_id: newChat.id,
            sender_type: 'ai',
            content: "Hi there! I'm your AI assistant. How can I help you today? Type 'human' at any time to speak to an agent.",
            created_at: new Date().toISOString()
        };
        messages.push(welcomeMsg);

        io.to(`chat_${newChat.id}`).emit('new_message', welcomeMsg);
        io.to('agents').emit('chats_updated', chats); // Tell dashboard a new chat exists

        if (callback) callback({ chat: newChat, messages: [welcomeMsg] });
    });

    // Client or Agent joins a specific chat room
    socket.on('join_chat', (chatId) => {
        socket.join(`chat_${chatId}`);
    });

    // Handle incoming messages
    socket.on('send_message', async (data, callback) => {
        const { chat_id, sender_type, content } = data;

        const newMsg = {
            id: generateId(),
            chat_id,
            sender_type,
            content,
            created_at: new Date().toISOString()
        };
        messages.push(newMsg);

        // Broadcast message to everyone in the chat room
        io.to(`chat_${chat_id}`).emit('new_message', newMsg);

        if (callback) callback({ success: true, message: newMsg });

        // AI Logic if message is from customer and chat is handled by AI
        const chat = chats.find(c => c.id === chat_id);
        if (sender_type === 'customer' && chat && chat.handled_by === 'ai') {
            if (content.toLowerCase().includes('human')) {
                chat.handled_by = 'agent';
                io.to('agents').emit('chats_updated', chats); // notify agents that someone needs help

                const handoffMsg = {
                    id: generateId(),
                    chat_id,
                    sender_type: 'ai',
                    content: "I am transferring you to a human agent. Please hold on.",
                    created_at: new Date().toISOString()
                };
                messages.push(handoffMsg);
                io.to(`chat_${chat_id}`).emit('new_message', handoffMsg);
            } else {
                // Generate AI reply
                try {
                    const chatHistory = messages
                        .filter(m => m.chat_id === chat_id)
                        .map(m => `${m.sender_type}: ${m.content}`)
                        .join('\n');

                    const prompt = `You are a helpful customer support AI. Keep responses brief. If you don't know something, tell them they can type 'human' to speak to an agent.\n\nChat history:\n${chatHistory}\n\nAI:`;

                    let aiResponseText = "Sorry, I am having trouble connecting to my brain right now.";
                    if (process.env.GEMINI_API_KEY) {
                        const response = await ai.models.generateContent({
                            model: 'gemini-2.5-flash',
                            contents: prompt,
                        });
                        aiResponseText = response.text;
                    }

                    const aiMsg = {
                        id: generateId(),
                        chat_id,
                        sender_type: 'ai',
                        content: aiResponseText,
                        created_at: new Date().toISOString()
                    };
                    messages.push(aiMsg);
                    io.to(`chat_${chat_id}`).emit('new_message', aiMsg);
                } catch (err) {
                    console.error("AI Generation Error", err);
                }
            }
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Support Server running on http://localhost:${PORT}`);
});
