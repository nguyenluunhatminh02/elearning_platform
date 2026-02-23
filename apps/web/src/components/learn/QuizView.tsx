'use client';

import { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, XCircle, Loader2, RotateCcw } from 'lucide-react';
import { clsx } from 'clsx';
import api from '@/lib/api';
import toast from 'react-hot-toast';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface QuizOption {
  id: string;
  text: string;
}

interface QuizQuestion {
  id: string;
  question: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
  options: QuizOption[];
  explanation?: string;
}

interface QuizData {
  id: string;
  title: string;
  description?: string;
  passingScore: number;
  questions: QuizQuestion[];
}

interface QuizResult {
  score: number;
  totalQuestions: number;
  passed: boolean;
  answers: {
    questionId: string;
    selectedOptionId: string;
    correctOptionId: string;
    isCorrect: boolean;
  }[];
}

interface QuizViewProps {
  lessonId: string;
  courseId: string;
  onComplete: () => void;
}

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function QuizView({ lessonId, courseId, onComplete }: QuizViewProps) {
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);

  /* ── Fetch quiz data ───────────────────────────────────────────────────── */

  const fetchQuiz = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get(`/quizzes/lesson/${lessonId}`);
      setQuiz(data.data ?? data);
    } catch {
      setError('Failed to load quiz');
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    fetchQuiz();
  }, [fetchQuiz]);

  /* ── Select answer ─────────────────────────────────────────────────────── */

  const selectAnswer = (questionId: string, optionId: string) => {
    if (result) return; // locked after submission
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  /* ── Submit quiz ───────────────────────────────────────────────────────── */

  const submit = async () => {
    if (!quiz) return;

    const unanswered = quiz.questions.filter((q) => !answers[q.id]);
    if (unanswered.length > 0) {
      toast.error(`Please answer all questions (${unanswered.length} remaining)`);
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        quizId: quiz.id,
        lessonId,
        courseId,
        answers: Object.entries(answers).map(([questionId, selectedOptionId]) => ({
          questionId,
          selectedOptionId,
        })),
      };
      const { data } = await api.post('/quizzes/submit', payload);
      const quizResult: QuizResult = data.data ?? data;
      setResult(quizResult);

      if (quizResult.passed) {
        toast.success(`You passed! Score: ${quizResult.score}%`);
        onComplete();
      } else {
        toast.error(`Score: ${quizResult.score}%. You need ${quiz.passingScore}% to pass.`);
      }
    } catch {
      toast.error('Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Reset quiz ────────────────────────────────────────────────────────── */

  const reset = () => {
    setAnswers({});
    setResult(null);
  };

  /* ── Loading ───────────────────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center">
        <p className="text-red-300">{error ?? 'Quiz not found'}</p>
        <button onClick={fetchQuiz} className="mt-3 text-sm text-primary-400 hover:underline">
          Retry
        </button>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = quiz.questions.length;
  const allAnswered = answeredCount === totalQuestions;

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-white">{quiz.title}</h2>
        {quiz.description && (
          <p className="mt-1 text-sm text-surface-400">{quiz.description}</p>
        )}
        <div className="mt-3 flex items-center gap-4 text-xs text-surface-500">
          <span>{totalQuestions} questions</span>
          <span>Passing: {quiz.passingScore}%</span>
          {!result && <span>{answeredCount}/{totalQuestions} answered</span>}
        </div>
      </div>

      {/* Result banner */}
      {result && (
        <div
          className={clsx(
            'rounded-xl border p-4',
            result.passed
              ? 'border-secondary-500/30 bg-secondary-500/10'
              : 'border-red-500/30 bg-red-500/10',
          )}
        >
          <div className="flex items-center gap-3">
            {result.passed ? (
              <CheckCircle2 className="h-6 w-6 text-secondary-400" />
            ) : (
              <XCircle className="h-6 w-6 text-red-400" />
            )}
            <div>
              <p className={clsx('font-semibold', result.passed ? 'text-secondary-300' : 'text-red-300')}>
                {result.passed ? 'Congratulations! You passed!' : 'You did not pass'}
              </p>
              <p className="text-sm text-surface-400">
                Score: {result.score}% ({result.answers.filter((a) => a.isCorrect).length}/{result.totalQuestions} correct)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Questions */}
      <div className="space-y-6">
        {quiz.questions.map((question, idx) => {
          const selectedId = answers[question.id];
          const resultAnswer = result?.answers.find((a) => a.questionId === question.id);

          return (
            <div
              key={question.id}
              className="rounded-xl border border-surface-700 bg-surface-800/50 p-5"
            >
              <p className="text-sm font-medium text-surface-200">
                <span className="mr-2 text-primary-400">{idx + 1}.</span>
                {question.question}
              </p>

              <div className="mt-4 space-y-2">
                {question.options.map((option) => {
                  const isSelected = selectedId === option.id;
                  const isCorrect = resultAnswer?.correctOptionId === option.id;
                  const isWrong = resultAnswer && isSelected && !resultAnswer.isCorrect;

                  return (
                    <button
                      key={option.id}
                      onClick={() => selectAnswer(question.id, option.id)}
                      disabled={!!result}
                      className={clsx(
                        'flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition',
                        result
                          ? isCorrect
                            ? 'border-secondary-500 bg-secondary-500/10 text-secondary-300'
                            : isWrong
                            ? 'border-red-500 bg-red-500/10 text-red-300'
                            : 'border-surface-700 text-surface-500'
                          : isSelected
                          ? 'border-primary-500 bg-primary-500/10 text-primary-300'
                          : 'border-surface-700 text-surface-300 hover:border-surface-500 hover:bg-surface-700/30',
                      )}
                    >
                      <span
                        className={clsx(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs',
                          result
                            ? isCorrect
                              ? 'border-secondary-500 bg-secondary-500 text-white'
                              : isWrong
                              ? 'border-red-500 bg-red-500 text-white'
                              : 'border-surface-600'
                            : isSelected
                            ? 'border-primary-500 bg-primary-500 text-white'
                            : 'border-surface-600',
                        )}
                      >
                        {result && isCorrect && '✓'}
                        {result && isWrong && '✕'}
                      </span>
                      {option.text}
                    </button>
                  );
                })}
              </div>

              {/* Explanation (after submit) */}
              {result && question.explanation && (
                <div className="mt-3 rounded-lg bg-surface-700/40 p-3 text-xs leading-relaxed text-surface-400">
                  <span className="font-semibold text-surface-300">Explanation: </span>
                  {question.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        {!result ? (
          <button
            onClick={submit}
            disabled={!allAnswered || submitting}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit Quiz
          </button>
        ) : (
          !result.passed && (
            <button
              onClick={reset}
              className="flex items-center gap-2 rounded-lg bg-surface-700 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-surface-600"
            >
              <RotateCcw className="h-4 w-4" />
              Try Again
            </button>
          )
        )}
      </div>
    </div>
  );
}
