import { Footer } from '@/components/store/Footer';
import { Header } from '@/components/store/Header';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="store">
      <Header />
      {children}
      <Footer />
    </div>
  );
}
