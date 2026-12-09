import { extname } from 'node:path';
import { normalizeISBN10, normalizeISBN13 } from '../model/isbn';

export const COVER_EXTENSIONS = ['.jpg', '.png', '.webp', '.gif', '.avif', '.bmp', '.tif', '.svg'];

/** Covers use the canonical ISBN alone in old catalogs, or the ISBN and image extension. */
export function isCachedCoverName(name: string): boolean {
	const extension = extname(name);
	if (extension && !COVER_EXTENSIONS.includes(extension)) return false;
	const isbn = name.slice(0, name.length - extension.length);
	return isbn === normalizeISBN10(isbn) || isbn === normalizeISBN13(isbn);
}
