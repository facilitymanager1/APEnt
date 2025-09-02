import React, { ReactNode } from 'react';
import Head from 'next/head';
import { generateMetaTags, generateJsonLdOrg, MetaTag } from '@apent/common/src/seoUtils';

type SeoLayoutProps = {
  title: string;
  description: string;
  url: string;
  image: string;
  children: ReactNode;
};

export const SeoLayout = ({ title, description, url, image, children }: SeoLayoutProps) => {
  const metaTags: MetaTag[] = generateMetaTags({ title, description, url, image });
  const jsonLd = generateJsonLdOrg({ name: 'APEnt', url, logo: 'https://apent.example.com/logo.png' });

  return (
    <>
      <Head>
        <title>{title}</title>
        <link rel="canonical" href={url} />
        {metaTags.map((tag, i) =>
          tag.name ? (
            <meta key={i} name={tag.name} content={tag.content} />
          ) : (
            <meta key={i} property={tag.property} content={tag.content} />
          )
        )}
        {/* GA4, Facebook Pixel, LinkedIn, Twitter tags (see AGENT.md for snippets) */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      </Head>
      {children}
    </>
  );
};
