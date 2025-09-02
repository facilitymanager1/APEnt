// SEO & Social Meta Tag Utility
// Generates meta tags and structured data for React/SSR/HTML

export interface MetaTag {
  name?: string;
  property?: string;
  content: string;
}

export function generateMetaTags({
  title,
  description,
  url,
  image,
  twitterCard = 'summary_large_image',
  additional = []
}: {
  title: string;
  description: string;
  url: string;
  image: string;
  twitterCard?: string;
  additional?: MetaTag[];
}): MetaTag[] {
  return [
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: image },
    { property: 'og:url', content: url },
    { name: 'twitter:card', content: twitterCard },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
    ...additional
  ];
}

export function generateJsonLdOrg({
  name,
  url,
  logo
}: {
  name: string;
  url: string;
  logo: string;
}): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
    logo
  });
}
