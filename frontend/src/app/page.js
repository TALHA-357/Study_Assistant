'use client';

import { useState, useEffect } from 'react';
import LoginPage from '../components/LoginPage';
import FileUploader from '../components/FileUploader';
import SummaryPanel from '../components/SummaryPanel';
import QuizGenerator from '../components/QuizGenerator';
import QuizViewer from '../components/QuizViewer';

export default function Home() {
  const [username, setUsername] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [allFiles, setAllFiles] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [analysisTrigger, setAnalysisTrigger] = useState(0);
  const [summaryData, setSummaryData] = useState(null);
  const [quizData, setQuizData] = useState(null);
  const [attemptsList, setAttemptsList] = useState([]);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [docsError, setDocsError] = useState('');
  const [activeTab, setActiveTab] = useState('library'); // Tab routing: 'library', 'study', 'exams'

  // Check login state on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('study_rag_username');
    if (storedUser) {
      setUsername(storedUser);
    }
    setIsInitializing(false);
  }, []);

  // Fetch user document library history
  const fetchUserDocs = async (user) => {
    if (!user) return;
    setIsLoadingDocs(true);
    setDocsError('');
    try {
      const response = await fetch('http://localhost:8000/api/user-documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: user }),
      });
      if (!response.ok) {
        throw new Error('Failed to retrieve user documents.');
      }
      const data = await response.json();
      setAllFiles(data.documents || []);
      
      const allFileNames = (data.documents || []).map(d => d.filename);
      
      // Default to checking everything on empty selection, otherwise filter exists
      if (selectedFiles.length === 0) {
        setSelectedFiles(allFileNames);
      } else {
        setSelectedFiles(prev => prev.filter(f => allFileNames.includes(f)));
      }
    } catch (err) {
      setDocsError(err.message || 'Error loading library documents.');
    } finally {
      setIsLoadingDocs(false);
    }
  };

  // Fetch past attempted tests
  const fetchUserAttempts = async (user) => {
    if (!user) return;
    try {
      const response = await fetch('http://localhost:8000/api/user-attempts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: user }),
      });
      if (response.ok) {
        const data = await response.json();
        setAttemptsList(data.attempts || []);
      }
    } catch (err) {
      console.error("Error loading user attempts:", err);
    }
  };

  // Post new attempted test results
  const handleQuizFinished = async (answers, score, totalQuestions) => {
    if (!username || !quizData) return;
    try {
      const response = await fetch('http://localhost:8000/api/save-attempted-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          quiz: quizData,
          answers,
          score,
          total_questions: totalQuestions
        }),
      });
      if (response.ok) {
        fetchUserAttempts(username);
      }
    } catch (err) {
      console.error("Error saving attempted quiz:", err);
    }
  };

  useEffect(() => {
    if (username) {
      fetchUserDocs(username);
      fetchUserAttempts(username);
    }
  }, [username]);

  const handleLoginSuccess = (loggedInUser) => {
    localStorage.setItem('study_rag_username', loggedInUser);
    setUsername(loggedInUser);
    setAnalysisTrigger(0);
    setQuizData(null);
    setAttemptsList([]);
    setSelectedAttempt(null);
    setSelectedFiles([]);
    setActiveTab('library');
  };

  const handleLogout = () => {
    localStorage.removeItem('study_rag_username');
    setUsername(null);
    setAllFiles([]);
    setSelectedFiles([]);
    setAnalysisTrigger(0);
    setSummaryData(null);
    setQuizData(null);
    setAttemptsList([]);
    setSelectedAttempt(null);
  };

  // Called when uploader successfully finishes indexing new files
  const handleUploadSuccess = () => {
    fetchUserDocs(username);
  };

  const handleDeleteDoc = async (filename) => {
    try {
      const response = await fetch('http://localhost:8000/api/delete-document', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, filename }),
      });
      
      if (!response.ok) {
        const errorText = await response.json();
        throw new Error(errorText.detail || 'Failed to delete the document.');
      }
      
      await fetchUserDocs(username);
    } catch (err) {
      console.error(err.message || 'Error deleting the document.');
    }
  };

  const handleDeleteAttempt = async (attemptId) => {
    try {
      const response = await fetch('http://localhost:8000/api/delete-attempt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, attempt_id: attemptId }),
      });
      
      if (!response.ok) {
        const errorText = await response.json();
        throw new Error(errorText.detail || 'Failed to delete the test attempt.');
      }
      
      if (selectedAttempt && selectedAttempt.id === attemptId) {
        setSelectedAttempt(null);
        setQuizData(null);
      }
      
      await fetchUserAttempts(username);
    } catch (err) {
      console.error(err.message || 'Error deleting the test attempt.');
    }
  };

  const selectAll = () => {
    setSelectedFiles(allFiles.map(f => f.filename));
  };

  const deselectAll = () => {
    setSelectedFiles([]);
  };

  const handleStartAnalysis = () => {
    setSummaryData(null); // Clear previous summary so it starts fresh
    setAnalysisTrigger(prev => prev + 1);
    setQuizData(null); // Reset quiz for fresh start
    setSelectedAttempt(null); // Reset selected history review mode
    setActiveTab('study'); // Auto route user to Study Guide tab
  };

  if (isInitializing) {
    return (
      <div className="container text-center" style={{ padding: '6rem 1.5rem' }}>
        <span className="spinner" style={{ margin: '0 auto 1.5rem auto' }}></span>
        <h3 style={{ fontWeight: '600' }}>Loading Profile...</h3>
      </div>
    );
  }

  if (!username) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Get first letter of username for avatar
  const avatarLetter = username ? username.charAt(0).toUpperCase() : 'U';

  return (
    <div className="saas-container">
      
      {/* SaaS Left Sidebar Navigation */}
      <aside className="saas-sidebar">
        <div>
          {/* Logo Brand */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '2rem', paddingLeft: '0.5rem' }}>
            <div className="logo-bulb">💡</div>
            <strong style={{ fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.02em' }}>
              StudyRAG <span style={{ color: 'var(--primary)', fontSize: '0.8rem', verticalAlign: 'super' }}>SaaS</span>
            </strong>
          </div>

          {/* User Profile Card */}
          <div className="saas-profile-card">
            <div className="saas-profile-avatar">{avatarLetter}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {username}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: 'var(--success)', fontWeight: '600' }}>
                <span style={{ width: '6px', height: '6px', backgroundColor: 'var(--success)', borderRadius: '50%' }}></span>
                Online Profile
              </div>
            </div>
          </div>

          {/* Sidebar Menu List */}
          <nav className="saas-nav-list">
            <button 
              className={`saas-nav-item ${activeTab === 'library' ? 'active' : ''}`}
              onClick={() => {
                setSelectedAttempt(null);
                setActiveTab('library');
              }}
            >
              <span>📂</span> Document Library
            </button>
            <button 
              className={`saas-nav-item ${activeTab === 'study' ? 'active' : ''}`}
              onClick={() => {
                setSelectedAttempt(null);
                setActiveTab('study');
              }}
            >
              <span>📚</span> Study Concept Guide
            </button>
            <button 
              className={`saas-nav-item ${activeTab === 'exams' && !selectedAttempt ? 'active' : ''}`}
              onClick={() => {
                setSelectedAttempt(null);
                setQuizData(null);
                setActiveTab('exams');
              }}
            >
              <span>📝</span> Practice Exams
            </button>
          </nav>

          {/* Attempted Tests Section */}
          <div style={{ marginTop: '2rem', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <span style={{ fontSize: '0.74rem', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.65rem', paddingLeft: '0.5rem' }}>
              Attempted Tests ({attemptsList.length})
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', overflowY: 'auto', flex: 1, paddingRight: '0.2rem', maxHeight: '200px' }}>
              {attemptsList.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', paddingLeft: '0.5rem', fontStyle: 'italic' }}>
                  No past attempts.
                </div>
              ) : (
                attemptsList.map((att) => {
                  const isSelected = selectedAttempt && selectedAttempt.id === att.id;
                  return (
                    <div
                      key={att.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.25rem',
                        width: '100%'
                      }}
                    >
                      <button
                        onClick={() => {
                          setSelectedAttempt(att);
                          setQuizData(att.quiz);
                          setAnalysisTrigger(1); // Enable workspace exams pane
                          setActiveTab('exams'); // Switch to exams tab to show viewer
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '0.45rem 0.65rem',
                          background: isSelected ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                          border: '1px solid',
                          borderColor: isSelected ? 'var(--border-color-active)' : 'transparent',
                          borderRadius: '6px',
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                          fontSize: '0.8rem',
                          fontWeight: isSelected ? '600' : '500',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          transition: 'all 0.15s ease',
                          flex: 1,
                          minWidth: 0
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '110px' }}>
                          📝 {att.timestamp}
                        </span>
                        <span style={{ 
                          fontSize: '0.72rem', 
                          color: att.score / att.total_questions >= 0.8 ? 'var(--success)' : att.score / att.total_questions >= 0.5 ? 'var(--warning)' : 'var(--error)',
                          fontWeight: 'bold' 
                        }}>
                          {att.score}/{att.total_questions}
                        </span>
                      </button>
                      <button
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          await handleDeleteAttempt(att.id);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          fontSize: '0.9rem',
                          padding: '0.3rem',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.2s ease',
                        }}
                        title="Delete attempt"
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'var(--error-glow)';
                          e.currentTarget.style.color = 'var(--error)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'none';
                          e.currentTarget.style.color = 'var(--text-muted)';
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Footer Info & Log Out */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
            Exam Prep Agentic AI v1.2
          </div>
          <button 
            className="btn btn-secondary" 
            onClick={handleLogout}
            style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '0.5rem', padding: '0.65rem' }}
          >
            <span>🔒</span> Log Out
          </button>
        </div>
      </aside>

      {/* Main SaaS Content Pane */}
      <main className="saas-main-content">
        
        {/* Scrollable body content viewport */}
        <div className="saas-workspace-pane">
          
          {/* TAB 1: Document Library (History & Uploads) */}
          {activeTab === 'library' && (
            <div style={{ animation: 'fadeIn 0.4s ease-out' }}>
              <div style={{ marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '0.25rem' }}>My Library Manager</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                  Upload study documents and select what you want to study.
                </p>
              </div>

              <div className="grid-cols-2" style={{ gridTemplateColumns: '0.9fr 1.1fr', gap: '2.5rem', alignItems: 'start' }}>
                {/* Drag and drop uploader */}
                <FileUploader username={username} onUploadSuccess={handleUploadSuccess} />

                {/* Library Listing */}
                <div className="glass-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1.15rem', marginBottom: 0 }}>Uploaded Materials</h3>
                    <span style={{ fontSize: '0.75rem', background: 'rgba(15, 23, 42, 0.05)', padding: '0.2rem 0.5rem', borderRadius: '12px', fontWeight: '600' }}>
                      {allFiles.length} documents
                    </span>
                  </div>

                  {isLoadingDocs ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '2rem 0', justifyContent: 'center' }}>
                      <span className="spinner" style={{ width: '20px', height: '20px' }}></span>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Querying catalog records...</span>
                    </div>
                  ) : docsError ? (
                    <div style={{ color: 'var(--error)', fontSize: '0.9rem', padding: '1rem 0', textAlign: 'center' }}>
                      ⚠️ {docsError}
                    </div>
                  ) : allFiles.length === 0 ? (
                    <div style={{ 
                      border: '2px dashed var(--border-color)', 
                      borderRadius: '12px', 
                      padding: '3rem 1.5rem', 
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.9rem' 
                    }}>
                      <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📂</div>
                      No documents uploaded yet.<br />Drag & drop your files in the left card to fill your library!
                    </div>
                  ) : (
                    <div>
                      {/* Selection Helpers */}
                      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
                        <button 
                          onClick={selectAll} 
                          style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer', textDecoration: 'underline' }}
                        >
                          Select All
                        </button>
                        <button 
                          onClick={deselectAll} 
                          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: '600', cursor: 'pointer', textDecoration: 'underline' }}
                        >
                          Deselect All
                        </button>
                      </div>

                      {/* Checklist */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.5rem', maxHeight: '350px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                        {allFiles.map((doc, idx) => {
                          const isChecked = selectedFiles.includes(doc.filename);
                          const fileExt = doc.filename.split('.').pop().toLowerCase();
                          const fileIcon = fileExt === 'pdf' ? '📕' : ['docx', 'doc'].includes(fileExt) ? '📘' : ['pptx', 'ppt'].includes(fileExt) ? '📙' : '📄';
                          
                          return (
                            <label 
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                background: isChecked ? 'rgba(37, 99, 235, 0.04)' : 'rgba(15, 23, 42, 0.02)',
                                border: '1px solid',
                                borderColor: isChecked ? 'var(--border-color-active)' : 'var(--border-color)',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                fontSize: '0.85rem',
                                transition: 'all 0.2s ease',
                                userSelect: 'none'
                              }}
                            >
                              <input 
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  if (isChecked) {
                                    setSelectedFiles(prev => prev.filter(f => f !== doc.filename));
                                  } else {
                                    setSelectedFiles(prev => [...prev, doc.filename]);
                                  }
                                }}
                                style={{
                                  width: '16px',
                                  height: '16px',
                                  cursor: 'pointer',
                                  accentColor: 'var(--primary)'
                                }}
                              />
                              <span style={{ fontSize: '1.15rem' }}>{fileIcon}</span>
                              <div style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <span style={{ fontWeight: '600', display: 'block', color: isChecked ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                                  {doc.filename}
                                </span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                  {doc.size} • {doc.upload_time}
                                </span>
                              </div>
                              <button
                                onClick={async (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  await handleDeleteDoc(doc.filename);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--error)',
                                  cursor: 'pointer',
                                  fontSize: '1.1rem',
                                  padding: '0.2rem 0.5rem',
                                  borderRadius: '4px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  transition: 'all 0.2s ease',
                                }}
                                title="Delete document"
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.background = 'var(--error-glow)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.background = 'none';
                                }}
                              >
                                🗑️
                              </button>
                            </label>
                          );
                        })}
                      </div>

                      {/* Action trigger */}
                      <button
                        className="btn btn-primary"
                        onClick={handleStartAnalysis}
                        disabled={selectedFiles.length === 0}
                        style={{ width: '100%', padding: '0.85rem' }}
                      >
                        🚀 Start Study Concept Analysis
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Study Guide (Summaries) */}
          {activeTab === 'study' && (
            <div style={{ animation: 'fadeIn 0.4s ease-out' }}>
              <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '0.25rem' }}>Concept Takeaway Guide</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                    View extracted study guides, definitions, and topics for the selected files.
                  </p>
                </div>
                {analysisTrigger > 0 && selectedFiles.length > 0 && (
                  <button 
                    className="btn btn-secondary"
                    onClick={handleStartAnalysis}
                    style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                  >
                    🔄 Re-analyze Selection
                  </button>
                )}
              </div>

              <SummaryPanel 
                username={username} 
                selectedFiles={selectedFiles}
                analysisTrigger={analysisTrigger}
                summary={summaryData}
                setSummary={setSummaryData}
              />
            </div>
          )}

          {/* TAB 3: Practice Exams (Quizzes) */}
          {activeTab === 'exams' && (
            <div style={{ animation: 'fadeIn 0.4s ease-out' }}>
              <div style={{ marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '0.25rem' }}>Practice Mock Exams</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                  Test your knowledge and receive explanations matching your document materials.
                </p>
              </div>

              {analysisTrigger === 0 ? (
                <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '260px', textAlign: 'center', padding: '2.5rem' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📝</div>
                  <h3 style={{ marginBottom: '0.5rem' }}>Mock Exams Workspace</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', maxWidth: '450px', margin: '0 auto' }}>
                    Quiz generation is locked until you analyze your materials. Go to your <strong>Document Library</strong>, check the files to study, and click <strong>Start Analysis</strong>!
                  </p>
                  <button 
                    className="btn btn-primary" 
                    onClick={() => setActiveTab('library')}
                    style={{ marginTop: '1.5rem' }}
                  >
                    Go to Library
                  </button>
                </div>
              ) : !quizData ? (
                <QuizGenerator 
                  username={username} 
                  selectedFiles={selectedFiles}
                  onQuizGenerated={(data) => setQuizData(data)} 
                />
              ) : (
                <QuizViewer 
                  key={selectedAttempt ? selectedAttempt.id : 'new-quiz'}
                  quiz={quizData} 
                  initialAnswers={selectedAttempt ? selectedAttempt.answers : {}}
                  initialShowResults={selectedAttempt ? true : false}
                  onReset={() => {
                    setQuizData(null);
                    setSelectedAttempt(null);
                  }} 
                  onQuizFinished={selectedAttempt ? null : handleQuizFinished}
                />
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
