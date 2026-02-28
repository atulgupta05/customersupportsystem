import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline, TextField, Button } from '@mui/material';
import {
  AppBar,
  Toolbar,
  Typography,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ChatIcon from '@mui/icons-material/Chat';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import { socket } from './socketClient';

interface Chat {
  id: string;
  status: 'open' | 'resolved';
  handled_by: 'ai' | 'agent';
  created_at: string;
}

interface Message {
  id: string;
  chat_id: string;
  sender_type: 'customer' | 'agent' | 'ai';
  content: string;
  created_at: string;
}

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#3b82f6', // blue-500
    },
    background: {
      default: '#0f172a', // slate-900
      paper: '#1e293b', // slate-800
    }
  },
});

const drawerWidth = 240;

function DashboardOverview() {
  const [stats, setStats] = useState({ active: 0, pending: 0, aiHandled: 0 });

  useEffect(() => {
    // Fetch stats
    const fetchStats = async () => {
      try {
        const res = await fetch('http://localhost:3000/chats');
        const data = await res.json();
        const activeCount = data.filter((c: Chat) => c.status === 'open').length;
        const aiCount = data.filter((c: Chat) => c.handled_by === 'ai').length;
        setStats({ active: activeCount || 0, pending: 0, aiHandled: aiCount || 0 });
      } catch (e) {
        console.error(e);
      }
    };
    fetchStats();

    // Subscribe to real-time chat updates
    const handleChatsUpdated = (allChats: Chat[]) => {
      const activeCount = allChats.filter(c => c.status === 'open').length;
      const aiCount = allChats.filter(c => c.handled_by === 'ai').length;
      setStats({ active: activeCount || 0, pending: 0, aiHandled: aiCount || 0 });

      // Check if a chat just transferred to agent and play beep
      const pendingHumanCount = allChats.filter(c => c.status === 'open' && c.handled_by === 'agent').length;
      if (pendingHumanCount > 0) {
        try {
          const audio = new Audio('https://www.soundjay.com/buttons/beep-01a.mp3');
          audio.play().catch(err => console.log('Audio play prevented by browser:', err));
        } catch (err) {
          console.error('Audio object error:', err);
        }
      }
    };

    socket.on('chats_updated', handleChatsUpdated);
    return () => {
      socket.off('chats_updated', handleChatsUpdated);
    };
  }, []);

  return (
    <div className="p-4">
      <Typography variant="h4" className="mb-6 font-bold text-white">Dashboard Overview</Typography>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-slate-400 font-medium mb-2">Active Chats (Total open)</h3>
          <p className="text-4xl font-bold text-blue-500">{stats.active}</p>
        </div>
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-slate-400 font-medium mb-2">Pending Tickets</h3>
          <p className="text-4xl font-bold text-amber-500">{stats.pending}</p>
        </div>
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg">
          <h3 className="text-slate-400 font-medium mb-2">Handled by AI</h3>
          <p className="text-4xl font-bold text-emerald-500">{stats.aiHandled}</p>
        </div>
      </div>
    </div>
  );
}

function LiveChats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    socket.emit('join_agents_room');

    async function fetchChats() {
      try {
        const res = await fetch('http://localhost:3000/chats');
        const data = await res.json();
        setChats(data.sort((a: Chat, b: Chat) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } catch (err) {
        console.error('Failed to fetch chats:', err);
      }
    }
    fetchChats();

    // Subscribe to new chats
    const handleChatsUpdated = (allChats: Chat[]) => {
      setChats(allChats.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    };

    socket.on('chats_updated', handleChatsUpdated);
    return () => {
      socket.off('chats_updated', handleChatsUpdated);
    };
  }, []);

  useEffect(() => {
    if (activeChat) {
      socket.emit('join_chat', activeChat.id);

      async function fetchMessages(chatId: string) {
        try {
          const res = await fetch(`http://localhost:3000/messages?chat_id=${chatId}`);
          const data = await res.json();
          setMessages(data);
        } catch (err) {
          console.error('Failed to fetch messages:', err);
        }
      }
      fetchMessages(activeChat.id);

      const handleNewMsg = (payload: Message) => {
        if (payload.chat_id === activeChat.id) {
          setMessages(prev => {
            if (prev.find(m => m.id === payload.id)) return prev;
            return [...prev, payload];
          });
        }
      };

      socket.on('new_message', handleNewMsg);
      return () => {
        socket.off('new_message', handleNewMsg);
      };
    }
  }, [activeChat]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat) return;

    // Take over chat from AI if agent replies
    if (activeChat.handled_by === 'ai') {
      setActiveChat((prev: Chat | null) => prev ? ({ ...prev, handled_by: 'agent' }) : null);
    }

    const msg = newMessage;
    setNewMessage('');

    socket.emit('send_message', { chat_id: activeChat.id, sender_type: 'agent', content: msg });
  };

  return (
    <div className="h-[calc(100vh-100px)] flex border border-slate-700 rounded-xl overflow-hidden bg-slate-800">
      {/* Sidebar - Chat List */}
      <div className="w-1/3 border-r border-slate-700 bg-slate-900/50 flex flex-col">
        <Typography variant="h6" className="p-4 border-b border-slate-700">Chats</Typography>
        <div className="flex-1 overflow-y-auto">
          {chats.map((chat: Chat) => (
            <div
              key={chat.id}
              onClick={() => setActiveChat(chat)}
              className={`p-4 border-b border-slate-700/50 cursor-pointer hover:bg-slate-700/50 transition-colors ${activeChat?.id === chat.id ? 'bg-slate-700' : ''}`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-semibold text-white">Chat {chat.id.substring(0, 6)}</span>
                <span className={`text-xs px-2 py-1 rounded-full ${chat.handled_by === 'ai' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
                  {chat.handled_by === 'ai' ? '🤖 AI' : '🙎‍♂️ Human'}
                </span>
              </div>
              <span className="text-xs text-slate-400">{new Date(chat.created_at).toLocaleTimeString()}</span>
            </div>
          ))}
          {chats.length === 0 && <p className="p-4 text-slate-500 text-center">No chats yet.</p>}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-slate-800">
        {activeChat ? (
          <>
            <div className="p-4 border-b border-slate-700 bg-slate-900/30 flex justify-between items-center">
              <Typography variant="h6">Chat Conversation</Typography>
              {activeChat.handled_by === 'ai' && (
                <Button variant="outlined" size="small" onClick={() => setActiveChat({ ...activeChat, handled_by: 'agent' })}>
                  Take Over (Human)
                </Button>
              )}
            </div>

            <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3">
              {messages.map((msg: Message) => (
                <div key={msg.id} className={`max-w-[80%] p-3 rounded-2xl ${msg.sender_type === 'customer'
                  ? 'bg-slate-700 self-start rounded-tl-sm'
                  : msg.sender_type === 'ai'
                    ? 'bg-purple-600/30 border border-purple-500/30 self-end rounded-tr-sm text-purple-100'
                    : 'bg-blue-600 self-end rounded-tr-sm'
                  }`}>
                  <p className="text-sm">{msg.content}</p>
                  <p className="text-[10px] text-white/50 mt-1 text-right">
                    {msg.sender_type.toUpperCase()} • {new Date(msg.created_at).toLocaleTimeString()}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={sendMessage} className="p-4 border-t border-slate-700 bg-slate-900/50 flex gap-2">
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="Type a message to the customer..."
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: '#475569' } } }}
              />
              <Button type="submit" variant="contained" color="primary" disabled={!newMessage.trim()}>Send</Button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500 italic">
            Select a chat from the sidebar to start messaging.
          </div>
        )}
      </div>
    </div>
  );
}

function DashboardLayout() {
  return (
    <Box sx={{ display: 'flex' }} className="min-h-screen">
      <CssBaseline />
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar className="bg-slate-900">
          <SupportAgentIcon sx={{ mr: 2, color: '#3b82f6' }} />
          <Typography variant="h6" noWrap component="div" className="font-bold">
            Support Agent <span className="text-blue-500">Workspace</span>
          </Typography>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box', borderRight: '1px solid #334155' },
        }}
      >
        <Toolbar />
        <Box sx={{ overflow: 'auto' }}>
          <List>
            <ListItem disablePadding>
              <ListItemButton component={Link} to="/">
                <ListItemIcon>
                  <DashboardIcon sx={{ color: '#94a3b8' }} />
                </ListItemIcon>
                <ListItemText primary="Overview" />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton component={Link} to="/chats">
                <ListItemIcon>
                  <ChatIcon sx={{ color: '#94a3b8' }} />
                </ListItemIcon>
                <ListItemText primary="Live Chats (Beta)" />
              </ListItemButton>
            </ListItem>
          </List>
        </Box>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 3, pt: 10 }}>
        <Routes>
          <Route path="/" element={<DashboardOverview />} />
          <Route path="/chats" element={<LiveChats />} />
        </Routes>
      </Box>
    </Box>
  );
}

function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <BrowserRouter>
        <DashboardLayout />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
