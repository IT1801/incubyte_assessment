import { useEffect, useState } from 'react';
import { useSession } from '../auth/SessionProvider';
import { fetchUpcomingEvents } from './events-api';
import type { UpcomingEvent } from './types';

export type UpcomingEventsState = { status: 'loading' } | { status: 'loaded'; events: UpcomingEvent[] };

export function useUpcomingEvents(): UpcomingEventsState {
  const { accessToken } = useSession();
  const [state, setState] = useState<UpcomingEventsState>({ status: 'loading' });

  useEffect(() => {
    if (!accessToken) return;
    let isCurrent = true;
    fetchUpcomingEvents(accessToken).then((events) => {
      if (isCurrent) setState({ status: 'loaded', events });
    });
    return () => {
      isCurrent = false;
    };
  }, [accessToken]);

  return state;
}
