import { useEffect } from 'react';
import { SITE_URL } from './constants';

export interface SeoInput {
  title: string;
  description?: string;
  path?: string;
  noindex?: boolean;
  ogType?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSeo({
  title,
  description,
  path = '/',
  noindex,
  ogType = 'website',
  ogImage,
  jsonLd = null,
}: SeoInput): void {
  useEffect(() => {
    document.title = title;
    document.documentElement.lang = 'bn';
    const url = `${SITE_URL}${path}`;
    if (description) setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    if (description) setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:type', ogType);
    setMeta('name', 'twitter:card', ogImage ? 'summary_large_image' : 'summary');
    setMeta('name', 'twitter:title', title);
    if (description) setMeta('name', 'twitter:description', description);
    if (ogImage) {
      setMeta('property', 'og:image', ogImage);
      setMeta('name', 'twitter:image', ogImage);
    }
    if (noindex) {
      setMeta('name', 'robots', 'noindex, nofollow');
    } else {
      const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (robots) robots.remove();
    }
    setCanonical(url);

    let scripts: HTMLScriptElement[] = [];
    if (jsonLd) {
      const items = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      scripts = items.map((item) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.textContent = JSON.stringify(item);
        document.head.appendChild(script);
        return script;
      });
    }
    return () => {
      for (const script of scripts) script.remove();
    };
  }, [title, description, path, noindex, ogType, ogImage, jsonLd]);
}
