import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

/** Text boxes, lists and date pickers. */
export const control =
  'min-h-(--control) w-full min-w-0 border border-line-strong bg-ink px-3 py-2 text-sm text-ivory transition-colors placeholder:text-mist hover:border-ivory/40 focus:border-gold focus:outline-none aria-invalid:border-error';

type Variant = 'primary' | 'secondary';

/** Also for links that should look like a button. */
export const buttonStyle = (variant: Variant = 'primary') =>
  `inline-flex min-h-(--control) cursor-pointer items-center justify-center gap-3 px-(--control-pad) py-2 text-center text-[11px] font-medium tracking-[0.16em] uppercase transition-colors duration-300 disabled:cursor-default disabled:opacity-45 ${
    variant === 'primary'
      ? 'bg-gold text-ink enabled:hover:bg-ivory [a&]:hover:bg-ivory'
      : 'border border-line-strong text-ivory enabled:hover:border-gold enabled:hover:text-gold [a&]:hover:border-gold [a&]:hover:text-gold'
  }`;

interface Labelled {
  label: string;
  name: string;
  errors?: string[];
}

function Labelling({ label, errors, children }: Omit<Labelled, 'name'> & { children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm">
      <span className="text-[13px] text-mist">{label}</span>
      {children}
      {errors && <span className="text-[13px] text-error">{errors[0]}</span>}
    </label>
  );
}

export function Field({
  label,
  errors,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & Labelled) {
  return (
    <Labelling label={label} errors={errors}>
      <input {...input} aria-invalid={Boolean(errors)} className={control} />
    </Labelling>
  );
}

export function Select({
  label,
  errors,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & Labelled) {
  return (
    <Labelling label={label} errors={errors}>
      <select {...select} aria-invalid={Boolean(errors)} className={control} />
    </Labelling>
  );
}

export function TextArea({
  label,
  errors,
  ...area
}: TextareaHTMLAttributes<HTMLTextAreaElement> & Labelled) {
  return (
    <Labelling label={label} errors={errors}>
      <textarea rows={5} {...area} aria-invalid={Boolean(errors)} className={control} />
    </Labelling>
  );
}

export function Checkbox({
  label,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex min-h-(--control) cursor-pointer items-center gap-2.5 text-sm">
      <input type="checkbox" className="h-4 w-4" {...input} />
      {label}
    </label>
  );
}

export function Button({
  variant,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={buttonStyle(variant)} />;
}

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success';
  children: ReactNode;
}) {
  const colour = tone === 'error' ? 'border-error/50 text-error' : 'border-success/50 text-success';
  return (
    <div role="alert" className={`border px-4 py-3 text-sm ${colour}`}>
      {children}
    </div>
  );
}

/** A titled page inside the login or account layout, which sets its width. */
export function Page({
  kicker,
  title,
  children,
}: {
  kicker?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="flex w-full min-w-0 flex-1 flex-col gap-6">
      <div>
        {kicker && <p className="kicker mb-4">{kicker}</p>}
        <h1>{title}</h1>
      </div>
      {children}
    </main>
  );
}
