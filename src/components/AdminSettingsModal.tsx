"use client";
import React, { useState, useEffect } from 'react';
import { 
  Settings, Server, Cpu, Cloud, Database, RefreshCw, 
  Check, Loader2, Info, AlertTriangle, Play
} from 'lucide-react';
import styles from './AdminSettingsModal.module.css';

interface AdminSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsSaved?: () => void;
}

export default function AdminSettingsModal({ isOpen, onClose, onSettingsSaved }: AdminSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'system' | 'ai' | 'r2' | 'data'>('system');
  const [isSaving, setIsSaving] = useState(false);
  const [isCheckingR2, setIsCheckingR2] = useState(false);
  const [isScraping, setIsScraping] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  
  // Backend URL Mode State
  const [backendMode, setBackendMode] = useState<'local' | 'online' | 'custom'>('local');
  const [customBackendUrl, setCustomBackendUrl] = useState('');
  const [backendConnected, setBackendConnected] = useState<boolean | null>(null);

  // Settings from backend
  const [llmProvider, setLlmProvider] = useState<'gemini' | 'ollama'>('gemini');
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434/api/chat');
  const [ollamaApiKey, setOllamaApiKey] = useState('');
  const [ollamaChatModel, setOllamaChatModel] = useState('qwen2.5:1.5b');
  const [ollamaLyricsModel, setOllamaLyricsModel] = useState('qwen2.5:7b');

  // R2 Status from backend
  const [r2Config, setR2Config] = useState<{
    enabled: boolean;
    has_boto3: boolean;
    account_id: string | null;
    bucket_name: string | null;
  } | null>(null);

  // Selected game for custom scraping
  const [selectedGame, setSelectedGame] = useState('max3d');

  // Resolve active backend URL based on mode/storage
  const getActiveBackendUrl = (mode: string, customUrl: string) => {
    if (mode === 'local') return 'http://127.0.0.1:8098';
    if (mode === 'online') return 'https://hoai313-ai-so-xo.hf.space';
    return customUrl.trim() || 'http://127.0.0.1:8098';
  };

  const activeBackendUrl = getActiveBackendUrl(backendMode, customBackendUrl);

  // Load configuration on mount or when activeBackendUrl changes
  useEffect(() => {
    if (!isOpen) return;

    // Load URL mode from localStorage
    const savedUrl = localStorage.getItem('lottery_backend_url') || '';
    if (
      savedUrl === 'http://127.0.0.1:8098' ||
      savedUrl === 'http://localhost:8098'
    ) {
      setBackendMode('local');
    } else if (!savedUrl || savedUrl.includes('hoai313') || savedUrl.includes('hf.space')) {
      // Mặc định dùng HF Space khi chưa có cấu hình hoặc đã lưu URL HF Space
      setBackendMode('online');
      localStorage.setItem('lottery_backend_url', 'https://hoai313-ai-so-xo.hf.space');
    } else {
      setBackendMode('custom');
      setCustomBackendUrl(savedUrl);
    }

    checkBackendConnection();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    fetchSettingsAndR2();
  }, [isOpen, activeBackendUrl]);

  const callProxy = async (path: string, method: string = 'GET', body?: any, timeoutMs: number = 10000) => {
    const res = await fetch('/api/connector', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Backend-Url': activeBackendUrl
      },
      body: JSON.stringify({ path, method, body }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: `Lỗi kết nối (Status ${res.status})` }));
      throw new Error(err.error || `Status ${res.status}`);
    }
    return res.json();
  };

  const checkBackendConnection = async () => {
    setBackendConnected(null);
    try {
      await callProxy('/admin/settings', 'GET', undefined, 4000);
      setBackendConnected(true);
    } catch {
      setBackendConnected(false);
    }
  };

  const fetchSettingsAndR2 = async () => {
    // 1. Fetch LLM settings
    try {
      const data = await callProxy('/admin/settings', 'GET', undefined, 4000);
      if (data.llm_provider) setLlmProvider(data.llm_provider);
      if (data.ollama_url) setOllamaUrl(data.ollama_url);
      if (data.ollama_api_key) setOllamaApiKey(data.ollama_api_key);
      if (data.ollama_chat_model) setOllamaChatModel(data.ollama_chat_model);
      if (data.ollama_lyrics_model) setOllamaLyricsModel(data.ollama_lyrics_model);
      setBackendConnected(true);
    } catch {
      setBackendConnected(false);
    }

    // 2. Fetch R2 status
    setIsCheckingR2(true);
    try {
      const data = await callProxy('/admin/r2-status', 'GET', undefined, 4000);
      setR2Config(data);
    } catch {
      setR2Config(null);
    } finally {
      setIsCheckingR2(false);
    }
  };

  const handleSaveSystemSettings = () => {
    // Update local storage
    localStorage.setItem('lottery_backend_url', activeBackendUrl);
    setStatusMsg('✅ Đã lưu cấu hình hạ tầng! Ổ cắm backend chuyển hướng thành công.');
    setTimeout(() => setStatusMsg(''), 4000);
    checkBackendConnection();
    if (onSettingsSaved) onSettingsSaved();
  };

  const handleSaveAISettings = async () => {
    setIsSaving(true);
    setStatusMsg('');
    try {
      await callProxy('/admin/settings', 'POST', {
        llm_provider: llmProvider,
        ollama_url: ollamaUrl,
        ollama_api_key: ollamaApiKey,
        ollama_chat_model: ollamaChatModel,
        ollama_lyrics_model: ollamaLyricsModel
      });
      setStatusMsg('✅ Đã cập nhật và đồng bộ cấu hình AI lên backend thành công!');
      setTimeout(() => setStatusMsg(''), 4000);
      if (onSettingsSaved) onSettingsSaved();
    } catch (err: any) {
      setStatusMsg(`❌ Lỗi lưu cấu hình: ${err.message || 'Không thể kết nối tới backend'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTriggerAutoUpdate = async () => {
    setIsUpdating(true);
    setStatusMsg('⏳ Đang chạy Auto Update cào kết quả và huấn luyện mô hình...');
    try {
      const data = await callProxy('/auto-update', 'POST', undefined, 120000);
      if (data.status === 'ok') {
        setStatusMsg(`✅ Hoàn tất Auto Update: ${data.message}`);
      } else {
        setStatusMsg(`❌ Thất bại: ${data.detail || 'Lỗi không xác định'}`);
      }
    } catch (err: any) {
      setStatusMsg(`❌ Lỗi kết nối tới backend khi chạy Auto Update: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTriggerScrape = async () => {
    setIsScraping(true);
    setStatusMsg(`⏳ Đang cào dữ liệu lịch sử cho game ${selectedGame.toUpperCase()}...`);
    try {
      const data = await callProxy(`/scrape-historical/${selectedGame}`, 'POST', undefined, 120000);
      if (data.status === 'ok') {
        setStatusMsg(`✅ Hoàn tất cào dữ liệu ${selectedGame.toUpperCase()}: ${data.message || 'Thành công'}`);
      } else {
        setStatusMsg(`❌ Thất bại: ${data.detail || 'Lỗi không xác định'}`);
      }
    } catch (err: any) {
      setStatusMsg(`❌ Lỗi kết nối tới backend khi cào dữ liệu: ${err.message}`);
    } finally {
      setIsScraping(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <h3>
            <Settings size={18} /> Cấu hình hệ thống quản trị
          </h3>
          <button className={styles.closeBtn} onClick={onClose}>&times;</button>
        </div>

        {/* Tab Selector */}
        <div className={styles.tabsContainer}>
          <button 
            className={`${styles.tab} ${activeTab === 'system' ? styles.active : ''}`}
            onClick={() => { setActiveTab('system'); setStatusMsg(''); }}
          >
            <Server size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            Hạ tầng & Chế độ
          </button>
          <button 
            className={`${styles.tab} ${activeTab === 'ai' ? styles.active : ''}`}
            onClick={() => { setActiveTab('ai'); setStatusMsg(''); }}
          >
            <Cpu size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            Cấu hình AI & LLM
          </button>
          <button 
            className={`${styles.tab} ${activeTab === 'r2' ? styles.active : ''}`}
            onClick={() => { setActiveTab('r2'); setStatusMsg(''); }}
          >
            <Database size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            Đồng bộ Cloud R2
          </button>
          <button 
            className={`${styles.tab} ${activeTab === 'data' ? styles.active : ''}`}
            onClick={() => { setActiveTab('data'); setStatusMsg(''); }}
          >
            <RefreshCw size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            Scraper & Retrain
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>
          
          {/* TAB 1: SYSTEM & MODE */}
          {activeTab === 'system' && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>Cấu hình ngõ kết nối Python Backend</div>
              <div className={styles.card}>
                <div className={styles.formGroup}>
                  <label>Chọn chế độ vận hành (System Mode)</label>
                  <div className={styles.radioGroup}>
                    <div 
                      className={`${styles.radioLabel} ${backendMode === 'local' ? styles.selected : ''}`}
                      onClick={() => setBackendMode('local')}
                    >
                      <input 
                        type="radio" 
                        checked={backendMode === 'local'} 
                        onChange={() => {}} 
                      />
                      <div>
                        <span className={styles.radioTitle}>Local Backend</span>
                        <span className={styles.radioDesc}>Kết nối tới localhost:8000 trên máy của bạn</span>
                      </div>
                    </div>

                    <div 
                      className={`${styles.radioLabel} ${backendMode === 'online' ? styles.selected : ''}`}
                      onClick={() => setBackendMode('online')}
                    >
                      <input 
                        type="radio" 
                        checked={backendMode === 'online'} 
                        onChange={() => {}} 
                      />
                      <div>
                        <span className={styles.radioTitle}>Hugging Face Spaces</span>
                        <span className={styles.radioDesc}>Chạy máy chủ dự đoán online qua cloud</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`${styles.radioLabel} ${backendMode === 'custom' ? styles.selected : ''}`} style={{ gridColumn: 'span 2' }} onClick={() => setBackendMode('custom')}>
                  <input 
                    type="radio" 
                    checked={backendMode === 'custom'} 
                    onChange={() => {}} 
                  />
                  <div style={{ flex: 1 }}>
                    <span className={styles.radioTitle}>Địa chỉ tùy chỉnh (Custom URL)</span>
                    <input 
                      type="text" 
                      placeholder="https://my-backend-url.com" 
                      value={customBackendUrl}
                      onChange={(e) => setCustomBackendUrl(e.target.value)}
                      disabled={backendMode !== 'custom'}
                      className={styles.input}
                      style={{ marginTop: '0.5rem' }}
                    />
                  </div>
                </div>

                {/* Connection Status Indicator */}
                <div className={styles.statusIndicator}>
                  <span className={`${styles.statusDot} ${backendConnected === true ? styles.active : backendConnected === false ? styles.inactive : styles.warning}`}></span>
                  {backendConnected === true ? (
                    <span>Kết nối ổn định tới: <code>{activeBackendUrl}</code></span>
                  ) : backendConnected === false ? (
                    <span>Không tìm thấy máy chủ tại: <code>{activeBackendUrl}</code></span>
                  ) : (
                    <span>Đang kiểm tra kết nối...</span>
                  )}
                  <button onClick={checkBackendConnection} style={{ background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', padding: '0 0 0 5px' }}>
                    <RefreshCw size={10} />
                  </button>
                </div>

                <div className={styles.infoBox}>
                  <Info size={14} />
                  <span>Next.js sẽ định tuyến tất cả các cuộc gọi API thông qua proxy để giao tiếp liền mạch với backend của bạn mà không lo bị Mixed Content.</span>
                </div>

                <button 
                  className={styles.btnPrimary} 
                  onClick={handleSaveSystemSettings}
                  style={{ alignSelf: 'flex-end', marginTop: '0.5rem' }}
                >
                  <Check size={14} /> Áp dụng hạ tầng
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: AI & LLM CONFIG */}
          {activeTab === 'ai' && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>Quản lý Nhà cung cấp mô hình ngôn ngữ (LLM)</div>
              
              <div className={styles.card}>
                <div className={styles.formGroup}>
                  <label>Mô hình cốt lõi (LLM Provider)</label>
                  <div className={styles.radioGroup}>
                    <div 
                      className={`${styles.radioLabel} ${llmProvider === 'gemini' ? styles.selected : ''}`}
                      onClick={() => setLlmProvider('gemini')}
                    >
                      <input 
                        type="radio" 
                        checked={llmProvider === 'gemini'} 
                        onChange={() => {}} 
                      />
                      <div>
                        <span className={styles.radioTitle}>Google Gemini API</span>
                        <span className={styles.radioDesc}>Sử dụng API trực tiếp từ Next.js edge</span>
                      </div>
                    </div>

                    <div 
                      className={`${styles.radioLabel} ${llmProvider === 'ollama' ? styles.selected : ''}`}
                      onClick={() => setLlmProvider('ollama')}
                    >
                      <input 
                        type="radio" 
                        checked={llmProvider === 'ollama'} 
                        onChange={() => {}} 
                      />
                      <div>
                        <span className={styles.radioTitle}>Ollama Cloud / Local</span>
                        <span className={styles.radioDesc}>Hỗ trợ server local hoặc Ollama Cloud công cộng</span>
                      </div>
                    </div>
                  </div>
                </div>

                {llmProvider === 'ollama' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem' }}>
                    <div className={styles.formGroup}>
                      <label>Ollama Base URL</label>
                      <input 
                        type="text" 
                        value={ollamaUrl} 
                        onChange={(e) => setOllamaUrl(e.target.value)} 
                        className={styles.input} 
                        placeholder="http://localhost:11434/api/chat"
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label>Ollama Cloud API Key (Tùy chọn)</label>
                      <input 
                        type="password" 
                        value={ollamaApiKey} 
                        onChange={(e) => setOllamaApiKey(e.target.value)} 
                        className={styles.input} 
                        placeholder="Nhập API Key nếu dùng các dịch vụ Cloud"
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div className={styles.formGroup}>
                        <label>Model Chat Xổ Số</label>
                        <input 
                          type="text" 
                          value={ollamaChatModel} 
                          onChange={(e) => setOllamaChatModel(e.target.value)} 
                          className={styles.input} 
                        />
                      </div>
                      <div className={styles.formGroup}>
                        <label>Model Sáng tác Lyrics</label>
                        <input 
                          type="text" 
                          value={ollamaLyricsModel} 
                          onChange={(e) => setOllamaLyricsModel(e.target.value)} 
                          className={styles.input} 
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button 
                  className={styles.btnPrimary} 
                  onClick={handleSaveAISettings} 
                  disabled={isSaving}
                  style={{ alignSelf: 'flex-end', marginTop: '0.5rem' }}
                >
                  {isSaving ? <Loader2 size={14} className="spin" /> : <Check size={14} />} Lưu cấu hình AI
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CLOUDFLARE R2 SYNC */}
          {activeTab === 'r2' && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>Đồng bộ hóa Cloudflare R2 Cloud Storage</div>
              
              <div className={styles.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: '500' }}>Trạng thái đồng bộ R2</label>
                  {isCheckingR2 ? (
                    <span className={styles.badge} style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>Đang kiểm tra...</span>
                  ) : r2Config?.enabled ? (
                    <span className={`${styles.badge} ${styles.badgeSuccess}`}>Đã kích hoạt</span>
                  ) : (
                    <span className={`${styles.badge} ${styles.badgeWarning}`}>Chưa cấu hình R2</span>
                  )}
                </div>

                <table className={styles.statusTable}>
                  <tbody>
                    <tr>
                      <td>Kết nối R2:</td>
                      <td>
                        {r2Config?.enabled ? (
                          <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span className={styles.statusDot} style={{ backgroundColor: '#10b981' }}></span> Hợp lệ
                          </span>
                        ) : (
                          <span style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span className={styles.statusDot} style={{ backgroundColor: '#ef4444' }}></span> Tắt (Thiếu biến môi trường)
                          </span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>Cài đặt boto3:</td>
                      <td>
                        {r2Config?.has_boto3 ? (
                          <span style={{ color: '#10b981' }}>Đã cài đặt</span>
                        ) : (
                          <span style={{ color: '#ef4444' }}>Chưa cài đặt (pip install boto3)</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>Account ID:</td>
                      <td><code>{r2Config?.account_id || 'N/A'}</code></td>
                    </tr>
                    <tr>
                      <td>Bucket Name:</td>
                      <td><code>{r2Config?.bucket_name || 'N/A'}</code></td>
                    </tr>
                  </tbody>
                </table>

                <div className={styles.infoBox} style={{ backgroundColor: 'rgba(245,158,11,0.03)', border: '1px solid rgba(245,158,11,0.1)', color: '#fbbf24' }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>Dữ liệu xổ số CSV và các file weights của AI models được đồng bộ thời gian thực thông qua background watcher thread khi có thay đổi. Hãy đảm bảo bạn đã cung cấp đúng các biến môi trường R2 ở tệp config.</span>
                </div>

                <button 
                  className={styles.btnSecondary} 
                  onClick={fetchSettingsAndR2} 
                  disabled={isCheckingR2}
                  style={{ alignSelf: 'flex-start' }}
                >
                  <RefreshCw size={14} className={isCheckingR2 ? "spin" : ""} /> Kiểm tra kết nối
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: SCRAPER & RETRAIN CONTROLS */}
          {activeTab === 'data' && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>Kích hoạt Quy trình huấn luyện & Cào dữ liệu</div>
              
              <div className={styles.card}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.825rem', fontWeight: '600', color: '#e5e7eb' }}>Cào dữ liệu lịch sử và nạp R2</label>
                  <span style={{ fontSize: '0.72rem', color: '#9ca3af' }}>Lấy dữ liệu cũ từ các nguồn Minh Chính/Minh Ngọc, lưu và đồng bộ trực tiếp lên Cloud R2.</span>
                  
                  <div className={styles.actionGrid} style={{ marginTop: '0.5rem' }}>
                    <select 
                      value={selectedGame}
                      onChange={(e) => setSelectedGame(e.target.value)}
                      className={styles.select}
                    >
                      <option value="max3d">Max 3D</option>
                      <option value="max3dpro">Max 3D Pro</option>
                      <option value="mega645">Mega 6/45</option>
                      <option value="power655">Power 6/55</option>
                      <option value="keno">Keno</option>
                    </select>

                    <button 
                      className={styles.btnPrimary} 
                      onClick={handleTriggerScrape}
                      disabled={isScraping || isUpdating}
                    >
                      {isScraping ? <Loader2 size={14} className="spin" /> : <Play size={12} />} Chạy cào
                    </button>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.825rem', fontWeight: '600', color: '#e5e7eb' }}>Tự động cập nhật toàn phần (Auto Update Pipeline)</label>
                  <span style={{ fontSize: '0.72rem', color: '#9ca3af' }}>Cào kết quả của ngày hôm nay cho mọi loại xổ số và tự động huấn luyện lại toàn bộ mô hình (XGBoost, LSTM, Markov, v.v.).</span>
                  
                  <button 
                    className={styles.btnSecondary} 
                    onClick={handleTriggerAutoUpdate}
                    disabled={isScraping || isUpdating}
                    style={{ alignSelf: 'flex-start', marginTop: '0.5rem', borderColor: '#10b981', color: '#34d399', backgroundColor: 'rgba(16,185,129,0.03)' }}
                  >
                    {isUpdating ? <Loader2 size={14} className="spin" /> : <RefreshCw size={12} />} Thực thi Auto-Update
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Status Message Area */}
          {statusMsg && (
            <div style={{
              marginTop: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              fontSize: '0.8rem',
              background: statusMsg.startsWith('❌') ? 'rgba(239,68,68,0.1)' : 'rgba(99,102,241,0.1)',
              color: statusMsg.startsWith('❌') ? '#f87171' : '#a5b4fc',
              whiteSpace: 'pre-wrap',
              lineHeight: '1.5'
            }}>
              {statusMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <button className={styles.btnSecondary} onClick={onClose} disabled={isSaving || isUpdating || isScraping}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
