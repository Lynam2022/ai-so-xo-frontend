"use client";
import React, { useState, useEffect } from 'react';
import {
  Music2, Target, MessageSquare, Plus, RefreshCw, Upload,
  LogOut, Trash2, Layers, ChevronRight, Sparkles, Clock,
  BarChart2, Brain, Cpu
} from 'lucide-react';
import styles from './Sidebar.module.css';
import { ChatSession } from '../types/chat';
import { User } from '../types/auth';

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  currentUser: User | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat?: (id: string) => void;
  onOpenUpload: () => void;
  onAutoUpdate: () => void;
  onLogout: () => void;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_PYTHON_BACKEND_URL || 'http://127.0.0.1:8000';

function groupChatsByDate(chats: ChatSession[]) {
  const now = Date.now();
  const ONE_DAY = 86400000;
  const groups: { label: string; icon: React.ReactNode; chats: ChatSession[] }[] = [];

  const today: ChatSession[] = [];
  const yesterday: ChatSession[] = [];
  const thisWeek: ChatSession[] = [];
  const older: ChatSession[] = [];

  chats.forEach(chat => {
    const age = now - chat.createdAt;
    if (age < ONE_DAY) today.push(chat);
    else if (age < 2 * ONE_DAY) yesterday.push(chat);
    else if (age < 7 * ONE_DAY) thisWeek.push(chat);
    else older.push(chat);
  });

  if (today.length)     groups.push({ label: 'Hôm nay',  icon: <Sparkles size={10} />, chats: today });
  if (yesterday.length) groups.push({ label: 'Hôm qua',  icon: <Clock size={10} />,    chats: yesterday });
  if (thisWeek.length)  groups.push({ label: 'Tuần này', icon: <Clock size={10} />,    chats: thisWeek });
  if (older.length)     groups.push({ label: 'Cũ hơn',   icon: <Clock size={10} />,    chats: older });

  return groups;
}

function getChatIcon(title: string) {
  const t = title.toLowerCase();
  if (t.includes('lyrics') || t.includes('bài hát') || t.includes('sáng tác') || t.includes('nhạc') || t.includes('ballad') || t.includes('vinahouse') || t.includes('bolero')) {
    return <Music2 size={13} />;
  }
  if (t.includes('xổ số') || t.includes('dự đoán') || t.includes('số') || t.includes('vietlott') || t.includes('max3d') || t.includes('kỳ')) {
    return <BarChart2 size={13} />;
  }
  return <MessageSquare size={13} />;
}

export default function Sidebar({
  chats, activeChatId, currentUser,
  onSelectChat, onNewChat, onDeleteChat, onOpenUpload, onAutoUpdate, onLogout
}: SidebarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [llmProvider, setLlmProvider] = useState<string>('gemini');
  const [loadingProvider, setLoadingProvider] = useState(false);

  useEffect(() => {
    fetch(`${BACKEND_URL}/admin/settings`, { signal: AbortSignal.timeout(3000) })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(s => { if (s.llm_provider) setLlmProvider(s.llm_provider); })
      .catch(() => {});
  }, []);

  const cycleProvider = async () => {
    const next = llmProvider === 'gemini' ? 'ollama' : 'gemini';
    setLoadingProvider(true);
    try {
      const res = await fetch(`${BACKEND_URL}/admin/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llm_provider: next }),
      });
      if (res.ok) {
        const data = await res.json();
        setLlmProvider(data.llm_provider);
      }
    } catch {}
    setLoadingProvider(false);
  };

  const validChats = chats.filter(c => c.messages.length > 0);
  const groups = groupChatsByDate(validChats);

  return (
    <aside className={styles.sidebar}>

      {/* ── Logo ── */}
      <div className={styles.logoArea}>
        <div className={styles.logoIcon}>
          <Brain size={17} strokeWidth={1.8} />
        </div>
        <div className={styles.logoText}>
          <span className={styles.logoName}>AI Studio</span>
          <span className={styles.logoSub}>Lottery · Lyrics</span>
        </div>
      </div>

      {/* ── New Chat ── */}
      <button className={styles.newChatBtn} onClick={onNewChat}>
        <Plus size={14} strokeWidth={2.5} />
        Chat mới
      </button>

      {/* ── Chat History ── */}
      <div className={styles.chatList}>
        {validChats.length === 0 ? (
          <div className={styles.emptyHistory}>
            <Layers size={28} strokeWidth={1.2} />
            <p>Chưa có lịch sử chat</p>
          </div>
        ) : (
          groups.map(group => (
            <div key={group.label} className={styles.group}>
              <div className={styles.groupLabel}>
                {group.icon}
                {group.label}
              </div>
              {group.chats.map(chat => (
                <div
                  key={chat.id}
                  className={`${styles.chatItem} ${chat.id === activeChatId ? styles.active : ''}`}
                  onMouseEnter={() => setHoveredId(chat.id)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <button className={styles.chatItemBtn} onClick={() => onSelectChat(chat.id)}>
                    <span className={`${styles.chatIcon} ${chat.id === activeChatId ? styles.chatIconActive : ''}`}>
                      {getChatIcon(chat.title)}
                    </span>
                    <span className={styles.chatTitle}>{chat.title}</span>
                    {chat.id === activeChatId && (
                      <ChevronRight size={11} className={styles.activeArrow} />
                    )}
                  </button>
                  {onDeleteChat && hoveredId === chat.id && chat.id !== activeChatId && (
                    <button
                      className={styles.deleteBtn}
                      onClick={(e) => { e.stopPropagation(); onDeleteChat(chat.id); }}
                      title="Xóa"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* ── Bottom Actions ── */}
      <div className={styles.bottomArea}>
        {currentUser?.role === 'admin' && (
          <div className={styles.adminActions}>
            <button className={`${styles.actionBtn} ${styles.aiToggleBtn}`} onClick={cycleProvider} title="Chuyển đổi Gemini ↔ Ollama">
              <Cpu size={14} strokeWidth={2} />
              {loadingProvider ? '...' : llmProvider === 'ollama' ? 'Ollama' : 'Gemini 2.5'}
            </button>
            <button className={`${styles.actionBtn} ${styles.autoUpdateBtn}`} onClick={onAutoUpdate}>
              <RefreshCw size={14} strokeWidth={2} />
              Auto Update
            </button>
            <button className={`${styles.actionBtn} ${styles.uploadBtn}`} onClick={onOpenUpload}>
              <Upload size={14} strokeWidth={2} />
              Upload Data
            </button>
          </div>
        )}

        {/* ── User Profile ── */}
        <div className={styles.userProfile}>
          <div className={styles.avatar}>
            {currentUser?.username?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div className={styles.userInfo}>
            <div className={styles.username}>{currentUser?.username || 'Khách'}</div>
            <div className={styles.role}>
              {currentUser?.role === 'admin' ? 'Admin' : 'User'}
            </div>
          </div>
          <button className={styles.logoutBtn} onClick={onLogout} title="Đăng xuất">
            <LogOut size={14} strokeWidth={2} />
          </button>
        </div>
      </div>
    </aside>
  );
}
