import { notFound } from 'next/navigation';
import { PageShell } from '@/components/PageShell';
import { getPageByRoute } from '@/lib/pages';

export default function HomePage() {
  const page = getPageByRoute('/');
  if (!page) notFound();
  return <PageShell bodyHtml={page.bodyHtml} />;
}
