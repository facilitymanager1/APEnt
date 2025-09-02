// Express middleware to inject SEO/meta/social tags into HTML responses
import { Request, Response, NextFunction } from 'express';
import { generateMetaTags, generateJsonLdOrg } from './seoUtils';

export function seoMiddleware({
  title,
  description,
  url,
  image
}: {
  title: string;
  description: string;
  url: string;
  image: string;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const metaTags = generateMetaTags({ title, description, url, image });
    const jsonLd = generateJsonLdOrg({ name: 'APEnt', url, logo: image });
    res.locals.seo = {
      title,
      metaTags,
      jsonLd
    };
    next();
  };
}

// Usage in Express route:
// app.use(seoMiddleware({ title: 'Home', description: '...', url: '...', image: '...' }));
// Then in your template, inject res.locals.seo.title/metaTags/jsonLd
