export function Stars({ value, count }: { value: number; count?: number }) {
  const full = Math.round(value);
  return (
    <span className="text-sm" aria-label={`${value} out of 5 stars`}>
      <span aria-hidden className="text-gold">
        {'★'.repeat(full)}
        {'☆'.repeat(5 - full)}
      </span>
      {count !== undefined && <span className="text-mist"> ({count})</span>}
    </span>
  );
}
