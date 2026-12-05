'use client';

import { useState } from 'react';
import { REVIEW_STATUSES, type AdminReview, type ReviewStatus } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { Stars } from '@/components/catalog/Stars';
import { Alert, Button, Select } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export default function AdminReviewsPage() {
  const [status, setStatus] = useState<ReviewStatus>('PENDING');
  const { data, problem, showError, reload } = useLoad<AdminReview[]>(
    `/admin/reviews?status=${status}&limit=100`,
  );

  const moderate = (id: string, next: ReviewStatus) =>
    api(`/admin/reviews/${id}`, { method: 'PATCH', body: { status: next } }).then(
      reload,
      showError,
    );

  function remove(id: string) {
    if (!window.confirm('Delete this review for good?')) return;
    api(`/admin/reviews/${id}`, { method: 'DELETE' }).then(reload, showError);
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Reviews</h1>
      <Select
        label="Show"
        name="status"
        value={status}
        onChange={(e) => setStatus(e.target.value as ReviewStatus)}
      >
        {REVIEW_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s.toLowerCase()}
          </option>
        ))}
      </Select>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && (
        <p className="text-sm opacity-70">No {status.toLowerCase()} reviews.</p>
      )}
      {data?.map((r) => (
        <article key={r.id} className={`${card} flex flex-col gap-1`}>
          <p className="font-medium">{r.productTitle}</p>
          <Stars value={r.rating} />
          {r.title && <p className="font-medium">{r.title}</p>}
          {r.body && <p className="whitespace-pre-line">{r.body}</p>}
          <p className="opacity-60">
            {r.authorName} ({r.authorEmail})
            {r.isVerifiedPurchase ? ' · bought it' : ' · no purchase on record'}
          </p>
          <div className="mt-2 flex gap-2">
            {r.status !== 'APPROVED' && (
              <Button onClick={() => void moderate(r.id, 'APPROVED')}>Approve</Button>
            )}
            {r.status !== 'REJECTED' && (
              <Button variant="secondary" onClick={() => void moderate(r.id, 'REJECTED')}>
                Reject
              </Button>
            )}
            <Button variant="secondary" onClick={() => remove(r.id)}>
              Delete
            </Button>
          </div>
        </article>
      ))}
    </main>
  );
}
