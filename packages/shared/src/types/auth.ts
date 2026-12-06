import type { AdminAttention } from './admin';
import type { Role } from '../constants/index';

/** What the API tells the browser about a user. Never includes the password hash. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
}

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
}

export interface AdminOverview {
  customers: number;
  verifiedCustomers: number;
  products: number;
  orders: number;
  pendingReviews: number;
  attention: AdminAttention;
}

export interface MessageResponse {
  message: string;
}
