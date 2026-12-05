import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

const home = {
  fullName: 'Asha Rao',
  phone: '+91 98765 43210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
};

beforeEach(async () => {
  await resetDatabase();
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe('roles', () => {
  it('401 for visitors, 403 for customers, 200 for admins', async () => {
    const visitor = await createBrowser();
    await visitor.get('/admin/overview').expect(401);

    const user = await loggedIn('asha@example.com');
    await user.get('/admin/overview').expect(403);

    await prisma.user.update({ where: { email: 'asha@example.com' }, data: { role: 'ADMIN' } });
    await user.get('/admin/overview').expect(200);
  });
});

describe('profile', () => {
  it('updates name and phone but never the role or email', async () => {
    const user = await loggedIn('asha@example.com');
    const res = await user
      .patch('/me', { name: 'Asha R', phone: '098765 43210', role: 'ADMIN', email: 'x@y.com' })
      .expect(200);
    expect(res.body.data).toMatchObject({
      name: 'Asha R',
      phone: '9876543210',
      role: 'CUSTOMER',
      email: 'asha@example.com',
    });
  });
});

describe('addresses', () => {
  it('keeps exactly one default', async () => {
    const user = await loggedIn('asha@example.com');
    const first = (await user.post('/me/addresses', home).expect(201)).body.data;
    expect(first).toMatchObject({ isDefault: true, phone: '9876543210' });

    const second = (await user.post('/me/addresses', { ...home, isDefault: true })).body.data;
    let list = (await user.get('/me/addresses')).body.data;
    expect(list.filter((a: { isDefault: boolean }) => a.isDefault)).toHaveLength(1);
    expect(list[0].id).toBe(second.id);

    await user.del(`/me/addresses/${second.id}`).expect(200);
    list = (await user.get('/me/addresses')).body.data;
    expect(list).toEqual([expect.objectContaining({ id: first.id, isDefault: true })]);
  });

  it("hides other people's addresses", async () => {
    const owner = await loggedIn('asha@example.com');
    const { id } = (await owner.post('/me/addresses', home)).body.data;
    const stranger = await loggedIn('ravi@example.com');
    expect((await stranger.get('/me/addresses')).body.data).toEqual([]);
    await stranger.patch(`/me/addresses/${id}`, home).expect(404);
    await stranger.post(`/me/addresses/${id}/default`).expect(404);
    await stranger.del(`/me/addresses/${id}`).expect(404);
  });

  it('validates input', async () => {
    const user = await loggedIn('asha@example.com');
    await user.post('/me/addresses', { ...home, pincode: '12' }).expect(400);
    await user.del('/me/addresses/not-an-id').expect(400);
  });
});
