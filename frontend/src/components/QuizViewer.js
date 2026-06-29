'use client';

import { useState } from 'react';

export default function QuizViewer({ quiz, initialAnswers = {}, initialShowResults = false, onReset, onQuizFinished }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState(initialAnswers);
  const [checkedQuestions, setCheckedQuestions] = useState(() => {
    if (initialShowResults && quiz && quiz.questions) {
      const checked = {};
      quiz.questions.forEach(q => {
        checked[q.id] = true;
      });
      return checked;
    }
    return {};
  });
  const [showResults, setShowResults] = useState(initialShowResults);
  const [fitbInput, setFitbInput] = useState('');

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return null;
  }

  const questions = quiz.questions;
  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;

  const handleSelectOption = (option) => {
    if (checkedQuestions[currentQuestion.id]) return;
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: option
    }));
  };

  const handleFitbSubmit = (e) => {
    e.preventDefault();
    if (checkedQuestions[currentQuestion.id] || !fitbInput.trim()) return;
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: fitbInput.trim()
    }));
    handleCheckAnswer();
  };

  const handleCheckAnswer = () => {
    setCheckedQuestions(prev => ({
      ...prev,
      [currentQuestion.id]: true
    }));
  };

  const handleNext = () => {
    if (currentIndex + 1 < totalQuestions) {
      setCurrentIndex(prev => prev + 1);
      // Reset input for fill in the blank
      const nextQ = questions[currentIndex + 1];
      setFitbInput(answers[nextQ.id] || '');
    } else {
      setShowResults(true);
      if (onQuizFinished) {
        // Calculate score
        let correct = 0;
        questions.forEach(q => {
          if (isCorrect(q)) correct++;
        });
        onQuizFinished(answers, correct, totalQuestions);
      }
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      const prevQ = questions[currentIndex - 1];
      if (prevQ.type === 'Fill-in-the-blank') {
        setFitbInput(answers[prevQ.id] || '');
      }
    }
  };

  const calculateScore = () => {
    let correct = 0;
    questions.forEach(q => {
      if (isCorrect(q)) {
        correct++;
      }
    });
    return correct;
  };

  // Helper clean up for text strip
  const isCorrect = (q) => {
    const ans = answers[q.id] || '';
    const correct = q.correct_answer;
    if (q.type === 'Fill-in-the-blank') {
      return ans.trim().toLowerCase() === correct.trim().toLowerCase();
    }
    return ans === correct;
  };

  const score = calculateScore();
  const percentage = Math.round((score / totalQuestions) * 100);
  const progressPercent = Math.round(((currentIndex) / totalQuestions) * 100);

  const renderQuestionInput = () => {
    const isChecked = checkedQuestions[currentQuestion.id];
    const selectedAnswer = answers[currentQuestion.id];

    if (currentQuestion.type === 'MCQ' || currentQuestion.type === 'True/False') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1.5rem' }}>
          {currentQuestion.options.map((opt, oIdx) => {
            const isSelected = selectedAnswer === opt;
            const isCorrectOption = currentQuestion.correct_answer === opt;
            
            let cardBg = '#ffffff';
            let cardBorder = '1px solid var(--border-color)';
            let checkIcon = null;

            if (isSelected) {
              cardBg = 'rgba(59, 130, 246, 0.1)';
              cardBorder = '1px solid var(--primary)';
            }

            if (isChecked) {
              if (isCorrectOption) {
                cardBg = 'rgba(16, 185, 129, 0.1)';
                cardBorder = '1px solid var(--success)';
                checkIcon = <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>✓ Correct</span>;
              } else if (isSelected) {
                cardBg = 'rgba(239, 68, 68, 0.1)';
                cardBorder = '1px solid var(--error)';
                checkIcon = <span style={{ color: 'var(--error)', fontWeight: 'bold' }}>✗ Incorrect</span>;
              }
            }

            return (
              <div
                key={oIdx}
                onClick={() => handleSelectOption(opt)}
                style={{
                  background: cardBg,
                  border: cardBorder,
                  borderRadius: '10px',
                  padding: '1rem 1.25rem',
                  cursor: isChecked ? 'default' : 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transition: 'all 0.2s ease',
                  fontWeight: isSelected ? '600' : '500',
                }}
              >
                <span>{opt}</span>
                {checkIcon}
              </div>
            );
          })}
        </div>
      );
    }

    if (currentQuestion.type === 'Fill-in-the-blank') {
      const isChecked = checkedQuestions[currentQuestion.id];
      const isRight = isCorrect(currentQuestion);

      return (
        <div style={{ marginTop: '1.5rem' }}>
          {!isChecked ? (
            <form onSubmit={handleFitbSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                value={fitbInput}
                onChange={(e) => setFitbInput(e.target.value)}
                placeholder="Type your answer here..."
                style={{ flex: 1 }}
                required
              />
              <button className="btn btn-primary" type="submit">
                Submit Answer
              </button>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                background: isRight ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${isRight ? 'var(--success)' : 'var(--error)'}`,
                padding: '1rem',
                borderRadius: '8px',
                fontSize: '0.9rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <strong>Your Answer:</strong>
                  <span style={{ color: isRight ? 'var(--success)' : 'var(--error)', fontWeight: 'bold' }}>
                    {isRight ? '✓ Correct' : '✗ Incorrect'}
                  </span>
                </div>
                <div>"{selectedAnswer}"</div>
                
                {!isRight && (
                  <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem' }}>
                    <strong>Correct Answer:</strong>
                    <div style={{ color: 'var(--success)', fontWeight: '600' }}>"{currentQuestion.correct_answer}"</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  if (showResults) {
    return (
      <div className="glass-card" style={{ animation: 'fadeIn 0.5s ease-out' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🎓</div>
          <h2 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>Quiz Completed!</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Review your performance metrics below</p>
          
          {/* Score Circle */}
          <div style={{
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            background: 'radial-gradient(var(--bg-surface-opaque), var(--bg-main))',
            border: '4px solid',
            borderColor: percentage >= 80 ? 'var(--success)' : percentage >= 50 ? 'var(--warning)' : 'var(--error)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '2rem auto 1rem auto',
            boxShadow: `0 0 20px ${percentage >= 80 ? 'var(--success-glow)' : 'rgba(239, 68, 68, 0.1)'}`
          }}>
            <span style={{ fontSize: '1.75rem', fontWeight: '800' }}>{percentage}%</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{score} / {totalQuestions} Correct</span>
          </div>
        </div>

        {/* Question Review List */}
        <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
          Question Breakdown
        </h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2.5rem' }}>
          {questions.map((q, idx) => {
            const isRight = isCorrect(q);
            const userAns = answers[q.id] || '(No Answer)';
            
            return (
              <div 
                key={q.id} 
                style={{
                  background: 'rgba(15, 23, 42, 0.01)',
                  borderLeft: `3px solid ${isRight ? 'var(--success)' : 'var(--error)'}`,
                  padding: '1rem 1.25rem',
                  borderRadius: '0 8px 8px 0',
                  fontSize: '0.9rem',
                  borderTop: '1px solid var(--border-color)',
                  borderRight: '1px solid var(--border-color)',
                  borderBottom: '1px solid var(--border-color)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: '700' }}>Question {idx + 1} ({q.type})</span>
                  <span style={{ color: isRight ? 'var(--success)' : 'var(--error)', fontWeight: 'bold' }}>
                    {isRight ? '✓ Correct' : '✗ Incorrect'}
                  </span>
                </div>
                <div style={{ marginBottom: '0.75rem' }}>{q.question_text}</div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: 'rgba(15, 23, 42, 0.03)', padding: '0.65rem 0.85rem', borderRadius: '6px', marginBottom: '0.75rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>YOUR ANSWER</span>
                    <span style={{ color: isRight ? 'var(--success)' : 'var(--error)', fontWeight: '500' }}>{userAns}</span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>CORRECT ANSWER</span>
                    <span style={{ color: 'var(--success)', fontWeight: '500' }}>{q.correct_answer}</span>
                  </div>
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'rgba(15, 23, 42, 0.02)', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  💡 <strong>Explanation:</strong> {q.explanation}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button 
            className="btn btn-secondary" 
            onClick={() => {
              setCurrentIndex(0);
              setAnswers({});
              setCheckedQuestions({});
              setShowResults(false);
              setFitbInput('');
            }}
            style={{ flex: 1 }}
          >
            🔄 Retake Quiz
          </button>
          <button 
            className="btn btn-primary" 
            onClick={onReset}
            style={{ flex: 1 }}
          >
            {initialShowResults ? '📂 Exit Review' : '📂 Upload New Files'}
          </button>
        </div>
      </div>
    );
  }

  const selectedAnswer = answers[currentQuestion.id];
  const isChecked = checkedQuestions[currentQuestion.id];
  const isRight = isCorrect(currentQuestion);

  return (
    <div className="glass-card" style={{ animation: 'fadeIn 0.5s ease-out' }}>
      {/* Quiz Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
          Practice Quiz • Question {currentIndex + 1} of {totalQuestions}
        </span>
        <span style={{
          fontSize: '0.75rem',
          background: 'rgba(139, 92, 246, 0.1)',
          color: 'var(--secondary)',
          padding: '0.2rem 0.6rem',
          borderRadius: '4px',
          fontWeight: '600'
        }}>
          {currentQuestion.type}
        </span>
      </div>

      {/* Progress Bar */}
      <div style={{ width: '100%', height: '4px', background: 'rgba(15, 23, 42, 0.05)', borderRadius: '2px', marginBottom: '2rem', overflow: 'hidden' }}>
        <div style={{
          width: `${progressPercent}%`,
          height: '100%',
          background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
          transition: 'width 0.3s ease'
        }}></div>
      </div>

      {/* Question Text */}
      <h3 style={{ fontSize: '1.2rem', fontWeight: '600', lineHeight: '1.5', marginBottom: '1rem' }}>
        {currentQuestion.question_text}
      </h3>

      {/* Question Inputs */}
      {renderQuestionInput()}

      {/* Immediate Explanation feedback */}
      {isChecked && (
        <div style={{
          marginTop: '1.5rem',
          background: 'rgba(15, 23, 42, 0.02)',
          border: '1px solid var(--border-color)',
          padding: '1rem 1.25rem',
          borderRadius: '10px',
          animation: 'fadeIn 0.3s ease-out',
          fontSize: '0.88rem'
        }}>
          <strong style={{ color: 'var(--primary)', display: 'block', marginBottom: '0.25rem' }}>
            💡 Learning Concept
          </strong>
          <span style={{ color: 'var(--text-secondary)' }}>
            {currentQuestion.explanation}
          </span>
        </div>
      )}

      {/* Navigation Footer */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: '2rem',
        borderTop: '1px solid var(--border-color)',
        paddingTop: '1.25rem'
      }}>
        <button
          className="btn btn-secondary"
          onClick={handlePrev}
          disabled={currentIndex === 0}
          style={{ padding: '0.6rem 1.2rem', fontSize: '0.88rem' }}
        >
          ← Back
        </button>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {(currentQuestion.type !== 'Fill-in-the-blank' && !isChecked) && (
            <button
              className="btn btn-secondary"
              onClick={handleCheckAnswer}
              disabled={!selectedAnswer}
              style={{ padding: '0.6rem 1.2rem', fontSize: '0.88rem' }}
            >
              Check Answer
            </button>
          )}

          {(isChecked || (currentQuestion.type === 'Fill-in-the-blank' && selectedAnswer)) && (
            <button
              className="btn btn-primary"
              onClick={handleNext}
              style={{ padding: '0.6rem 1.2rem', fontSize: '0.88rem' }}
            >
              {currentIndex + 1 === totalQuestions ? 'Finish Quiz →' : 'Next Question →'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
