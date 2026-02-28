-- Run these in the Supabase SQL Editor

-- 1. Create table for Chats
CREATE TABLE chats (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  customer_id UUID, -- For anonymous/logged in customers
  status TEXT DEFAULT 'open', -- 'open', 'resolved'
  handled_by TEXT DEFAULT 'ai', -- 'ai' or 'agent_id'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create table for Messages
CREATE TABLE messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
  sender_type TEXT, -- 'customer', 'agent', 'ai'
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Realtime for Agents to see new messages
-- Run this in SQL Editor:
-- ALTER PUBLICATION supabase_realtime ADD TABLE chats;
-- ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- Optional: Create table for offline Tickets
CREATE TABLE tickets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  customer_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
