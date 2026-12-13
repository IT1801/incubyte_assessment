import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import type { AdminEvent } from './admin-api';

type DeleteEventDialogProps = {
  event: AdminEvent;
  onDelete: () => Promise<void>;
  onClose: () => void;
};

export function DeleteEventDialog({ event, onDelete, onClose }: DeleteEventDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await onDelete();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not delete the event.');
      setIsDeleting(false);
    }
  }

  return (
    <Dialog title="Delete event" onClose={onClose}>
      <p>
        Delete {event.name} ({event.code})? Any confirmed bookings will be cancelled, and their seats are not returned.
      </p>
      {errorMessage && <Alert>{errorMessage}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" autoFocus onClick={onClose}>
          Keep event
        </Button>
        <Button type="button" variant="destructive" disabled={isDeleting} onClick={handleDelete}>
          <span className="inline-flex items-center gap-2">
            <Trash2 aria-hidden="true" size={16} />
            Delete event
          </span>
        </Button>
      </div>
    </Dialog>
  );
}
