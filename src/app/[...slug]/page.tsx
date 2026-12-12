import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/PageShell';
import { getAllSlugParams, getPageByRoute } from '@/lib/pages';

interface SlugPageProps {
  params: Promise<{ slug: string[] }>;
}

export function generateStaticParams() {
  return getAllSlugParams();
}

export async function generateMetadata({ params }: SlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getPageByRoute('/' + slug.join('/'));
  if (!page) return { title: 'Not Found | Hedaya Global Solutions' };
  return {
    title: page.title,
    description: page.description || undefined,
  };
}

export default async function CatchAllPage({ params }: SlugPageProps) {
  const { slug } = await params;
  const page = getPageByRoute('/' + slug.join('/'));
  if (!page) notFound();
  return <PageShell bodyHtml={page.bodyHtml} />;
}
