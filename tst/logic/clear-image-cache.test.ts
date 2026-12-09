import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clearImageCache } from '../../src/logic/clear-image-cache';

const isbn13 = '9780132350884';
const isbn10 = '080442957X';
const preview = 'a'.repeat(64) + '.png';
const tempSuffix = '.13bf8428-2e36-46a5-9884-25eb783206a6.tmp';
let root: string;
let covers: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), 'shelf-cache-'));
	covers = join(root, 'covers');
});
afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe('clearImageCache', () => {
	it('removes only canonical cache names, including interrupted writes', async () => {
		const previews = join(covers, 'previews');
		await mkdir(previews, { recursive: true });
		const unrelated = [
			'source.pdf',
			'cover.jpg',
			'9780132350885.jpg',
			isbn13 + '.pdf',
			isbn13 + '.jpg.tmp',
			isbn13 + '.jpg.13bf8428-2e36-16a5-9884-25eb783206a6.tmp',
			isbn13 + tempSuffix,
			'0-8044-2957-X.jpg',
		];
		for (const name of [isbn13, isbn10 + '.tif', isbn13 + '.jpg' + tempSuffix, ...unrelated]) {
			await writeFile(join(covers, name), 'cover file');
		}
		const otherPreviews = ['original.pdf', 'page.png', preview + '.tmp', isbn13 + '.jpg'];
		for (const name of [preview, preview + tempSuffix, ...otherPreviews]) {
			await writeFile(join(previews, name), 'preview file');
		}
		await mkdir(join(covers, 'backup'));
		await writeFile(join(covers, 'backup', isbn13 + '.jpg'), 'backup');
		await mkdir(join(previews, 'other'));
		await writeFile(join(previews, 'other', preview), 'unrelated');

		await clearImageCache(covers);
		await clearImageCache(covers);
		expect((await readdir(covers)).sort()).toEqual([...unrelated, 'backup', 'previews'].sort());
		expect((await readdir(previews)).sort()).toEqual([...otherPreviews, 'other'].sort());
		expect(await readFile(join(covers, 'backup', isbn13 + '.jpg'), 'utf8')).toBe('backup');
		expect(await readFile(join(previews, 'other', preview), 'utf8')).toBe('unrelated');
	});

	it('accepts a missing cache and preserves a symlinked covers directory', async () => {
		await clearImageCache(covers);
		const target = join(root, 'external');
		await mkdir(target);
		await writeFile(join(target, isbn13 + '.jpg'), 'external');
		await symlink(target, covers, 'junction');
		await clearImageCache(covers);
		expect((await lstat(covers)).isSymbolicLink()).toBe(true);
		expect(await readFile(join(target, isbn13 + '.jpg'), 'utf8')).toBe('external');
	});

	it('preserves symlinked previews and cache-name links', async () => {
		const target = join(root, 'external');
		await mkdir(target);
		await writeFile(join(target, preview), 'external');
		await mkdir(covers);
		const previews = join(covers, 'previews');
		await symlink(target, previews, 'junction');
		const coverLink = join(covers, isbn13 + '.jpg');
		await symlink(target, coverLink, 'junction');
		await clearImageCache(covers);
		expect((await lstat(coverLink)).isSymbolicLink()).toBe(true);
		expect((await lstat(previews)).isSymbolicLink()).toBe(true);
		expect(await readFile(join(target, preview), 'utf8')).toBe('external');
	});
});
