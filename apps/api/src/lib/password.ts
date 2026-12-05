import bcrypt from 'bcrypt';
import { isTest } from '../config/env';

// "Cost" = how slow hashing is. 12 takes a fraction of a second: fine for a user,
// painful for an attacker trying millions of guesses. Tests use a cheap value to run fast.
const COST = isTest ? 4 : 12;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

// Used when the email doesn't exist, so a login attempt takes the same time either way
// and attackers can't discover accounts by measuring response speed.
const dummyHash = bcrypt.hashSync('not-a-real-password', COST);
export const burnPasswordCheck = (password: string) => bcrypt.compare(password, dummyHash);
