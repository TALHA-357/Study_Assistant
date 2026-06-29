'use client';

import { useState } from 'react';

export default function QuizGenerator({ username, selectedFiles = [], onQuizGenerated }) {
  const [numMcq, setNumMcq] = useState(5);
  const [numFitb, setNumFitb] = useState(3);
  const [numTf, setNumTf] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateQuiz = async () => {
    if (!username) return;
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:8000/api/generate-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          num_mcq: numMcq,
          num_fitb: numFitb,
          num_tf: numTf,
          files: selectedFiles
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to generate practice exam.');
      }

      const data = await response.json();
      onQuizGenerated(data.quiz);
    } catch (err) {
      setError(err.message || 'Error generating practice quiz.');
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = numMcq + numFitb + numTf;

  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.5s ease-out' }}>
      <h2 style={{ marginBottom: '1.25rem', fontSize: '1.4rem' }}>
        Step 2: Customize Practice Quiz
      </h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
        Configure the count and types of exam questions you want the AI agent to generate from your files.
      </p>

      {/* Adjust Counters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
        {/* MCQ */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(15, 23, 42, 0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Multiple Choice (MCQs)</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>4 choices, single correct option</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              onClick={() => setNumMcq(p => Math.max(0, p - 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              -
            </button>
            <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 'bold' }}>{numMcq}</span>
            <button 
              onClick={() => setNumMcq(p => Math.min(15, p + 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              +
            </button>
          </div>
        </div>

        {/* Fill in the blanks */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(15, 23, 42, 0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Fill in the Blanks</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Test retention of definitions</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              onClick={() => setNumFitb(p => Math.max(0, p - 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              -
            </button>
            <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 'bold' }}>{numFitb}</span>
            <button 
              onClick={() => setNumFitb(p => Math.min(15, p + 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              +
            </button>
          </div>
        </div>

        {/* True or False */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(15, 23, 42, 0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>True / False</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Assess conceptual checks</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              onClick={() => setNumTf(p => Math.max(0, p - 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              -
            </button>
            <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 'bold' }}>{numTf}</span>
            <button 
              onClick={() => setNumTf(p => Math.min(15, p + 1))}
              disabled={loading}
              style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(15, 23, 42, 0.05)', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              +
            </button>
          </div>
        </div>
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

      {/* Generation Summary info */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
        <span>Total generated items:</span>
        <span style={{ fontWeight: 'bold', color: 'var(--primary)' }}>{totalQuestions} questions</span>
      </div>

      <button 
        className="btn btn-primary" 
        onClick={generateQuiz} 
        disabled={totalQuestions === 0 || loading}
        style={{ width: '100%', padding: '0.85rem' }}
      >
        {loading ? (
          <>
            <span className="spinner" style={{ width: '16px', height: '16px' }}></span>
            Drafting & Validating Quiz...
          </>
        ) : (
          `Generate AI Practice Test`
        )}
      </button>
    </div>
  );
}
