import { z } from 'zod';
import { optionalText, pincodeSchema, phoneSchema } from './common';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));

// bcrypt silently ignores everything after 72 BYTES, so we reject longer passwords.
const byteLength = (value: string) =>
  encodeURIComponent(value).replace(/%[0-9A-F]{2}/g, 'x').length;

export const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((v) => byteLength(v) <= 72, 'Password is too long')
  .refine(
    (v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v),
    'Include at least one letter and one number',
  );

const nameSchema = z.string().trim().min(2, 'Enter your name').max(80);
const tokenSchema = z.string().min(20).max(200);

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(200),
  /** Admins only: the code we emailed after the password was accepted. */
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code')
    .optional(),
});
export const emailOnlySchema = z.object({ email: emailSchema });
/** The password is set here, by whoever can read the mailbox, not by whoever filled in signup. */
export const verifyEmailSchema = z.object({ token: tokenSchema, password: newPasswordSchema });
export const resetPasswordSchema = z.object({ token: tokenSchema, password: newPasswordSchema });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: newPasswordSchema,
});
export const updateProfileSchema = z.object({
  name: nameSchema,
  phone: z
    .union([z.literal('').transform(() => null), phoneSchema])
    .nullable()
    .optional(),
});

export const addressSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
  line1: z.string().trim().min(3, 'Enter the house number and street').max(120),
  line2: optionalText(120),
  landmark: optionalText(80),
  city: z.string().trim().min(2, 'Enter the city').max(60),
  state: z.string().trim().min(2, 'Enter the state').max(60),
  pincode: pincodeSchema,
  isDefault: z.boolean().optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
