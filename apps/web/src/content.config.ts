// Texto de la documentación de cada patrón. El diagrama se toma de @euml/patterns por su código;
// los ids de `highlight` y `roles` son los ids de los elementos del diagrama.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const level = z.number().int().min(1).max(3);

const patrones = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/patrones' }),
  schema: z.object({
    summary: z.string(),
    date: z.coerce.date(),
    complexity: level,
    cost: level,
    latency: level,
    problem: z.string(),
    solution: z.string(),
    tip: z.string(),
    when: z.array(z.string()),
    avoid: z.array(z.string()),
    steps: z.array(z.object({ text: z.string(), highlight: z.array(z.string()) })),
    roles: z.record(z.string(), z.string()),
    related: z.array(z.string()).default([]),
  }),
});

export const collections = { patrones };
