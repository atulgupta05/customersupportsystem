// @ts-nocheck
import './global.css';
import React, { useState, useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Text, View, TouchableOpacity, TextInput, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import { socket } from './src/socketClient';

export default function App() {
  const [chatStarted, setChatStarted] = useState(false);
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const scrollViewRef = useRef();

  // Create or load chat
  const startChat = async () => {
    console.log("Attempting to start chat...");
    setLoading(true);
    socket.emit('start_chat', (response) => {
      console.log("Socket response", response);
      if (response && response.chat) {
        setChatId(response.chat.id);
        if (response.messages) {
          setMessages(response.messages);
        }
        setChatStarted(true);
      } else {
        Alert.alert("Connection Error", "Failed to connect to Support Server.");
      }
      setLoading(false);
    });
  };

  useEffect(() => {
    if (!chatId) return;

    socket.emit('join_chat', chatId);

    const handleNewMessage = (newMsg) => {
      setMessages(prev => {
        if (prev.find(m => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      if (newMsg.sender_type !== 'customer') {
        setIsAiTyping(false);
      }
    };

    socket.on('new_message', handleNewMessage);

    return () => Object.keys(socket._callbacks || {}).forEach(() => socket.off('new_message', handleNewMessage));
  }, [chatId]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !chatId) return;

    setIsAiTyping(true);
    const msg = newMessage;
    setNewMessage(''); // optimistic clear

    socket.emit('send_message', { chat_id: chatId, sender_type: 'customer', content: msg }, (response) => {
      if (!response || !response.success) {
        console.error("Failed to send");
        setIsAiTyping(false);
      }
    });
  };

  if (!chatStarted) {
    return (
      <View className="flex-1 bg-neutral-900 items-center justify-center p-6">
        <View className="bg-neutral-800 p-8 rounded-3xl w-full max-w-sm shadow-xl items-center border border-neutral-700">
          <View className="h-16 w-16 bg-blue-500 rounded-full items-center justify-center mb-6 shadow-lg shadow-blue-500/30">
            <Text className="text-white text-2xl font-bold">💬</Text>
          </View>
          <Text className="text-2xl font-bold text-white mb-2 text-center">
            Support Center
          </Text>
          <Text className="text-neutral-400 text-center mb-8">
            We're here to help you. Start a conversation with our AI or a human agent instantly.
          </Text>

          <TouchableOpacity
            onPress={startChat}
            disabled={loading}
            className={`w-full py-4 rounded-xl items-center flex-row justify-center ${loading ? 'bg-blue-800' : 'bg-blue-600 active:bg-blue-700'}`}
          >
            {loading ? <ActivityIndicator color="white" className="mr-2" /> : null}
            <Text className="text-white font-semibold text-lg">{loading ? 'Connecting...' : 'Start Chat'}</Text>
          </TouchableOpacity>
        </View>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
      className="flex-1 bg-neutral-900"
    >
      <View className="pt-14 pb-4 px-4 bg-neutral-800 border-b border-neutral-700 flex-row items-center justify-between shadow-sm z-10">
        <View className="flex-row items-center">
          <TouchableOpacity onPress={() => setChatStarted(false)} className="mr-3">
            <Text className="text-blue-400 font-medium">← Back</Text>
          </TouchableOpacity>
          <View className="w-2 h-2 rounded-full bg-emerald-500 mr-2" />
          <Text className="text-white font-bold text-lg">Support Agent</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        className="flex-1 p-4"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
      >
        <Text className="text-center text-xs text-neutral-500 mb-6 mt-2">Chat Started • {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>

        {messages.map((msg, index) => {
          const isMe = msg.sender_type === 'customer';
          return (
            <View key={msg.id || index} className={`mb-4 max-w-[85%] ${isMe ? 'self-end' : 'self-start'}`}>
              {!isMe && <Text className="text-[10px] text-neutral-400 mb-1 ml-1">{msg.sender_type === 'ai' ? '🤖 AI Assistant' : '🙎‍♂️ Human Agent'}</Text>}
              <View className={`p-4 rounded-2xl ${isMe
                ? 'bg-blue-600 rounded-tr-sm'
                : msg.sender_type === 'ai'
                  ? 'bg-purple-600/30 border border-purple-500/30 rounded-tl-sm'
                  : 'bg-neutral-800 border border-neutral-700 rounded-tl-sm'
                }`}>
                <Text className={`text-[15px] ${isMe ? 'text-white' : msg.sender_type === 'ai' ? 'text-purple-100' : 'text-neutral-200'}`}>
                  {msg.content}
                </Text>
              </View>
            </View>
          )
        })}
        {isAiTyping && (
          <View className="self-start mb-4 max-w-[85%]">
            <Text className="text-[10px] text-neutral-400 mb-1 ml-1">Typing...</Text>
            <View className="p-3 bg-neutral-800 border border-neutral-700 rounded-2xl rounded-tl-sm flex-row gap-1">
              <View className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce" />
              <View className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce delay-100" />
              <View className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce delay-200" />
            </View>
          </View>
        )}
      </ScrollView>

      <View className="p-3 pb-8 bg-neutral-800 border-t border-neutral-700 flex-row items-center">
        <TextInput
          value={newMessage}
          onChangeText={setNewMessage}
          placeholder="Type your message..."
          placeholderTextColor="#6b7280"
          className="flex-1 bg-neutral-900 border border-neutral-700 text-white px-4 py-3 rounded-full mr-2"
          onSubmitEditing={sendMessage}
        />
        <TouchableOpacity
          onPress={sendMessage}
          disabled={!newMessage.trim()}
          className={`h-12 w-12 rounded-full items-center justify-center ${!newMessage.trim() ? 'bg-blue-600/50' : 'bg-blue-600 active:bg-blue-700'}`}
        >
          <Text className="text-white">↑</Text>
        </TouchableOpacity>
      </View>
      <StatusBar style="light" />
    </KeyboardAvoidingView>
  );
}
