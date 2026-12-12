'use client';

import { useEffect, useRef } from 'react';

interface PageShellProps {
  bodyHtml: string;
}

export function PageShell({ bodyHtml }: PageShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const handleSubmit = async (event: Event) => {
      const form = event.target as HTMLFormElement | null;
      if (!form || form.tagName !== 'FORM') return;
      event.preventDefault();

      const data = Object.fromEntries(new FormData(form).entries());
      const isNewsletter =
        form.querySelector('input[name="name"]') === null &&
        form.querySelector('textarea') === null;
      const endpoint = isNewsletter ? '/api/newsletter' : '/api/contact';

      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      const originalText = submitBtn?.textContent ?? '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        });
        const json = (await res.json()) as { success?: boolean; message?: string };
        let notice = form.querySelector<HTMLDivElement>('[data-form-notice]');
        if (!notice) {
          notice = document.createElement('div');
          notice.setAttribute('data-form-notice', '1');
          notice.className = 'mt-3 text-sm font-medium text-emerald-500';
          form.appendChild(notice);
        }
        notice.textContent =
          json.message || (res.ok ? 'Submitted successfully.' : 'Submission failed.');
        if (res.ok) form.reset();
      } catch {
        // ignore network error
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    };

    root.addEventListener('submit', handleSubmit);
    return () => root.removeEventListener('submit', handleSubmit);
  }, [bodyHtml]);

  return <div ref={containerRef} dangerouslySetInnerHTML={{ __html: bodyHtml }} />;
}
