import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../auth/SessionProvider';
import { fetchUpcomingEvents } from './events-api';
import type { UpcomingEvent } from './types';

export type UpcomingEventsState =
  | { status: 'loading' }
  | { status: 'loaded'; events: UpcomingEvent[] }
  | { status: 'error' };

export function useUpcomingEvents(): UpcomingEventsState & { reload: () => void } {
  const { accessToken } = useSession();
  const [state, setState] = useState<UpcomingEventsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let isCurrent = true;
    fetchUpcomingEvents(accessToken).then(
      (events) => {
        if (isCurrent) setState({ status: 'loaded', events });
      },
      () => {
        if (isCurrent) setState({ status: 'error' });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [accessToken, attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }, []);

  return { ...state, reload };
}
