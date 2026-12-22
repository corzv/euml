import type { EumlDocument } from '@euml/core';
export interface LibraryTopic { id: string; slug: string; area: string; name: string; scene: string; summary: string; hero: string; html: string; md: string; minutes: number; docs: { name: string; doc: EumlDocument }[] }
export interface LibraryArea { id: string; slug: string; name: string; text: string; html: string; topics: { name: string; path: string }[] }
export interface Library { home: string; search: { n: string; e: string; c: string; h: string }[]; areas: LibraryArea[]; topics: LibraryTopic[] }
export function library(lang: 'en' | 'es'): Library;
