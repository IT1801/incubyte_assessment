import { useState, type FormEvent } from 'react';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { TextField } from '../../ui/TextField';
import type { AdminEvent } from './admin-api';

const WHOLE_NUMBER_MESSAGE = 'Enter a whole number of at least 1';

type AddSeatsDialogProps = {
  event: AdminEvent;
  onAddSeats: (seats: number) => Promise<void>;
  onClose: () => void;
};

export function AddSeatsDialog({ event, onAddSeats, onClose }: AddSeatsDialogProps) {
  const [input, setInput] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const seats = Number(input);
  const hasValidSeats = input !== '' && Number.isInteger(seats) && seats >= 1;

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (!hasValidSeats) {
      setFieldError(WHOLE_NUMBER_MESSAGE);
      return;
    }
    setFieldError(undefined);
    setApiError(null);
    setIsSaving(true);
    try {
      await onAddSeats(seats);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Could not add seats.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog title="Add seats" onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p>{event.name}</p>
        <p className="text-sm text-text-muted">Current seats: {event.seatsAvailable}</p>
        {apiError && <Alert>{apiError}</Alert>}
        <TextField
          label="Seats to add"
          type="number"
          step="1"
          min="1"
          value={input}
          error={fieldError}
          onChange={(changeEvent) => setInput(changeEvent.target.value)}
        />
        {hasValidSeats && <p className="text-sm text-text-muted">New total: {event.seatsAvailable + seats}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            Add seats
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
