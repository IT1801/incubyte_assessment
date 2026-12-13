import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../auth/auth-api';
import { useSession } from '../auth/SessionProvider';
import { fetchEvents } from './events-api';
import { NO_FILTERS, toSearchParams, type EventFilters } from './filters';
import type { UpcomingEvent } from './types';

export type UpcomingEventsState =
  | { status: 'loading' }
  | { status: 'loaded'; events: UpcomingEvent[] }
  | { status: 'error'; message?: string };

export function useUpcomingEvents(filters: EventFilters = NO_FILTERS): UpcomingEventsState & { reload: () => void } {
  const { status, apiClient } = useSession();
  const isSignedIn = status === 'signed-in';
  const [state, setState] = useState<UpcomingEventsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const filtersKey = toSearchParams(filters).toString();

  useEffect(() => {
    if (!isSignedIn) return;
    let isCurrent = true;
    fetchEvents(apiClient, filters).then(
      (events) => {
        if (isCurrent) setState({ status: 'loaded', events });
      },
      (error: unknown) => {
        if (isCurrent) setState({ status: 'error', message: validationMessage(error) });
      },
    );
    return () => {
      isCurrent = false;
    };
    // filtersKey stands for the filters' content, which is new on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, apiClient, attempt, filtersKey]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }, []);

  return { ...state, reload };
}

function validationMessage(error: unknown): string | undefined {
  return error instanceof ApiError && error.code === 'VALIDATION_FAILED' ? error.message : undefined;
}
