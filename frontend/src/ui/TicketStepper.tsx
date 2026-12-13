import { CircleX, Minus, Plus } from 'lucide-react';
import { useId } from 'react';

const STEP_BUTTON_CLASSES =
  'flex size-11 items-center justify-center rounded-full border border-border-strong bg-surface text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-text-muted';

export const MIN_TICKETS = 1;

export function isValidTicketCount(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= MIN_TICKETS && value <= max;
}

type TicketStepperProps = { value: number; max: number; onChange: (value: number) => void };

export function TicketStepper({ value, max, onChange }: TicketStepperProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const isValid = isValidTicketCount(value, max);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Decrease tickets"
          disabled={value <= MIN_TICKETS}
          onClick={() => onChange(value - 1)}
          className={STEP_BUTTON_CLASSES}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <label htmlFor={inputId} className="sr-only">
          Tickets
        </label>
        <input
          id={inputId}
          inputMode="numeric"
          min={MIN_TICKETS}
          max={max}
          value={Number.isNaN(value) ? '' : value}
          aria-invalid={isValid ? undefined : true}
          aria-describedby={isValid ? undefined : errorId}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 w-16 min-w-0 rounded-lg border border-border-strong bg-surface px-1 text-center tabular-nums text-text aria-invalid:border-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
        <button
          type="button"
          aria-label="Increase tickets"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className={STEP_BUTTON_CLASSES}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
      </div>
      {!isValid && (
        <p id={errorId} className="flex items-center gap-1 text-sm text-error">
          <CircleX aria-hidden="true" size={16} className="shrink-0" />
          <span>Enter 1 to {max}</span>
        </p>
      )}
    </div>
  );
}
