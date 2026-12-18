import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Trash2, Trophy } from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components/ui';
import { formatKg } from '../../components/plates';
import { evaluateSetPR } from '../../domain/overloadLogic';
import type { WorkoutSession } from '../../types/models';

export interface SessionHistoryListProps {
  sessions: WorkoutSession[];
  onDeleteSession: (sessionId: string) => Promise<void> | void;
}

interface SessionPrMeta {
  totalSets: number;
  prCount: number;
  prSetIds: Set<string>;
}

function formatFullDate(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export const SessionHistoryList: React.FC<SessionHistoryListProps> = ({
  sessions,
  onDeleteSession,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WorkoutSession | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Compute historical PRs chronologically so each session displays accurate PR counts/badges
  const { descendingSessions, metaBySessionId } = useMemo(() => {
    const ascending = sessions.slice().sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
      if (a.completedAt !== b.completedAt) return a.completedAt < b.completedAt ? -1 : 1;
      return a.id < b.id ? -1 : 1;
    });

    const metaMap = new Map<string, SessionPrMeta>();
    const priorSessions: WorkoutSession[] = [];

    for (const session of ascending) {
      let totalSets = 0;
      let prCount = 0;
      const prSetIds = new Set<string>();

      for (const entry of session.entries) {
        const earlierInEntry: Array<{ weightKg: number; reps: number }> = [];
        for (const s of entry.sets) {
          totalSets += 1;
          const prRes = evaluateSetPR(
            entry.exerciseId,
            s.weightKg,
            s.reps,
            entry.rodWeightKgSnapshot,
            priorSessions,
            earlierInEntry
          );
          if (prRes.isWeightPR || prRes.isRepPR) {
            prCount += 1;
            prSetIds.add(s.id);
          }
          earlierInEntry.push({ weightKg: s.weightKg, reps: s.reps });
        }
      }

      metaMap.set(session.id, { totalSets, prCount, prSetIds });
      priorSessions.push(session);
    }

    return {
      descendingSessions: ascending.slice().reverse(),
      metaBySessionId: metaMap,
    };
  }, [sessions]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteSession(pendingDelete.id);
      if (expandedId === pendingDelete.id) {
        setExpandedId(null);
      }
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section aria-label="Recent workout history" className="space-y-3">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
          Recent Workouts
        </h2>
        <span className="text-[12px] font-medium text-[var(--text-muted)] tnum">
          {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
        </span>
      </div>

      {descendingSessions.length === 0 ? (
        <Card padding="md" className="text-center py-7">
          <Calendar className="mx-auto h-7 w-7 text-[var(--text-muted)] mb-2" />
          <p className="text-[14px] font-semibold text-[var(--text-primary)]">
            No completed workouts yet
          </p>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Finish a session on the Workout tab and it will appear here automatically.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {descendingSessions.map((session) => {
            const isExpanded = expandedId === session.id;
            const meta = metaBySessionId.get(session.id) ?? {
              totalSets: 0,
              prCount: 0,
              prSetIds: new Set<string>(),
            };

            return (
              <Card key={session.id} padding="none" className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : session.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--bg-surface-elevated)]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                        {session.routineDayNameSnapshot}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)] tnum shrink-0">
                        {formatFullDate(session.dateIso)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                      {session.entries.map((e) => e.exerciseNameSnapshot).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {meta.prCount > 0 && (
                      <Badge variant="pr" className="tnum">
                        <Trophy className="h-3 w-3 text-[var(--semantic-pr)]" />
                        {meta.prCount} PR
                      </Badge>
                    )}
                    <Badge variant="neutral" className="tnum">
                      {meta.totalSets} {meta.totalSets === 1 ? 'set' : 'sets'}
                    </Badge>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-[var(--text-muted)] ml-0.5" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--text-muted)] ml-0.5" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-4 py-3 space-y-3">
                    {session.entries.map((entry) => (
                      <div key={`${session.id}-${entry.exerciseId}`} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-bold text-[var(--text-primary)]">
                            {entry.exerciseNameSnapshot}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={entry.modeSnapshot === 'pair' ? 'sky' : 'teal'}>
                              {entry.modeSnapshot === 'pair' ? '2 DBs' : '1 DB'}
                            </Badge>
                            {entry.includeRodWeightSnapshot && (
                              <Badge variant="neutral" className="tnum">
                                +{formatKg(entry.rodWeightKgSnapshot)} rod
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1 pl-0.5">
                          {entry.sets.map((s, idx) => {
                            const isPr = meta.prSetIds.has(s.id);
                            return (
                              <div
                                key={s.id}
                                className="flex items-center justify-between text-[13px] text-[var(--text-secondary)] tnum"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="w-11 text-[12px] text-[var(--text-muted)]">
                                    Set {idx + 1}
                                  </span>
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {formatKg(s.weightKg)} kg × {s.reps}{' '}
                                    {s.reps === 1 ? 'rep' : 'reps'}
                                  </span>
                                </div>
                                {isPr && (
                                  <Badge variant="pr">
                                    <Trophy className="h-3 w-3 text-[var(--semantic-pr)]" />
                                    PR
                                  </Badge>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setPendingDelete(session)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Workout
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Safe Confirmation Modal Before Deleting a Past Session */}
      <Modal
        open={pendingDelete !== null}
        onClose={() => !isDeleting && setPendingDelete(null)}
        title="Delete Workout?"
        description={
          pendingDelete
            ? `This will permanently remove your ${pendingDelete.routineDayNameSnapshot} session from ${formatFullDate(pendingDelete.dateIso)} and recalculate your PRs.`
            : undefined
        }
      >
        <div className="mt-4 flex gap-2.5">
          <Button
            variant="secondary"
            size="md"
            fullWidth
            disabled={isDeleting}
            onClick={() => setPendingDelete(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            size="md"
            fullWidth
            disabled={isDeleting}
            onClick={handleConfirmDelete}
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </Modal>
    </section>
  );
};
