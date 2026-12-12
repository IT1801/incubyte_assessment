export const WORDMARK = 'Box Office';

export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`font-display text-xl font-bold ${className}`}>{WORDMARK}</span>;
}
