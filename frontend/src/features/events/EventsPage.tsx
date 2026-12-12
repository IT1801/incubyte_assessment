import { TicketStubSkeleton } from '../../ui/TicketStubSkeleton';

const SKELETON_COUNT = 3;

export function EventsPage() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold text-text">Events</h1>
      <p role="status" className="sr-only">
        Loading events…
      </p>
      <div className="flex flex-col gap-4">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <TicketStubSkeleton key={index} />
        ))}
      </div>
    </>
  );
}
