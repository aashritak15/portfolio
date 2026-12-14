import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Add a project by adding a Markdown file to src/content/work/. */
const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      year: z.number().int(),
      /** One line. */
      description: z.string(),
      tech: z.array(z.string()).default([]),
      links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
      /**
       * Optional screenshot, shown as a hover preview on desktop. Path relative to the .md file.
       * Decorative (the row's text already describes the project), so it needs no alt text.
       */
      image: image().optional(),
      /** Lower numbers come first. Entries without `order` follow, newest year first. */
      order: z.number().optional(),
    }),
});

/** Quotes live in one JSON array; each entry needs a unique `id`. */
const quotes = defineCollection({
  loader: file('src/content/quotes.json'),
  schema: z.object({
    text: z.string(),
    author: z.string(),
    source: z.string().optional(),
  }),
});

export const collections = { work, quotes };
