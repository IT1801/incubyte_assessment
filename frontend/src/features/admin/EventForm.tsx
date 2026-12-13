import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { SelectField } from '../../ui/SelectField';
import { TextField } from '../../ui/TextField';
import { ApiError } from '../auth/auth-api';
import type { AdminEvent, EventCategory, EventDetails } from './admin-api';

const CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

type FormValues = {
  code: string;
  name: string;
  category: EventCategory;
  venue: string;
  startsAt: string;
  price: string;
  seatsAvailable: string;
};

const EMPTY_VALUES: FormValues = {
  code: '',
  name: '',
  category: 'concert',
  venue: '',
  startsAt: '',
  price: '',
  seatsAvailable: '',
};

type EventFormProps = {
  title: string;
  initialEvent?: AdminEvent;
  onSubmit: (details: EventDetails, seatsAvailable: number | undefined) => Promise<void>;
  onClose: () => void;
};

export function EventForm({ title, initialEvent, onSubmit, onClose }: EventFormProps) {
  const [values, setValues] = useState<FormValues>(() => (initialEvent ? toValues(initialEvent) : EMPTY_VALUES));
  const hasSeatsField = !initialEvent;
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function bind(name: keyof FormValues) {
    return {
      value: values[name],
      error: fieldErrors[name],
      onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
    };
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    setFormError(null);
    try {
      await onSubmit(toDetails(values), hasSeatsField ? Number(values.seatsAvailable) : undefined);
    } catch (error) {
      if (error instanceof ApiError) setFieldErrors(error.fields);
      if (!(error instanceof ApiError) || Object.keys(error.fields).length === 0) {
        setFormError(error instanceof Error ? error.message : 'Could not save the event.');
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {formError && <Alert>{formError}</Alert>}
        <Section title="Basics">
          <TextField label="Code" {...bind('code')} />
          <TextField label="Name" {...bind('name')} />
          <SelectField label="Category" {...bind('category')}>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </SelectField>
        </Section>
        <Section title="When & where">
          <TextField label="Venue" {...bind('venue')} />
          <TextField label="Date and time" type="datetime-local" {...bind('startsAt')} />
        </Section>
        <Section title="Pricing & seats">
          <TextField label="Price (₹)" type="number" step="0.01" min="0" {...bind('price')} />
          {hasSeatsField && <TextField label="Seats" type="number" step="1" min="0" {...bind('seatsAvailable')} />}
        </Section>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-display text-sm font-semibold text-text-muted uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function toValues(event: AdminEvent): FormValues {
  return {
    code: event.code,
    name: event.name,
    category: event.category,
    venue: event.venue,
    startsAt: toLocalInputValue(event.startsAt),
    price: String(event.price),
    seatsAvailable: String(event.seatsAvailable),
  };
}

function toLocalInputValue(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDetails(values: FormValues): EventDetails {
  return {
    code: values.code,
    name: values.name,
    category: values.category,
    venue: values.venue,
    startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : '',
    price: Number(values.price),
  };
}
