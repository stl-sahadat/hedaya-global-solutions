import pagesData from '@/data/pages.json';

export interface PageEntry {
  title: string;
  description: string;
  bodyHtml: string;
}

const PAGES = pagesData as Record<string, PageEntry>;

export function getPageByRoute(route: string): PageEntry | null {
  const normalized = route === '/' ? '/' : '/' + route.replace(/^\/+|\/+$/g, '');
  return PAGES[normalized] ?? null;
}

export function getAllSlugParams(): Array<{ slug: string[] }> {
  return Object.keys(PAGES)
    .filter((route) => route !== '/' && route !== '/404')
    .map((route) => ({
      slug: route.replace(/^\/+/, '').split('/'),
    }));
}
