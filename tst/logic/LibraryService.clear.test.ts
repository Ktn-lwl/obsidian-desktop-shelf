import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdir, mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type DesktopLibrary from '../../src/main';
import { LibraryService } from '../../src/logic/LibraryService';
import type { CatalogFile } from '../../src/model/catalog';
import { enqueuePreview } from '../../src/utils/preview-queue';

let directory: string;
let plugin: DesktopLibrary;
let service: LibraryService;
let coverPath: string;
let previewPath: string;

function createVault(watchedFolders: string[]): DesktopLibrary {
	const catalogDir = join(directory, '.obsidian-desktop-shelf');
	return {
		catalogDir,
		catalogPath: join(catalogDir, 'Catalog.json'),
		imagesDir: join(catalogDir, 'covers'),
		settings: { watchedFolders, onlineLookupEnabled: false, saveDirectory: directory },
	} as unknown as DesktopLibrary;
}

async function expectEmptyCatalog(watchedFolders: string[]): Promise<void> {
	const saved = JSON.parse(await readFile(plugin.catalogPath, 'utf8')) as CatalogFile;
	expect(saved.settings?.watchedFolders).toEqual(watchedFolders);
	expect(saved.data).toEqual({});
	expect(saved.pendingFiles ?? {}).toEqual({});
	expect(saved.scans ?? {}).toEqual({});
	expect(saved.manual?.includedFiles ?? []).toEqual([]);
	expect(saved.manual?.overrides ?? {}).toEqual({});
	expect(saved.manual?.identifications ?? {}).toEqual({});
}

beforeEach(async () => {
	vi.stubGlobal('window', { setTimeout, clearTimeout });
	directory = await mkdtemp(join(tmpdir(), 'shelf-clear-'));
	plugin = createVault([directory]);
	coverPath = join(plugin.imagesDir, '9780306406157.jpg');
	previewPath = join(plugin.imagesDir, 'previews', `${'a'.repeat(64)}.png`);
	await mkdir(join(plugin.imagesDir, 'previews'), { recursive: true });
	const original = join(directory, 'original.pdf');
	const pending = join(directory, 'pending.pdf');
	await writeFile(original, 'original PDF');
	await writeFile(coverPath, 'cover');
	await writeFile(previewPath, 'preview');
	await writeFile(
		plugin.catalogPath,
		JSON.stringify({
			lastUpdated: 1,
			data: { [original]: { filepath: original, title: 'Book', author: 'Ada' } },
			pendingFiles: { [pending]: { filepath: pending, title: 'Pending', author: 'Unknown' } },
			scans: { [original]: { size: 12, mtimeMs: 10 } },
			manual: {
				includedFiles: [original],
				overrides: { [original]: { title: 'Edited' } },
				identifications: {},
			},
			settings: { watchedFolders: [directory] },
		}),
	);
	service = new LibraryService(plugin);
	await service.importCatalog();
});
afterEach(async () => {
	vi.unstubAllGlobals();
	await rm(directory, { recursive: true, force: true });
});

describe('clearing the library', () => {
	it('clears catalog contents and generated images while preserving unrelated files', async () => {
		const legacyCover = join(plugin.imagesDir, '080442957X');
		await writeFile(legacyCover, 'legacy cover');
		const unrelated = [
			join(plugin.catalogDir, 'notes.txt'),
			join(plugin.imagesDir, 'original.pdf'),
			join(plugin.imagesDir, '9780306406158.jpg'), // Incorrect ISBN checksum.
			join(plugin.imagesDir, 'previews', 'page.png'),
		];
		for (const path of unrelated) await writeFile(path, 'keep');
		expect(service.books).toHaveLength(1);
		expect(service.edits.candidates).toHaveLength(1);
		await service.clearLibrary();
		await expectEmptyCatalog([directory]);
		for (const path of [coverPath, legacyCover, previewPath]) {
			await expect(readFile(path)).rejects.toMatchObject({ code: 'ENOENT' });
		}
		for (const path of unrelated) expect(await readFile(path, 'utf8')).toBe('keep');
		expect(await readFile(join(directory, 'original.pdf'), 'utf8')).toBe('original PDF');
		expect(plugin.settings.watchedFolders).toEqual([directory]);
		expect(service.books).toEqual([]);
		expect(service.edits.candidates).toEqual([]);
		expect(service.status).toBe('Library cleared');
		await service.clearLibrary();
		await expectEmptyCatalog([directory]);
	});

	it.each([true, false])(
		'keeps another vault’s latest folder edits on clear and reload (keep added folder: %s)',
		async (keepAddedFolder) => {
			const other = new LibraryService(createVault([]));
			await other.importCatalog();
			const newFolder = join(directory, 'new-folder');
			await other.setWatchedFolder(newFolder, true);
			await other.setWatchedFolder(directory, false);
			if (!keepAddedFolder) await other.setWatchedFolder(newFolder, false);
			expect(plugin.settings.watchedFolders).toEqual([directory]);

			await service.clearLibrary();

			const expected = keepAddedFolder ? [newFolder] : [];
			await expectEmptyCatalog(expected);
			expect(plugin.settings.watchedFolders).toEqual(expected);
			const fresh = createVault([directory]);
			await new LibraryService(fresh).importCatalog();
			expect(fresh.settings.watchedFolders).toEqual(expected);
		},
	);

	it('waits for queued writes and preview generation before deleting files', async () => {
		let finish!: () => void;
		const preview = enqueuePreview(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
		const additional = join(directory, 'additional');
		const write = service.setWatchedFolder(additional, true);
		const clearing = service.clearLibrary();
		expect(service.clearLibrary()).toBe(clearing);
		expect(service.updateCatalog()).toBe(clearing);
		expect(service.isClearing).toBe(true);
		try {
			await write;
			expect(await readFile(coverPath, 'utf8')).toBe('cover');
		} finally {
			finish();
		}
		await preview;
		await clearing;
		await expectEmptyCatalog([directory, additional]);
		await expect(readFile(coverPath)).rejects.toMatchObject({ code: 'ENOENT' });
	});

	it('uses the catalog lock before removing cached data', async () => {
		const lockPath = `${plugin.catalogPath}.lock`;
		const lock = await open(lockPath, 'wx');
		const clearing = service.clearLibrary();
		try {
			await vi.waitFor(() => expect(service.status).toBe('Clearing library…'));
			expect(await readFile(coverPath, 'utf8')).toBe('cover');
		} finally {
			await lock.close();
			await rm(lockPath);
		}
		await clearing;
		await expectEmptyCatalog([directory]);
		await expect(readFile(coverPath)).rejects.toMatchObject({ code: 'ENOENT' });
	});

	it('preserves the catalog and cache when the on-disk folder settings are invalid', async () => {
		const invalid = JSON.stringify({
			lastUpdated: 1,
			data: {},
			settings: { watchedFolders: 1 },
		});
		await writeFile(plugin.catalogPath, invalid);
		await expect(service.clearLibrary()).rejects.toThrow();
		expect(service.isClearing).toBe(false);
		expect(service.books).toHaveLength(1);
		expect(await readFile(coverPath, 'utf8')).toBe('cover');
		expect(await readFile(previewPath, 'utf8')).toBe('preview');
		expect(await readFile(plugin.catalogPath, 'utf8')).toBe(invalid);
	});
});
