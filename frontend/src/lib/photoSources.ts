/**
 * Provenance of the photos shown by the platform, from data/heritage_dataset/metadata_manifest.json.
 * Archive photos are real At-Turaif photos with a licence that requires attribution. Photos with no
 * documented source are flagged instead of being presented as documented.
 */
import sources from './data/photo_sources.json';

export interface PhotoSource {
  source: string | null;
  license?: string;
  url?: string;
  place_ar?: string;
}

export function photoSource(src?: string | null): PhotoSource | null {
  if (!src || src.startsWith('data:')) return null; // the inspector's own upload
  const name = decodeURIComponent(src.split('?')[0].split('/').pop() || '');
  return (sources as Record<string, PhotoSource>)[name] ?? null;
}
