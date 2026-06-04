"use client";
import React, { useState, useRef } from 'react';
import styles from './UploadModal.module.css';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: (filename: string, resultMessage: string) => void;
}

export default function UploadModal({ isOpen, onClose, onUploadSuccess }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
      setStatusMsg('');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setStatusMsg('');
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setStatusMsg('⏳ Đang tải lên và xử lý dữ liệu...');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/train', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setStatusMsg(`❌ ${data.error || 'Lỗi không xác định'}`);
        return;
      }

      const xgbAcc = data.details?.xgboost?.val_accuracy ?? 'N/A';
      const rows = data.details?.xgboost?.val_accuracy !== undefined ? '' : '';
      const resultMsg = (
        `✅ Huấn luyện thành công!\n` +
        `📁 File: ${file.name}\n` +
        `📊 XGBoost Accuracy: ${xgbAcc}%\n` +
        `🧠 MLP Loss: ${data.details?.mlp?.final_loss ?? 'N/A'}\n` +
        `Mô hình đã sẵn sàng. Bạn có thể hỏi tôi "dự đoán kỳ tới" để xem kết quả!`
      );

      onUploadSuccess(file.name, resultMsg);
      setFile(null);
      setStatusMsg('');
      onClose();
    } catch {
      setStatusMsg('❌ Không kết nối được Python Backend. Hãy khởi động backend trước.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className={`${styles.overlay} fadeIn`}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3>Tải lên dữ liệu huấn luyện</h3>
          <button className={styles.closeBtn} onClick={onClose}>&times;</button>
        </div>

        <div 
          className={`${styles.dropZone} ${isDragging ? styles.dragActive : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            style={{ display: 'none' }} 
            accept=".csv,.xlsx,.xls,.json"
          />
          <svg className={styles.uploadIcon} width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          <p>Kéo thả tệp vào đây, hoặc click để chọn tệp</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>Hỗ trợ: CSV, Excel, JSON</p>
        </div>

        {file && (
          <div className={styles.selectedFile}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
              <polyline points="13 2 13 9 20 9"></polyline>
            </svg>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {(file.size / 1024).toFixed(1)} KB
            </span>
          </div>
        )}

        {statusMsg && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem',
            borderRadius: '6px',
            fontSize: '0.875rem',
            background: statusMsg.startsWith('❌') ? 'rgba(239,68,68,0.1)' : 'rgba(99,102,241,0.1)',
            color: statusMsg.startsWith('❌') ? 'var(--danger)' : 'var(--text-primary)',
            whiteSpace: 'pre-wrap',
            lineHeight: '1.6'
          }}>
            {statusMsg}
          </div>
        )}
        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose} disabled={isUploading}>
            Hủy
          </button>
          <button 
            className={styles.submitBtn} 
            onClick={handleUpload} 
            disabled={!file || isUploading}
          >
            {isUploading ? 'Đang huấn luyện...' : 'Bắt đầu huấn luyện'}
          </button>
        </div>
      </div>
    </div>
  );
}
