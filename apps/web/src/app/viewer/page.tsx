import type { Metadata } from 'next';
import { DemoNotice } from '@/components/store/DemoNotice';
import { ViewerApp } from '@/components/viewer/ViewerApp';

export const metadata: Metadata = {
  title: 'Chronograph X, 3D Inspector',
  description: 'Rotate the ÉTERNEL Chronograph X and lift or hide each of its 19 parts.',
};

/**
 * /viewer: the 3D inspector. Rotate and zoom the real model and lift or hide
 * each of the 19 parts by name. The nav bar links back to the scroll story at "/".
 */
export default function ViewerPage() {
  return (
    <>
      <DemoNotice />
      <ViewerApp />
    </>
  );
}
