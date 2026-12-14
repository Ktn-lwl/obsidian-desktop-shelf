# Desktop Shelf

Keep one PDF bookshelf across your Obsidian vaults. Add the folders where you already store your books, then open a PDF in Obsidian’s built-in viewer alongside your notes. The original files stay where they are.

Requires Obsidian 1.14.2 or newer on desktop. [View Desktop Shelf in the community directory](https://community.obsidian.md/plugins/desktop-shelf).

## Add your first books

1. Open **Settings → Desktop Shelf → Watched folders → Add folder** and choose a folder containing PDFs. Desktop Shelf scans its subfolders too.
2. Select the library icon in the ribbon or run **Desktop Shelf: Open library** from the command palette.
3. Books with a detected ISBN appear on the shelf automatically. If a PDF is missing, open **Add books**. Select **Include** to keep it without an ISBN, or **Assign ISBN** to identify it.
4. Select a book to start reading. After adding more files to a watched folder, select **Refresh** to scan again.

## Browse and edit your library

Search by title, author, ISBN, or filename, and sort by title or author. When a book has no downloaded cover, Desktop Shelf uses its first PDF page as a preview if it can read the file.

Copies with the same ISBN share one shelf entry. Open **Book details** to see each file location, open a particular copy, or select **Show in folder**. Different editions with different ISBNs appear separately.

Select **Edit details** to change a title, author, publisher, or publication year. Edits survive refreshes. Use **Reset** on a field to restore its scanned or online value, then save. To fix a single copy’s identifier, select **Correct ISBN** beside its file location.

## Share a shelf across vaults

By default, Desktop Shelf stores the catalog, covers, and previews in `.obsidian-desktop-shelf` inside your home folder. Vaults on the same computer that use the same **Save directory** share their watched folders, books, and manual edits. Removing a watched folder stops future scans of that folder and keeps its existing entries.

To move an existing shelf, choose a new parent folder in **Settings → Desktop Shelf → Save directory**. Close Obsidian, copy the entire `.obsidian-desktop-shelf` folder into the new location, then reopen Obsidian. Set the same save directory in each vault that should use it.

**Clear library** permanently removes book records, manual edits, covers, and previews from the active shared catalog. Close other vaults using it first. Your PDFs and watched-folder list are preserved. Select **Refresh** to rebuild the shelf.

## Privacy and online lookup

Desktop Shelf works offline by default. It uses desktop filesystem access to read PDFs from your watched folders and write the shared catalog and image cache to your chosen save directory.

To fetch book details and covers, enable **Settings → Desktop Shelf → Online book lookup** in the vault where you want it, then refresh the library. This sends ISBNs to Open Library for metadata and to Google Books for covers. PDF contents and local file paths stay on your computer.

## Bug reports and feature requests

Search for an existing report or open a new one in [Desktop Shelf’s GitHub Issues](https://github.com/Ktn-lwl/obsidian-desktop-shelf/issues).

- **Bug reports:** Include your operating system, Obsidian and Desktop Shelf versions, the steps to reproduce the problem, what you expected, and what happened.
- **Feature requests:** Describe what you’re trying to do and how the proposed change would help. A brief example from your workflow is useful.
