import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { QuizOptionCard } from '@/components/quiz/QuizOptionCard';
import { QuizRecommendation } from '@/components/quiz/QuizRecommendation';
import { Button } from '@/components/ui/button';
import { fetchPerfumes, safeUrl } from '@/lib/api';
import {
  QUIZ_STEPS,
  recommendPerfumes,
  type PartialQuizAnswers,
  type QuizAnswers,
  type QuizStepKey,
} from '@/lib/quizEngine';
import { cn } from '@/lib/utils';
import type { PerfumeResponse } from '@/types/api';

function isCompleteAnswers(
  answers: PartialQuizAnswers
): answers is QuizAnswers {
  return Boolean(
    answers.occasion &&
      answers.mood &&
      answers.season &&
      answers.projection
  );
}

function QuizResultSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Calculating fragrance recommendation"
      className="space-y-8"
    >
      <div className="border border-white/10 bg-obsidian-card p-8">
        <div className="h-3 w-40 animate-pulse bg-white/10" />
        <div className="mt-4 h-10 w-72 animate-pulse bg-white/10" />
        <div className="mt-3 h-4 w-full max-w-xl animate-pulse bg-white/10" />
      </div>
      <div className="grid grid-cols-1 border border-white/10 bg-obsidian-card lg:grid-cols-12">
        <div className="aspect-[4/5] w-full animate-pulse bg-obsidian-surface lg:col-span-5" />
        <div className="space-y-5 p-8 lg:col-span-7">
          <div className="h-3 w-48 animate-pulse bg-white/10" />
          <div className="h-10 w-64 animate-pulse bg-white/10" />
          <div className="h-20 w-full animate-pulse bg-white/10" />
          <div className="grid grid-cols-3 gap-3 pt-4">
            <div className="h-14 animate-pulse bg-white/10" />
            <div className="h-14 animate-pulse bg-white/10" />
            <div className="h-14 animate-pulse bg-white/10" />
          </div>
          <div className="h-12 w-full animate-pulse bg-gold-primary/20" />
        </div>
      </div>
    </div>
  );
}

export function QuizPage() {
  const [perfumes, setPerfumes] = useState<PerfumeResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<PartialQuizAnswers>({});
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Scent Finder Diagnostic | SCENTICE';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const catalog = await fetchPerfumes({ limit: 100 });
      setPerfumes(catalog);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to load the Scentice catalog for your diagnostic.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    fetchPerfumes({ limit: 100 })
      .then((catalog) => {
        if (!mounted) return;
        setPerfumes(catalog);
      })
      .catch((err) => {
        if (!mounted) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load the Scentice catalog for your diagnostic.';
        setError(message);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const currentStep = QUIZ_STEPS[currentStepIndex] ?? QUIZ_STEPS[0];
  const progressPercentage = isComplete
    ? 100
    : Math.round(((currentStepIndex + 1) / QUIZ_STEPS.length) * 100);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectOption = (value: string) => {
    const stepKey = currentStep.id as QuizStepKey;
    const updatedAnswers: PartialQuizAnswers = {
      ...answers,
      [stepKey]: value,
    };
    setAnswers(updatedAnswers);

    if (currentStepIndex < QUIZ_STEPS.length - 1) {
      setCurrentStepIndex((prev) => Math.min(QUIZ_STEPS.length - 1, prev + 1));
    } else {
      setIsComplete(true);
      scrollToTop();
    }
  };

  const handleBack = () => {
    if (isComplete) {
      setIsComplete(false);
      setCurrentStepIndex(QUIZ_STEPS.length - 1);
      scrollToTop();
      return;
    }
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleJumpToStep = (index: number) => {
    if (index < 0 || index >= QUIZ_STEPS.length) return;
    // Allow jumping to any previous step or any step up to the first unanswered step
    const firstUnansweredIndex = QUIZ_STEPS.findIndex(
      (step) => !answers[step.id]
    );
    const maxAllowedIndex =
      firstUnansweredIndex === -1 ? QUIZ_STEPS.length - 1 : firstUnansweredIndex;

    if (index <= maxAllowedIndex) {
      setIsComplete(false);
      setCurrentStepIndex(index);
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setCurrentStepIndex(0);
    setIsComplete(false);
    scrollToTop();
  };

  const recommendation = useMemo(() => {
    if (!isComplete || !isCompleteAnswers(answers)) {
      return null;
    }
    return recommendPerfumes(perfumes, answers);
  }, [answers, isComplete, perfumes]);

  const selectedValue = answers[currentStep.id];
  const backdropUrl = safeUrl('/static/images/scent_quiz_bg.png');

  return (
    <div
      className="surface-obsidian min-h-[calc(100vh-5rem)] bg-obsidian-bg text-obsidian-text"
    >
      {/* Atmospheric Editorial Header */}
      <header className="relative overflow-hidden border-b border-white/10 bg-obsidian-surface">
        {backdropUrl && !backdropFailed ? (
          <img
            src={backdropUrl}
            alt=""
            aria-hidden="true"
            onError={() => setBackdropFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-obsidian-bg/80 via-obsidian-bg/85 to-obsidian-bg"
        />

        <div className="relative mx-auto max-w-container px-5 py-12 md:px-8 md:py-16 lg:px-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-gold-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="eyebrow-label">
                Scentice Olfactory Atelier • Bespoke Diagnostic
              </span>
            </div>
            <h1 className="hero-display mt-3 text-obsidian-text">
              {isComplete ? 'Your Signature Accord' : 'Find Your Signature Scent'}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-obsidian-muted sm:text-base">
              {isComplete
                ? 'Calculated across Scentice note architecture, concentration grade, sillage trail, and Pakistani climate performance.'
                : 'Four concise olfactory questions calibrated to Pakistan’s seasons, formal rituals, and your desired projection trail.'}
            </p>
          </div>
        </div>
      </header>

      {/* Main Interactive Container */}
      <section className="mx-auto max-w-container px-5 py-10 md:px-8 md:py-14 lg:px-20">
        {!isComplete ? (
          <div className="mx-auto max-w-5xl">
            {/* Step Indicator & Progress Bar */}
            <div className="mb-8 border-b border-white/10 pb-6 sm:mb-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-gold-primary/40 bg-gold-primary/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-primary">
                    Step {currentStep.stepNumber} of {QUIZ_STEPS.length}
                  </span>
                  <span className="eyebrow-label text-obsidian-muted">
                    {currentStep.categoryLabel}
                  </span>
                </div>

                <span className="font-mono text-xs tracking-[0.14em] text-obsidian-muted">
                  {progressPercentage}% Complete
                </span>
              </div>

              {/* Architectural Progress Track */}
              <div
                role="progressbar"
                aria-valuenow={currentStep.stepNumber}
                aria-valuemin={1}
                aria-valuemax={QUIZ_STEPS.length}
                aria-label={`Diagnostic progress: Step ${currentStep.stepNumber} of ${QUIZ_STEPS.length}`}
                className="mt-4 h-[2px] w-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full bg-gold-primary transition-all duration-500 ease-out"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>

              {/* Step Breadcrumb Segments */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {QUIZ_STEPS.map((step, index) => {
                  const isCurrent = index === currentStepIndex;
                  const isAnswered = Boolean(answers[step.id]);
                  const firstUnanswered = QUIZ_STEPS.findIndex(
                    (s) => !answers[s.id]
                  );
                  const canJump =
                    firstUnanswered === -1 || index <= firstUnanswered;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={!canJump}
                      onClick={() => handleJumpToStep(index)}
                      className={cn(
                        'flex items-center gap-2 border px-3 py-2 text-left transition-colors duration-200',
                        isCurrent
                          ? 'border-gold-primary bg-gold-primary/[0.08] text-gold-primary'
                          : isAnswered
                            ? 'border-white/20 bg-obsidian-surface text-obsidian-text hover:border-gold-primary/50'
                            : 'cursor-not-allowed border-white/10 bg-transparent text-obsidian-muted/50'
                      )}
                    >
                      <span className="font-mono text-[10px] tracking-[0.12em]">
                        0{step.stepNumber}
                      </span>
                      <span className="truncate text-[10px] font-semibold uppercase tracking-[0.16em]">
                        {step.categoryLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Question & Direct Option Cards */}
            <div
              key={currentStep.id}
              className="animate-in fade-in duration-300"
            >
              <div className="mb-7 sm:mb-8">
                <p className="eyebrow-label text-gold-primary">
                  {currentStep.eyebrow}
                </p>
                <h2 className="section-heading mt-2 text-obsidian-text">
                  {currentStep.question}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-obsidian-muted sm:text-base">
                  {currentStep.description}
                </p>
              </div>

              <div
                className={cn(
                  'grid grid-cols-1 gap-4 sm:gap-5',
                  currentStep.options.length === 3
                    ? 'md:grid-cols-3'
                    : 'md:grid-cols-2'
                )}
              >
                {currentStep.options.map((option, index) => (
                  <QuizOptionCard
                    key={option.value}
                    option={option}
                    index={index}
                    selected={selectedValue === option.value}
                    onSelect={handleSelectOption}
                  />
                ))}
              </div>

              {/* Navigation Controls (Back on steps 2-4, direct links) */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                <div className="flex items-center gap-3">
                  {currentStepIndex > 0 ? (
                    <Button
                      type="button"
                      variant="obsidian"
                      onClick={handleBack}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Back</span>
                    </Button>
                  ) : (
                    <Link
                      to="/collections"
                      className="nav-label inline-flex items-center gap-2 text-obsidian-muted transition-colors hover:text-gold-primary"
                    >
                      <span>Or Browse Full Catalog</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {selectedValue && currentStepIndex < QUIZ_STEPS.length - 1 ? (
                    <Button
                      type="button"
                      variant="gold"
                      onClick={() =>
                        setCurrentStepIndex((prev) =>
                          Math.min(QUIZ_STEPS.length - 1, prev + 1)
                        )
                      }
                    >
                      <span>Next Step</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : selectedValue &&
                    currentStepIndex === QUIZ_STEPS.length - 1 ? (
                    <Button
                      type="button"
                      variant="gold"
                      onClick={() => {
                        setIsComplete(true);
                        scrollToTop();
                      }}
                    >
                      <span>Reveal Signature Match</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : (
                    <span className="text-[11px] uppercase tracking-[0.18em] text-obsidian-muted">
                      Select an option to continue
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : loading ? (
          <QuizResultSkeleton />
        ) : error ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-red-400/30 bg-obsidian-card p-8 text-center">
            <AlertCircle
              className="mx-auto h-8 w-8 text-status-error"
              aria-hidden="true"
            />
            <h2 className="mt-4 font-serif text-2xl text-obsidian-text">
              Unable to Score Recommendations
            </h2>
            <p className="mt-2 text-sm text-obsidian-muted">{error}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button type="button" variant="gold" onClick={loadCatalog}>
                <span>Retry Diagnostic</span>
              </Button>
              <Button type="button" variant="obsidian" onClick={handleRetake}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Over</span>
              </Button>
            </div>
          </div>
        ) : recommendation ? (
          <QuizRecommendation
            result={recommendation}
            onRetake={handleRetake}
          />
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-obsidian-card p-8 text-center">
            <h2 className="font-serif text-2xl text-obsidian-text">
              Catalog Temporarily Unavailable
            </h2>
            <p className="mt-2 text-sm text-obsidian-muted">
              No fragrances were returned to match against your diagnostic profile.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button type="button" variant="obsidian" onClick={handleRetake}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retake Diagnostic</span>
              </Button>
              <Button variant="gold" asChild>
                <Link to="/collections">
                  <span>Explore Catalog</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default QuizPage;
