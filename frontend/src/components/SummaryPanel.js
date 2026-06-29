'use client';

import { useState, useEffect } from 'react';

export default function SummaryPanel({ username, selectedFiles = [], analysisTrigger = 0, summary = null, setSummary }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTopicIndex, setActiveTopicIndex] = useState(0);

  const fetchSummary = async () => {
    if (!username) return;
    setLoading(true);
    setError('');
    setSummary(null);

    try {
      const response = await fetch('http://localhost:8000/api/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          username,
          files: selectedFiles
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to extract study guide.');
      }

      const data = await response.json();
      setSummary(data.summary);
    } catch (err) {
      setError(err.message || 'Error processing summaries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (analysisTrigger > 0 && !summary) {
      fetchSummary();
    }
  }, [analysisTrigger, summary]);

  if (analysisTrigger === 0) {
    return (
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '220px', textAlign: 'center', padding: '2rem' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>⚡</div>
        <h3 style={{ marginBottom: '0.5rem' }}>Ready to Analyze</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '400px' }}>
          Select one or more documents from the list above, then click the <strong>Start Analysis</strong> button to generate key concepts and study notes.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', textAlign: 'center' }}>
        <span className="spinner" style={{ width: '40px', height: '40px', borderThickness: '4px', marginBottom: '1.5rem' }}></span>
        <h3 style={{ marginBottom: '0.5rem' }}>Analyzing Documents...</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '300px' }}>
          Our AI agent is extracting core learning concepts, definitions, and major points. This may take a minute.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
        <h3 style={{ color: '#f87171', marginBottom: '0.75rem' }}>Summary Extraction Failed</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem', maxWidth: '400px', margin: '0 auto 1.5rem auto' }}>
          {error}
        </p>
        <button className="btn btn-secondary" onClick={fetchSummary}>
          🔄 Retry Analysis
        </button>
      </div>
    );
  }

  if (!summary || !summary.summary_topics || summary.summary_topics.length === 0) {
    return null;
  }

  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.5s ease-out' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.4rem' }}>
          📚 Key Concepts & Takeaways
        </h2>
        <button 
          onClick={fetchSummary}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--primary)',
            fontSize: '0.85rem',
            fontWeight: '600',
            cursor: 'pointer'
          }}
        >
          🔄 Re-analyze
        </button>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', minHeight: '350px' }}>
        {/* Left Side: Topic Tabs */}
        <div style={{
          flex: '1',
          minWidth: '220px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          borderRight: '1px solid var(--border-color)',
          paddingRight: '1rem'
        }}>
          <div style={{ fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
            Extracted Topics
          </div>
          {summary.summary_topics.map((t, idx) => (
            <button
              key={idx}
              onClick={() => setActiveTopicIndex(idx)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '0.85rem 1rem',
                borderRadius: '8px',
                background: activeTopicIndex === idx ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                border: '1px solid',
                borderColor: activeTopicIndex === idx ? 'var(--border-color-active)' : 'transparent',
                color: activeTopicIndex === idx ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontWeight: activeTopicIndex === idx ? '600' : '500',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                fontSize: '0.88rem',
              }}
            >
              {t.topic}
            </button>
          ))}
        </div>

        {/* Right Side: Active Topic Points */}
        <div style={{ flex: '2', minWidth: '300px' }}>
          {summary.summary_topics[activeTopicIndex] && (
            <div style={{ animation: 'fadeIn 0.3s ease-out' }}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', color: 'var(--primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                {summary.summary_topics[activeTopicIndex].topic}
              </h3>
              <ul style={{ 
                listStyleType: 'none', 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '1rem',
                paddingLeft: '0'
              }}>
                {summary.summary_topics[activeTopicIndex].points.map((pt, pIdx) => (
                  <li 
                    key={pIdx} 
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      alignItems: 'flex-start',
                      fontSize: '0.92rem',
                      lineHeight: '1.5',
                      color: 'var(--text-primary)',
                      background: 'rgba(15, 23, 42, 0.02)',
                      border: '1px solid var(--border-color)',
                      padding: '0.75rem 1rem',
                      borderRadius: '8px'
                    }}
                  >
                    <span style={{ color: 'var(--secondary)', fontWeight: 'bold', fontSize: '1rem' }}>✦</span>
                    <div>{pt}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
