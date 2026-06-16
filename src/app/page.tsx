"use client";

import React, { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import ChatArea from '@/components/ChatArea';
import UploadModal from '@/components/UploadModal';
import AdminSettingsModal from '@/components/AdminSettingsModal';
import AuthModal from '@/components/AuthModal';
import { ChatSession, Message } from '@/types/chat';
import { User } from '@/types/auth';

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAdminSettingsOpen, setIsAdminSettingsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [typingMode, setTypingMode] = useState<'lyrics' | 'lottery' | 'general'>('general');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Load from local storage — only runs on client after mount
  useEffect(() => {
    setMounted(true);
    try {
      const savedChats = localStorage.getItem('ai_chat_sessions');
      if (savedChats) {
        const parsed: ChatSession[] = JSON.parse(savedChats);
        // Đảm bảo mỗi message có ID duy nhất
        const sanitized = parsed.map(chat => ({
          ...chat,
          messages: chat.messages.map((msg, i) => ({
            ...msg,
            // Nếu ID bị trùng (cũ), tạo ID mới an toàn
            id: msg.id && msg.id.includes('-') ? msg.id : `${chat.id}_msg_${i}`
          }))
        }));
        // Xóa duplicate IDs nếu còn sót
        const finalChats = sanitized.map(chat => ({
          ...chat,
          messages: chat.messages.filter(
            (msg, i, arr) => arr.findIndex(m => m.id === msg.id) === i
          )
        }));
        setChats(finalChats);
        if (finalChats.length > 0) {
          setActiveChatId(finalChats[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to parse chats, clearing storage", e);
      localStorage.removeItem('ai_chat_sessions');
    }
    try {
      const savedUser = localStorage.getItem('ai_chat_user');
      if (savedUser) setCurrentUser(JSON.parse(savedUser));
    } catch (e) {
      console.error("Failed to parse user", e);
      localStorage.removeItem('ai_chat_user');
    }
  }, []);

  // Save to local storage
  useEffect(() => {
    if (!mounted) return;
    if (chats.length > 0) {
      localStorage.setItem('ai_chat_sessions', JSON.stringify(chats));
    }
  }, [chats, mounted]);

  useEffect(() => {
    if (!mounted) return;
    if (currentUser) {
      localStorage.setItem('ai_chat_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('ai_chat_user');
    }
  }, [currentUser, mounted]);

  // Prevent SSR/hydration mismatch — show loading screen until client is ready
  if (!mounted) {
    return (
      <div style={{
        width: '100vw',
        height: '100vh',
        background: '#1A1A22',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#6366F1',
        fontSize: '1.2rem',
        fontFamily: 'sans-serif',
        gap: '0.75rem'
      }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>
        Đang khởi động AI Predictor...
      </div>
    );
  }

  const activeSession = chats.find(c => c.id === activeChatId) || null;

  const handleDeleteChat = (id: string) => {
    setChats(prev => prev.filter(c => c.id !== id));
    if (activeChatId === id) {
      const remaining = chats.filter(c => c.id !== id);
      setActiveChatId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  const handleNewChat = () => {
    const newChat: ChatSession = {
      id: crypto.randomUUID(),
      title: 'Đoạn chat mới',
      messages: [],
      createdAt: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
  };

  const handleSendMessage = async (content: string) => {
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now()
    };

    // Xác định chatId hiện tại (hoặc tạo mới nếu chưa có)
    let targetChatId = activeChatId;

    if (!targetChatId) {
      // Tạo chat mới — immutable
      const newChatId = crypto.randomUUID();
      const newChat: ChatSession = {
        id: newChatId,
        title: content.slice(0, 35),
        messages: [userMessage],
        createdAt: Date.now()
      };
      setActiveChatId(newChatId);
      setChats(prev => [newChat, ...prev]);
      targetChatId = newChatId;
    } else {
      // Thêm message vào chat hiện tại — immutable với .map()
      setChats(prev => prev.map(chat => {
        if (chat.id !== targetChatId) return chat;
        return {
          ...chat,
          // Cập nhật title từ tin nhắn đầu tiên
          title: chat.messages.length === 0 ? content.slice(0, 35) : chat.title,
          // Immutable append — KHÔNG dùng push()
          messages: [...chat.messages, userMessage]
        };
      }));
    }

    setIsTyping(true);

    const activeChat = chats.find(chat => chat.id === targetChatId);
    const allMessagesText = [
      ...(activeChat?.messages ?? []).map(m => m.content),
      content
    ].join(' ').toLowerCase();

    const LYRICS_KEYWORDS = ['viết bài hát','sáng tác','lyrics','lời bài hát','viết lời','tạo bài hát','bài nhạc','viết nhạc','ballad','folk-pop','vinahouse','bolero','verse','chorus','bridge','ca từ','lời nhạc','r&b','rnb','rap','hip hop','jazz','blues','rock','trịnh','acoustic','dân ca','edm','cổ trang','cách mạng','cổ phong','tình yêu','tình đơn phương','chia tay','tan vỡ','đơn phương','hạnh phúc','mãnh liệt','tự sự','ẩn dụ','hy vọng','nhớ nhung','kỷ niệm','yêu nhau','ngọt ngào','romantic','love','nhạc trẻ','gen z','genz','thanh xuân','tuổi trẻ','trẻ trung','v-pop','vpop','pop việt','nhí nhảnh','tinh nghịch','dễ thương','vui tươi','đời thường','bạn bè','tình bạn','ước mơ','freedom','youth','teen'];
    const isLyricsQuery = LYRICS_KEYWORDS.some(kw => allMessagesText.includes(kw));
    const isPredictionQuery = /dự đoán|predict|số nào|kỳ tới|kỳ sau|kỷ tới|kỷ sau|tiếp theo|xổ số|may mắn|max 3d|max3d|lotto|mega|keno|5\/35|6\/45|6\/55|power|655|645|bingo|thống kê|số lạnh|số nóng|kết quả|giải đặc biệt|kỳ quay|kỷ quay|hom nay|hôm nay|so xo|tư vấn|trúng số|dự đoán số|quay số|phân tích|soi cầu|soi cau|so cầu|bắt số|số đẹp|số may mắn|kqxsmb|kqxs|minh ngọc|vietlott|xổ số kiến thiết|tường thuật|kết quả xổ số|chốt số|số hôm nay/i.test(allMessagesText);
    setTypingMode(isLyricsQuery ? 'lyrics' : isPredictionQuery ? 'lottery' : 'general');

    // Lấy lịch sử hiện tại để gửi context (dùng chats snapshot trước khi re-render)
    const currentMessages = [
      ...(chats.find(c => c.id === targetChatId)?.messages ?? []),
      userMessage
    ].map(m => ({ role: m.role, content: m.content }));

    // Gọi AI API (hỗ trợ Streaming)
    try {
    // Lấy URL backend từ localStorage (nếu admin đã cấu hình) hoặc từ env var
    // NEXT_PUBLIC_PYTHON_BACKEND_URL được set trong .env.local (local dev)
    // và trong Dockerfile ENV (HF Space container = http://127.0.0.1:8098)
    const DEFAULT_BACKEND = process.env.NEXT_PUBLIC_PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';
    const savedUrl = typeof window !== 'undefined' ? localStorage.getItem('lottery_backend_url') || DEFAULT_BACKEND : DEFAULT_BACKEND;
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'X-Backend-Url': savedUrl
      },
      body: JSON.stringify({ messages: currentMessages, isPredictionQuery }),
    });

      if (!res.ok) {
        throw new Error('API Error');
      }

      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await res.json();
        const replyContent = data.reply || data.error || 'Lỗi xử lý JSON';
        
        const aiMessageId = crypto.randomUUID();
        const aiMessage: Message = { id: aiMessageId, role: 'ai', content: replyContent, timestamp: Date.now() };
        setChats(prev => prev.map(chat => chat.id === targetChatId ? { ...chat, messages: [...chat.messages, aiMessage] } : chat));
        setIsTyping(false);
        setIsStreaming(false);
        return;
      }

      // Tạo một tin nhắn AI trống ban đầu
      const aiMessageId = crypto.randomUUID();
      const initialAiMessage: Message = {
        id: aiMessageId,
        role: 'ai',
        content: '',
        timestamp: Date.now()
      };

      // Thêm tin nhắn rỗng vào UI trước
      setChats(prev => prev.map(chat => {
        if (chat.id !== targetChatId) return chat;
        return { ...chat, messages: [...chat.messages, initialAiMessage] };
      }));

      setIsTyping(false); // Ẩn typing indicator vì bắt đầu stream chữ
      setIsStreaming(true); // Bắt đầu streaming chữ

      // Đọc Stream từ Server
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let currentContent = '';

      if (reader) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            const chunkText = decoder.decode(value, { stream: true });
            currentContent += chunkText;

            // Cập nhật UI dần dần từng chữ
            setChats(prev => prev.map(chat => {
              if (chat.id !== targetChatId) return chat;
              const newMessages = chat.messages.map(msg => 
                msg.id === aiMessageId ? { ...msg, content: currentContent } : msg
              );
              return { ...chat, messages: newMessages };
            }));
          }
        } finally {
          setIsStreaming(false); // Hoàn tất stream (dù thành công hay lỗi)
        }

        // Tự động lấy tên bài hát AI sáng tác để đổi tên Chat trên Sidebar
        const titleMatch = currentContent.match(/(?:#\s*|#\s*🎵\s*)?Bài hát:\s*["'“”]?([^"'“”\r\n]+?)["'“”]?(?:\r?\n|$)/i);
        if (titleMatch && titleMatch[1]) {
          const songTitle = titleMatch[1].trim();
          setChats(prev => prev.map(chat => {
            if (chat.id !== targetChatId) return chat;
            return { ...chat, title: `🎵 ${songTitle}` };
          }));
        }
      }

    } catch {
      const errMessage: Message = {
        id: crypto.randomUUID(),
        role: 'ai',
        content: '❌ Không thể kết nối đến máy chủ AI hoặc hệ thống đang quá tải.',
        timestamp: Date.now()
      };
      setChats(prev => prev.map(chat => {
        if (chat.id !== targetChatId) return chat;
        return { ...chat, messages: [...chat.messages, errMessage] };
      }));
      setIsTyping(false);
      setIsStreaming(false);
    }
  };

  const handleUploadSuccess = (filename: string, resultMessage: string) => {
    handleSendMessage(resultMessage || `Tôi vừa tải lên tệp dữ liệu: ${filename}. Mô hình đã được huấn luyện và sẵn sàng dự đoán.`);
  };

  const handleAutoUpdate = async () => {
    // Thông báo cho UI
    handleSendMessage("Đang tự động cập nhật dữ liệu kết quả xổ số mới nhất từ hệ thống...");
    
    try {
      let savedUrl = typeof window !== 'undefined' ? localStorage.getItem('lottery_backend_url') || '' : '';
      if (savedUrl.includes('hoai313') || savedUrl.includes('hf.space')) {
        savedUrl = 'http://127.0.0.1:8098';
        localStorage.setItem('lottery_backend_url', savedUrl);
      }
      const activeUrl = savedUrl || process.env.NEXT_PUBLIC_PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';

      const res = await fetch('/api/connector', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Backend-Url': activeUrl
        },
        body: JSON.stringify({
          path: '/auto-update',
          method: 'POST'
        })
      });
      
      const data = await res.json();
      if (res.ok) {
        let detailsStr = "";
        if (data.details) {
          const gameNames: Record<string, string> = {
            max3d: "Max 3D",
            max3dpro: "Max 3D Pro",
            lotto535: "Lotto 5/35",
            mega645: "Mega 6/45",
            power655: "Power 6/55",
            keno: "Keno"
          };
          const losses: string[] = [];
          for (const key of Object.keys(data.details)) {
            const gameDetails = data.details[key];
            const mlpLoss = gameDetails?.mlp?.final_loss;
            if (mlpLoss !== undefined) {
              losses.push(`${gameNames[key] || key}: ${mlpLoss.toFixed(4)}`);
            }
          }
          if (losses.length > 0) {
            detailsStr = `\n\nChi tiết lỗi mô hình MLP (Loss):\n` + losses.map(l => `- **${l.split(':')[0]}**: ${l.split(':')[1]}`).join("\n");
          }
        }
        
        handleSendMessage(`✅ **Hoàn tất:** ${data.message || data.status || 'Thành công'}${detailsStr}`);
      } else {
        handleSendMessage(`❌ **Lỗi cập nhật:** ${data.error || data.detail || 'Không xác định'}`);
      }
    } catch (e) {
      handleSendMessage(`❌ **Lỗi kết nối:** Không thể gọi tới backend để tự động cập nhật.`);
    }
  };

  if (!currentUser) {
    return <AuthModal onLogin={setCurrentUser} />;
  }

  return (
    <div className="app-container">
      <Sidebar 
        chats={chats}
        activeChatId={activeChatId}
        currentUser={currentUser}
        onSelectChat={setActiveChatId}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onOpenUpload={() => setIsUploadOpen(true)}
        onAutoUpdate={handleAutoUpdate}
        onOpenAdminSettings={() => setIsAdminSettingsOpen(true)}
        onLogout={() => setCurrentUser(null)}
      />
      <ChatArea 
        session={activeSession}
        onSendMessage={handleSendMessage}
        isTyping={isTyping}
        isStreaming={isStreaming}
        typingMode={typingMode}
      />
      <UploadModal 
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />
      <AdminSettingsModal 
        isOpen={isAdminSettingsOpen}
        onClose={() => setIsAdminSettingsOpen(false)}
      />
    </div>
  );
}
