import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

export function Field({
  label,
  errors,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; errors?: string[] }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input
        {...input}
        aria-invalid={Boolean(errors)}
        className="rounded-md border border-black/20 bg-transparent px-3 py-2 aria-invalid:border-red-600 dark:border-white/25"
      />
      {errors && <span className="text-red-600">{errors[0]}</span>}
    </label>
  );
}

export function Button({
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  const style =
    variant === 'primary'
      ? 'bg-foreground text-background'
      : 'border border-black/20 dark:border-white/25';
  return (
    <button
      {...props}
      className={`cursor-pointer rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50 ${style}`}
    />
  );
}

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success';
  children: ReactNode;
}) {
  const colour =
    tone === 'error' ? 'border-red-600/40 text-red-600' : 'border-green-600/40 text-green-600';
  return (
    <div role="alert" className={`rounded-md border px-3 py-2 text-sm ${colour}`}>
      {children}
    </div>
  );
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

const control =
  'rounded-md border border-black/20 bg-background px-3 py-2 aria-invalid:border-red-600 dark:border-white/25';

export function Select({
  label,
  errors,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; name: string; errors?: string[] }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <select {...select} aria-invalid={Boolean(errors)} className={control} />
      {errors && <span className="text-red-600">{errors[0]}</span>}
    </label>
  );
}

export function TextArea({
  label,
  errors,
  ...area
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  name: string;
  errors?: string[];
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <textarea rows={5} {...area} aria-invalid={Boolean(errors)} className={control} />
      {errors && <span className="text-red-600">{errors[0]}</span>}
    </label>
  );
}

export function Checkbox({
  label,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" {...input} />
      {label}
    </label>
  );
}
