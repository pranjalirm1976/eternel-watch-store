import { SiteHeader } from '@/components/SiteHeader';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="store">
      <SiteHeader />
      {children}
    </div>
  );
}
