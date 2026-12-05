'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { reviewSchema, type MyReview, type ProductReviews } from '@shop/shared';
import { useLoad } from '@/components/admin/use-load';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, Field, Select, TextArea } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import { Stars } from './Stars';

const PAGE = 10;

export function Reviews({ productId, slug }: { productId: string; slug: string }) {
  const { user } = useAuth();
  const [limit, setLimit] = useState(PAGE);
  const { data, problem } = useLoad<ProductReviews>(`/products/${slug}/reviews?limit=${limit}`);

  return (
    <section className="flex flex-col gap-4 border-t border-black/10 pt-6 dark:border-white/15">
      <h2 className="text-xl font-semibold">Reviews</h2>
      {problem && <Alert>{problem}</Alert>}
      {data && data.count > 0 && (
        <p className="flex items-center gap-2">
          <strong>{data.average.toFixed(1)}</strong>
          <Stars value={data.average} count={data.count} />
        </p>
      )}
      {data?.count === 0 && <p className="text-sm opacity-70">No reviews yet.</p>}
      {data?.reviews.map((r) => (
        <article key={r.id} className="text-sm">
          <Stars value={r.rating} />
          {r.title && <p className="font-medium">{r.title}</p>}
          {r.body && <p className="whitespace-pre-line">{r.body}</p>}
          <p className="opacity-60">
            {r.authorName} · {new Date(r.createdAt).toLocaleDateString('en-IN')}
            {r.isVerifiedPurchase && ' · Verified purchase'}
          </p>
        </article>
      ))}
      {data && data.reviews.length < data.count && limit < 100 && (
        <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
          Show more
        </Button>
      )}

      {user === null && (
        <Link href={`/login?next=/products/${slug}`} className="text-sm underline">
          Log in to write a review
        </Link>
      )}
      {user && <MyReviewForm productId={productId} />}
    </section>
  );
}

function MyReviewForm({ productId }: { productId: string }) {
  const path = `/me/reviews/${productId}`;
  /** undefined = still loading, null = not written yet */
  const [mine, setMine] = useState<MyReview | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState('');
  const { submit, pending, error, fieldErrors } = useSubmit(reviewSchema);

  useEffect(() => {
    api<MyReview | null>(path).then(
      (res) => setMine(res.data),
      (err: Error) => setProblem(err.message),
    );
  }, [path]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem('');
    const values = formValues(event.currentTarget);
    const body = { ...values, rating: Number(values.rating) };
    void submit(body, async () => {
      const { data } = await api<MyReview>(path, { method: 'PATCH', body });
      setMine(data);
    });
  }

  function remove() {
    if (!window.confirm('Delete your review?')) return;
    api(path, { method: 'DELETE' }).then(
      // A full reload refreshes the list and the average.
      () => {
        setMine(null);
        setVersion((v) => v + 1);
      },
      (err: Error) => setProblem(err.message),
    );
  }

  if (mine === undefined) return problem ? <Alert>{problem}</Alert> : null;

  return (
    <form key={version} onSubmit={onSubmit} className="flex max-w-md flex-col gap-3" noValidate>
      <h3 className="font-semibold">{mine ? 'Your review' : 'Write a review'}</h3>
      {mine?.status === 'PENDING' && (
        <Alert tone="success">Thanks. It will appear once it has been approved.</Alert>
      )}
      {mine?.status === 'REJECTED' && <Alert>This review was not approved. You can edit it.</Alert>}
      <Select
        label="Rating"
        name="rating"
        defaultValue={mine?.rating ?? ''}
        errors={fieldErrors.rating}
      >
        <option value="">Choose…</option>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>
            {n} star{n > 1 ? 's' : ''}
          </option>
        ))}
      </Select>
      <Field
        label="Headline (optional)"
        name="title"
        maxLength={100}
        defaultValue={mine?.title ?? ''}
      />
      <TextArea
        label="Your thoughts (optional)"
        name="body"
        maxLength={2000}
        defaultValue={mine?.body ?? ''}
      />
      {(error || problem) && <Alert>{error?.message ?? problem}</Alert>}
      <div className="flex gap-2">
        <Button disabled={pending}>{mine ? 'Update review' : 'Send review'}</Button>
        {mine && (
          <Button type="button" variant="secondary" onClick={remove}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
