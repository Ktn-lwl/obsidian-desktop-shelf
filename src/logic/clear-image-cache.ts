import { lstat, readdir, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { isCachedCoverName } from './cover-files';

const PREVIEW_NAME = /^[0-9a-f]{64}\.png$/;
const TEMP_SUFFIX = /\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.tmp$/;

function isCacheFile(name: string, previews: boolean): boolean {
	const finalName = name.replace(TEMP_SUFFIX, '');
	if (previews) return PREVIEW_NAME.test(finalName);
	// Only covers written with an image extension use the UUID temp-file format.
	if (name !== finalName && !extname(finalName)) return false;
	return isCachedCoverName(finalName);
}

async function clearDirectory(directory: string, previews: boolean): Promise<void> {
	let entries;
	try {
		if (!(await lstat(directory)).isDirectory()) return;
		entries = await readdir(directory, { withFileTypes: true });
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
		throw error;
	}
	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isFile() && isCacheFile(entry.name, previews)) {
			await rm(path, { force: true });
		} else if (!previews && entry.name === 'previews' && entry.isDirectory()) {
			await clearDirectory(path, true);
		}
	}
}

export function clearImageCache(coversDir: string): Promise<void> {
	return clearDirectory(coversDir, false);
}
