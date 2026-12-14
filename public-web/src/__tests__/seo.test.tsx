import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSeo } from '@/lib/seo';

function SeoProbe({ noindex, withJsonLd }: { noindex?: boolean; withJsonLd?: boolean }) {
  useSeo({
    title: 'শিরোনাম',
    description: 'বিবরণ',
    path: '/learn',
    noindex,
    jsonLd: withJsonLd ? { '@context': 'https://schema.org', '@type': 'Organization' } : null
  });
  return <div>probe</div>;
}

describe('useSeo', () => {
  it('sets document title, description and canonical', () => {
    render(<SeoProbe />);
    expect(document.title).toBe('শিরোনাম');
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('বিবরণ');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('/learn');
    expect(document.documentElement.lang).toBe('bn');
  });

  it('adds robots noindex when requested and removes it otherwise', () => {
    const { unmount } = render(<SeoProbe noindex />);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    unmount();

    render(<SeoProbe />);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('injects JSON-LD and removes it on unmount', () => {
    const { unmount } = render(<SeoProbe withJsonLd />);
    const script = document.head.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(script?.textContent).toContain('Organization');
    unmount();
    expect(document.head.querySelector('script[type="application/ld+json"]')).toBeNull();
  });
});

describe('privacy guard', () => {
  it('rendered public markup contains no Bangladeshi phone numbers', () => {
    const { unmount } = render(<SeoProbe />);
    expect(document.body.innerHTML).not.toMatch(/\+8801[3-9]\d{8}/);
    unmount();
  });
});
