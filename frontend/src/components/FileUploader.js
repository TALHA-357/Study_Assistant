'use client';

import { useState, useRef } from 'react';

export default function FileUploader({ username, onUploadSuccess }) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [files, setFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      validateAndAddFiles(droppedFiles);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFiles = Array.from(e.target.files);
      validateAndAddFiles(selectedFiles);
    }
  };

  const validateAndAddFiles = (fileList) => {
    const allowedExtensions = ['.pdf', '.docx', '.doc', '.pptx', '.ppt'];
    const validFiles = [];
    let invalidFound = false;

    fileList.forEach(file => {
      const name = file.name.toLowerCase();
      const isValid = allowedExtensions.some(ext => name.endsWith(ext));
      if (isValid) {
        // Prevent duplicate files in UI
        if (!files.some(f => f.name === file.name && f.size === file.size)) {
          validFiles.push(file);
        }
      } else {
        invalidFound = true;
      }
    });

    if (invalidFound) {
      setError('Unsupported format detected. Only PDF, DOCX, and PPTX files are allowed.');
    } else {
      setError('');
    }

    setFiles(prev => [...prev, ...validFiles]);
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const triggerInputClick = () => {
    fileInputRef.current.click();
  };

  const getFileIcon = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    if (ext === 'pdf') return '📕';
    if (['docx', 'doc'].includes(ext)) return '📘';
    if (['pptx', 'ppt'].includes(ext)) return '📙';
    return '📄';
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const uploadFiles = async () => {
    if (files.length === 0) return;
    setIsUploading(true);
    setError('');

    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });
    formData.append('username', username);

    try {
      const response = await fetch('http://localhost:8000/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.json();
        throw new Error(errorText.detail || 'Server encountered an error while indexing your documents.');
      }

      const data = await response.json();
      setFiles([]); // Clear local selection
      if (onUploadSuccess) {
        onUploadSuccess(data.files);
      }
    } catch (err) {
      setError(err.message || 'Connection failure. Make sure the backend server is running.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.5s ease-out' }}>
      <h2 style={{ marginBottom: '1.25rem', fontSize: '1.4rem' }}>
        Step 1: Upload Study Materials
      </h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
        Add your lecture notes, PowerPoint slides, or exam syllabi. You can process multiple files together to create a unified study guide.
      </p>

      {/* Drag & Drop Zone */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={triggerInputClick}
        style={{
          border: isDragActive ? '2px dashed var(--primary)' : '2px dashed var(--border-color)',
          borderRadius: '12px',
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          cursor: 'pointer',
          background: isDragActive ? 'rgba(59, 130, 246, 0.05)' : 'rgba(15, 23, 42, 0.02)',
          transition: 'all 0.2s ease',
          marginBottom: '1.5rem',
        }}
      >
        <input 
          type="file" 
          ref={fileInputRef}
          onChange={handleFileChange}
          multiple 
          accept=".pdf,.docx,.doc,.pptx,.ppt"
          style={{ display: 'none' }}
        />
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📤</div>
        <p style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
          Drag & drop your files here or <span style={{ color: 'var(--primary)', textDecoration: 'underline' }}>browse</span>
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Supports PDF, DOCX, and PPTX up to 10MB each
        </p>
      </div>

      {error && (
        <div style={{
          background: 'var(--error-glow)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          color: '#f87171',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          marginBottom: '1rem',
          fontSize: '0.85rem'
        }}>
          ⚠️ {error}
        </div>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontWeight: '600', fontSize: '0.9rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
            Selected Files ({files.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {files.map((file, idx) => (
              <div 
                key={idx} 
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'rgba(15, 23, 42, 0.02)',
                  border: '1px solid var(--border-color)',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.85rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                  <span>{getFileIcon(file.name)}</span>
                  <span style={{ 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    maxWidth: '220px',
                    fontWeight: '500'
                  }}>
                    {file.name}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    ({formatSize(file.size)})
                  </span>
                </div>
                {!isUploading && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); removeFile(idx); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      padding: '0.2rem'
                    }}
                    title="Remove file"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <button 
        className="btn btn-primary" 
        onClick={() => {
          if (files.length === 0) {
            setError('Please browse or drag at least one file to upload.');
            return;
          }
          uploadFiles();
        }} 
        disabled={isUploading}
        style={{ width: '100%', padding: '0.85rem' }}
      >
        {isUploading ? (
          <>
            <span className="spinner" style={{ width: '16px', height: '16px', borderThickness: '2px' }}></span>
            Parsing & Indexing Materials...
          </>
        ) : (
          `Process & Analyze ${files.length > 0 ? `(${files.length} Files)` : ''}`
        )}
      </button>
    </div>
  );
}
