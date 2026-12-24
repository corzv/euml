type Two = { es: string; en: string };
export interface AreaMeta { id: string; slug: string; title: Two; description: Two }
export interface TopicMeta extends AreaMeta { area: string }
export const AREA_META: AreaMeta[];
export const TOPIC_META: TopicMeta[];
export const HOME_META: { title: Two; description: Two };
export const LIBRARY_PATHS: string[];
export const PUBLISHED: string;
export function topicPath(t: { slug: string }): string;
export function areaPath(a: { slug: string }): string;
export const PATTERN_TOPIC: Record<string, string>;
export function patternPath(id: string): string;
