import { LIMITS } from '@shop/shared';
import { Button } from '@/components/ui/form';

export function Pager({
  page,
  count,
  onPage,
}: {
  page: number;
  count: number;
  onPage: (page: number) => void;
}) {
  const more = count === LIMITS.defaultPageSize;
  if (page === 1 && !more) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Button variant="secondary" disabled={page === 1} onClick={() => onPage(page - 1)}>
        Newer
      </Button>
      <span>Page {page}</span>
      <Button variant="secondary" disabled={!more} onClick={() => onPage(page + 1)}>
        Older
      </Button>
    </div>
  );
}
