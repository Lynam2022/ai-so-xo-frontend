"use client";
import React, { useState } from 'react';
import styles from './AuthModal.module.css';
import { User } from '../types/auth';

interface AuthModalProps {
  onLogin: (user: User) => void;
}

export default function AuthModal({ onLogin }: AuthModalProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ thông tin');
      return;
    }

    // Mock Authentication Logic
    // In a real app, this would be an API call
    if (isLogin) {
      if (username === 'admin' && password === 'admin') {
        onLogin({ id: '1', username: 'admin', role: 'admin' });
      } else if (username && password) {
        onLogin({ id: Date.now().toString(), username, role: 'user' });
      } else {
        setError('Sai tên đăng nhập hoặc mật khẩu');
      }
    } else {
      // Register
      const role = username === 'admin' ? 'admin' : 'user';
      onLogin({ id: Date.now().toString(), username, role });
    }
  };

  return (
    <div className={`${styles.overlay} fadeIn`}>
      <div className={styles.authBox}>
        <div className={styles.logo}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
          </svg>
          AI Predictor
        </div>
        
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <label>Tên đăng nhập</label>
            <input 
              type="text" 
              className={styles.input}
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập..."
            />
          </div>
          <div className={styles.inputGroup}>
            <label>Mật khẩu</label>
            <input 
              type="password" 
              className={styles.input}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu..."
            />
          </div>
          
          {error && <div className={styles.error}>{error}</div>}
          
          <button type="submit" className={styles.submitBtn}>
            {isLogin ? 'Đăng nhập' : 'Đăng ký'}
          </button>
        </form>

        <div className={styles.toggleText}>
          {isLogin ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'} 
          <button type="button" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? 'Đăng ký ngay' : 'Đăng nhập'}
          </button>
        </div>
        <div style={{ marginTop: '1.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          Tip: Đăng nhập với <b>admin / admin</b> để test quyền quản trị viên (hiện nút Upload).
        </div>
      </div>
    </div>
  );
}
