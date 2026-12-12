import { useEffect, useState } from 'react';
import { fetchUpcomingEvents } from './events-api';
import type { UpcomingEvent } from './types';

export type UpcomingEventsState = { status: 'loading' } | { status: 'loaded'; events: UpcomingEvent[] };

export function useUpcomingEvents(): UpcomingEventsState {
  const [state, setState] = useState<UpcomingEventsState>({ status: 'loading' });

  useEffect(() => {
    let isCurrent = true;
    fetchUpcomingEvents().then((events) => {
      if (isCurrent) setState({ status: 'loaded', events });
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  return state;
}
