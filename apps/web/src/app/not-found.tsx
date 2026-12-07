import { StoreShell } from '@/components/store/StoreShell';
import StoreNotFound from './(store)/not-found';

/** For addresses outside the shop pages. */
export default function NotFound() {
  return (
    <StoreShell>
      <StoreNotFound />
    </StoreShell>
  );
}
