export { discoverConfig, createConnection, type DBConfig } from './mysql-client';
export { parseWPConfig, type WPConfig } from './wp-config-parser';
export { AppDB } from './app-db';
export type { PatternRow, PostRow, UpsertPostInput, Stats } from './app-db';
export { getVCPosts, getPostMeta, getPostLanguage, getTranslationPairId, saveConvertedContent } from './wp-queries';
export type { WPPost } from './wp-queries';
