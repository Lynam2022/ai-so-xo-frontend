"use client";
import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Music2, BarChart2, Brain, Send, Sparkles, CheckCircle2 } from 'lucide-react';
import styles from './ChatArea.module.css';
import { ChatSession } from '../types/chat';

interface ChatAreaProps {
  session: ChatSession | null;
  onSendMessage: (content: string) => void;
  isTyping?: boolean;
  isStreaming?: boolean;
  typingMode?: 'lyrics' | 'lottery' | 'general';
}

// ── Markdown renderer components (defined outside to avoid re-creation) ──
const MD = {
  p:          ({ children }: any) => <p style={{ margin: '0 0 0.5em', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>{children}</p>,
  ul:         ({ children }: any) => <ul style={{ paddingLeft: '1.2em', margin: '0.4em 0' }}>{children}</ul>,
  ol:         ({ children }: any) => <ol style={{ paddingLeft: '1.2em', margin: '0.4em 0' }}>{children}</ol>,
  li:         ({ children }: any) => <li style={{ marginBottom: '0.2em' }}>{children}</li>,
  strong:     ({ children }: any) => <strong style={{ color: '#a5b4fc' }}>{children}</strong>,
  em:         ({ children }: any) => <em style={{ color: '#c4b5fd' }}>{children}</em>,
  code:       ({ children }: any) => <code style={{ background: 'rgba(99,102,241,0.15)', padding: '0.1em 0.4em', borderRadius: '4px', fontSize: '0.9em', fontFamily: 'monospace' }}>{children}</code>,
  pre:        ({ children }: any) => <pre style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75em 1em', borderRadius: '8px', overflowX: 'auto', margin: '0.5em 0', fontSize: '0.88em' }}>{children}</pre>,
  h1:         ({ children }: any) => <h1 style={{ fontSize: '1.1em', fontWeight: 600, marginBottom: '0.3em', color: '#fff' }}>{children}</h1>,
  h2:         ({ children }: any) => <h2 style={{ fontSize: '1em', fontWeight: 600, marginBottom: '0.3em', color: '#fff', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>{children}</h2>,
  h3:         ({ children }: any) => <h3 style={{ fontSize: '0.95em', fontWeight: 600, marginBottom: '0.2em', color: '#e2e8f0' }}>{children}</h3>,
  blockquote: ({ children }: any) => <blockquote style={{ borderLeft: '3px solid #6366F1', paddingLeft: '0.75em', margin: '0.4em 0', opacity: 0.85 }}>{children}</blockquote>,
  table:      ({ children }: any) => <div style={{ overflowX: 'auto', margin: '1em 0' }}><table className={styles.markdownTable}>{children}</table></div>,
  thead:      ({ children }: any) => <thead>{children}</thead>,
  tbody:      ({ children }: any) => <tbody>{children}</tbody>,
  tr:         ({ children }: any) => <tr>{children}</tr>,
  th:         ({ children }: any) => <th>{children}</th>,
  td:         ({ children }: any) => <td>{children}</td>,
};

// ── Smooth Progress Bar Component ──
function SmoothProgressBar({ progress, isActive }: { progress: number; isActive: boolean }) {
  const [visible, setVisible] = useState(false);
  const [internalProgress, setInternalProgress] = useState(0);

  useEffect(() => {
    if (isActive) {
      setVisible(true);
      setInternalProgress(progress);
    } else {
      setInternalProgress(100);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 1200); // Keep visible for 1.2s to show completion
      return () => clearTimeout(timer);
    }
  }, [progress, isActive]);

  if (!visible) return null;

  const isCompleted = internalProgress >= 100;

  return (
    <div 
      className={styles.progressBarContainer} 
      style={{
        opacity: isCompleted && !isActive ? 0 : 1,
        maxHeight: isCompleted && !isActive ? '0px' : '60px',
        marginTop: '8px',
        overflow: 'hidden',
        transition: 'opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1), maxHeight 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
    >
      <div className={styles.progressBar}>
        <div 
          className={styles.progressFill} 
          style={{ 
            width: `${internalProgress}%`,
            transition: 'width 0.4s cubic-bezier(0.1, 0.8, 0.25, 1), background 0.4s ease',
            background: isCompleted 
              ? 'linear-gradient(90deg, #10b981, #34d399, #10b981)' 
              : 'linear-gradient(90deg, #6366f1, #a78bfa, #6366f1)'
          }} 
        />
      </div>
      <div className={styles.progressLabelRow}>
        <span className={styles.progressText}>
          {isCompleted ? '✓ Hoàn thành sáng tác' : 'Đang sáng tác...'}
        </span>
      </div>
    </div>
  );
}

// ── Thinking Indicator ──
function ThinkingIndicator({ mode, progress }: { mode: 'lyrics' | 'lottery' | 'general'; progress: number }) {
  if (mode === 'lyrics') {
    return (
      <div className={styles.thinkingLyrics}>
        <div className={styles.thinkingLyricsIcon}>
          <div className={styles.iconRing} style={{ background: 'linear-gradient(135deg,#a78bfa,#6366f1)' }}>
            <Music2 size={15} strokeWidth={2} color="white" />
          </div>
          <div className={styles.musicalNotes}>
            <span className={styles.note} style={{ animationDelay: '0s' }}>♩</span>
            <span className={styles.note} style={{ animationDelay: '0.3s' }}>♪</span>
            <span className={styles.note} style={{ animationDelay: '0.6s' }}>♫</span>
          </div>
        </div>
        <div className={styles.thinkingLyricsText}>
          <span className={styles.thinkingTitle}>Đang sáng tác...</span>
          <span className={styles.thinkingSubtitle}>AI đang viết lyrics theo bộ quy tắc chuyên nghiệp</span>
          <SmoothProgressBar progress={progress} isActive={true} />
        </div>
      </div>
    );
  }

  if (mode === 'lottery') {
    return (
      <div className={styles.thinkingLottery}>
        <div className={styles.iconRing} style={{ background: 'linear-gradient(135deg,#34d399,#10b981)' }}>
          <BarChart2 size={15} strokeWidth={2} color="white" />
        </div>
        <div className={styles.thinkingLotteryText}>
          <span className={styles.thinkingTitle}>Đang phân tích dữ liệu...</span>
          <div className={styles.dotsRow}>
            <span className={styles.dot} />
            <span className={styles.dot} />
            <span className={styles.dot} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.thinkingGeneral}>
      <div className={`${styles.iconRing} ${styles.brainPulse}`} style={{ background: 'linear-gradient(135deg,#818cf8,#6366f1)' }}>
        <Brain size={15} strokeWidth={2} color="white" />
      </div>
      <div className={styles.thinkingLotteryText}>
        <span className={styles.thinkingTitle}>Đang suy nghĩ</span>
        <div className={styles.dotsRow}>
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.dot} />
        </div>
      </div>
    </div>
  );
}

// ── Lyrics Special Renderer ──
function LyricsMessage({ content, isLast, isTyping, MD, progress }: { content: string; isLast: boolean; isTyping: boolean; MD: any; progress: number }) {
  const match = content.match(/🎵 \*\*Đang sáng tác lyrics (.*?) — Tông: (.*?)\.\.\.\*\*\n\n---\n\n([\s\S]*)/);
  if (!match) {
    return (
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>
        {content}
      </ReactMarkdown>
    );
  }

  const genre = match[1];
  const tone = match[2];
  const lyricsBody = match[3];
  const isDone = !isLast || !isTyping;

  // Trích xuất các phân đoạn: [Intro], [Verse 1], [Chorus], v.v.
  const sectionRegex = /\[(Intro|Verse \d+|Pre-Chorus|Chorus|Bridge|Chorus Climax|Outro)\]/gi;
  const sections = Array.from(lyricsBody.matchAll(sectionRegex)).map(m => m[1]);
  const currentSection = sections.length > 0 ? sections[sections.length - 1] : 'Intro';

  // Trích xuất các hợp âm khác nhau: [Am], [G], [F], [Em], v.v. (bỏ qua các tên phân đoạn như Chorus, Verse)
  const chordRegex = /\[([A-G][a-zA-Z0-9#b]*?)\]/g;
  const chords = Array.from(new Set(
    Array.from(lyricsBody.matchAll(chordRegex))
      .map(m => m[1])
      .filter(c => {
        const lower = c.toLowerCase();
        return !['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'climax', 'outro'].some(sec => lower.includes(sec)) && c.length <= 5;
      })
  ));
  const chordList = chords.length > 0 ? chords.join(', ') : '';

  return (
    <div className={styles.lyricsContainer}>
      <div className={`${styles.lyricsHeaderBanner} ${isDone ? styles.bannerDone : styles.bannerActive}`}>
        <div className={styles.bannerLeft}>
          <div className={styles.bannerIconWrapper}>
            {isDone ? (
              <CheckCircle2 size={15} className={styles.successIcon} />
            ) : (
              <Music2 size={15} className={styles.musicPulseIcon} />
            )}
          </div>
          <div className={styles.bannerInfo}>
            <span className={styles.bannerTitle}>
              {isDone ? 'Sáng tác thành công' : 'Đang sáng tác tác phẩm...'}
            </span>
            <span className={styles.bannerSubtitle}>
              {isDone 
                ? `Đã hoàn thiện ${sections.length} phân đoạn ${chordList ? `| Hợp âm phối: ${chordList}` : ''}`
                : `Đang tiến hành viết phân đoạn: [${currentSection}]...`
              }
            </span>
            <div className={styles.bannerMeta}>
              <span className={styles.metaBadge}>{genre}</span>
              <span className={styles.metaBadge}>{tone}</span>
            </div>
          </div>
        </div>
        <div className={styles.bannerRight}>
          <Sparkles size={12} className={styles.sparkleIcon} />
          <span className={styles.bannerStatusText}>
            {isDone ? 'Lyrics Studio Pro' : 'AI Songwriter'}
          </span>
        </div>
      </div>
      
      {isLast && <SmoothProgressBar progress={progress} isActive={isTyping} />}
      
      {lyricsBody.trim() ? (
        <div className={styles.lyricsBodyText}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>
            {lyricsBody}
          </ReactMarkdown>
        </div>
      ) : (
        <div className={styles.lyricsEmptyPlaceholder}>
          <div className={styles.lyricsPulseLine} />
          <span className={styles.placeholderText}>Đang gieo vần & phối hợp âm...</span>
        </div>
      )}
    </div>
  );
}

// ── Quick Reply Buttons Parser ──
function parseQuickReplies(text: string): string[] {
  const lines = text.split('\n');
  const replies: string[] = [];
  // Match lines starting with: "1.", "1)", "- 1.", bullet numbers etc.
  const numbered = /^\s*(?:\d+[.)\-:]|[*\-]\s*\d+[.)\-:])\s*(.+)$/;
  // Also match plain bullet items that look like choices (short, < 80 chars)
  const bullet = /^\s*[-*•]\s+(.{5,70})$/;
  for (const line of lines) {
    const mNum = line.match(numbered);
    if (mNum && mNum[1]) {
      // Strip markdown bold/italic formatting
      const clean = mNum[1].replace(/\*\*|__|\*|_/g, '').replace(/[?？]$/, '').trim();
      if (clean.length >= 4 && clean.length <= 90) replies.push(clean);
    } else {
      const mBul = line.match(bullet);
      if (mBul && mBul[1]) {
        const clean = mBul[1].replace(/\*\*|__|\*|_/g, '').trim();
        if (clean.length >= 4 && clean.length <= 90) replies.push(clean);
      }
    }
  }
  // Only return if ≥ 2 options (otherwise it's not a choice list)
  return replies.length >= 2 ? replies.slice(0, 8) : [];
}

// ── Main Component ──
export default function ChatArea({ session, onSendMessage, isTyping, isStreaming, typingMode = 'general' }: ChatAreaProps) {
  const [input, setInput] = useState('');
  const [progress, setProgress] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages, isTyping]);

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    if (isTyping || isStreaming) {
      setProgress(0);
      intervalId = setInterval(() => {
        setProgress((prev) => {
          if (prev < 30) {
            return prev + 2 + Math.random() * 2;
          } else if (prev < 60) {
            return prev + 1 + Math.random() * 1.5;
          } else if (prev < 85) {
            return prev + 0.5 + Math.random() * 1;
          } else if (prev < 95) {
            return prev + 0.1 + Math.random() * 0.3;
          } else if (prev < 98.5) {
            return prev + 0.02 + Math.random() * 0.05;
          }
          return prev;
        });
      }, 150);
    } else {
      setProgress(100);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isTyping, isStreaming]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isTyping && !isStreaming) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleQuickReply = (text: string) => {
    if (!isTyping && !isStreaming) {
      onSendMessage(text);
    }
  };

  // Parse quick reply options from last AI message (only when not typing and not streaming)
  const lastAiMsg = (!isTyping && !isStreaming)
    ? [...(session?.messages ?? [])].reverse().find(m => m.role === 'ai')
    : null;
  const quickReplies = lastAiMsg ? parseQuickReplies(lastAiMsg.content) : [];

  return (
    <main className={styles.chatArea}>
      {/* ── Empty state ── */}
      {!session || session.messages.length === 0 ? (
        <div className={styles.emptyState}>
          <h2>Xin chào!</h2>
          <p>Tôi là trợ lý AI chuyên nghiệp. Bạn có thể hỏi tôi bất kỳ điều gì, hoặc tải lên dữ liệu huấn luyện để bắt đầu.</p>
        </div>
      ) : (
        <div className={styles.messages}>
          <div className={styles.messagesInner}>
            {/* ── Messages ── */}
            {session.messages.map((msg) => (
              <div key={msg.id} className={`${styles.messageRow} ${styles[msg.role]} fadeIn`}>
                <div className={`${styles.bubble} ${msg.role === 'ai' ? styles.markdownBubble : ''}`}>
                  {msg.role === 'ai' ? (
                    <LyricsMessage 
                      content={msg.content} 
                      isLast={session.messages[session.messages.length - 1]?.id === msg.id}
                      isTyping={!!isTyping || !!isStreaming}
                      MD={MD}
                      progress={progress}
                    />
                  ) : (
                    msg.content
                  )}
                </div>
              </div>
            ))}

            {/* ── Thinking Indicator ── */}
            {isTyping && (
              <div className={`${styles.messageRow} ${styles.ai} fadeIn`}>
                <div className={`${styles.bubble} ${styles.thinkingBubble}`}>
                  <ThinkingIndicator mode={typingMode} progress={progress} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>
      )}

      {/* ── Quick Reply Chips ── */}
      {quickReplies.length > 0 && (
        <div className={styles.quickRepliesBar}>
          {quickReplies.map((qr, i) => (
            <button
              key={i}
              className={styles.quickReplyChip}
              onClick={() => handleQuickReply(qr)}
              disabled={isTyping || isStreaming}
              title={qr}
            >
              {qr}
            </button>
          ))}
        </div>
      )}

      {/* ── Input ── */}
      <div className={styles.inputContainer}>
        <form onSubmit={handleSubmit} className={styles.inputWrapper}>
          <textarea
            className={styles.textarea}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Nhập tin nhắn..."
            rows={1}
            disabled={isTyping || isStreaming}
          />
          <button type="submit" className={styles.sendBtn} disabled={!input.trim() || isTyping || isStreaming}>
            <Send size={16} strokeWidth={2} />
          </button>
        </form>
      </div>
    </main>
  );
}
