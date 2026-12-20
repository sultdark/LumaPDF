<div align="center">
  <img src="docs/icon.png" width="82" height="82" alt="Luma PDF moon and book logo">
  <h1>Luma PDF</h1>
  <p><strong>Read comfortably after dark. Write notes directly beneath the words you select.</strong></p>
  <p>Created by <strong>Sult</strong></p>
  <p>Android 10+ · Windows 10 &amp; 11 x64 · Works offline · No account or subscription</p>
  <p><a href="https://github.com/sultdark/LumaPDF/raw/68e1c63cf2e5aef79b282a0537384406fab213fc/LumaPDF-1.0.0-Android.apk"><strong>Download for Android</strong></a> &nbsp; · &nbsp; <a href="https://github.com/sultdark/LumaPDF/raw/23973c54b6fe916ea344fd3eb114a461003628d9/LumaPDF-1.3.0-Windows-x64.zip"><strong>Download for Windows</strong></a> &nbsp; · &nbsp; <a href="#take-notes-and-share-them">How notes work</a> &nbsp; · &nbsp; <a href="#seven-reading-modes">Reading modes</a> &nbsp; · &nbsp; <a href="docs/BUILD.md">Build from source</a></p>
</div>

![Luma PDF with the inline editor on line 6, two saved notes and the Save PDF with notes button](docs/example.png)

[Open the example PDF with two saved notes](docs/example-with-notes.pdf) · [See the same notes as Markdown](docs/example-notes.md)

Luma PDF is an offline reader for Android and Windows. Use it for books, articles and research papers. Open a PDF, choose a comfortable color pair and select any passage to start writing. Each note remembers the page, the line numbers and the exact words you selected.

When a chart relies on color, press <kbd>0</kbd> to see the original page. Press it again to return to your reading mode.

## Samsung Galaxy and other Android devices

[Download the signed Android APK](https://github.com/sultdark/LumaPDF/raw/68e1c63cf2e5aef79b282a0537384406fab213fc/LumaPDF-1.0.0-Android.apk) · [Android guide and checksum](android/README.md)

Open the APK from **My Files → Downloads** and choose **Install**. Luma PDF requires Android 10 or later and a current Android System WebView. Tap **Open PDF** or share a PDF from another app. Pinch to zoom, tap **Aa** to adjust colors, and tap a line number to write a note.

<p align="center">
  <img src="docs/android-reader.png" width="29%" alt="Luma PDF in Cream mode on a phone">
  <img src="docs/android-modes.png" width="29%" alt="Choosing a reading mode on Android">
  <img src="docs/android-notes.png" width="29%" alt="Notes and export controls on Android">
</p>

To move your notes between phone and PC, choose **Notes → Save PDF with notes** and open the new copy on the other device. Local notes do not sync automatically. Export them before uninstalling or clearing app data.

## Get started on Windows

1. Download the [Windows ZIP](https://github.com/sultdark/LumaPDF/raw/23973c54b6fe916ea344fd3eb114a461003628d9/LumaPDF-1.3.0-Windows-x64.zip) and choose **Extract All**.
2. Open the extracted folder and double-click **LumaPDF.exe**. Keep the adjacent files and folders together.
3. Try the sample paper, drag in a PDF, or press <kbd>Ctrl</kbd> + <kbd>O</kbd>. You can also choose Luma PDF from Windows **Open with**.

The portable build requires .NET Framework 4.8 and a current [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The executable is unsigned. The [release page](https://github.com/sultdark/LumaPDF/releases/tag/v1.3.0) lists the SHA-256 checksum for the Windows ZIP.

## Take notes and share them

### Save one PDF with the comments inside

Open **Notes** and choose **Save PDF with notes**, or press <kbd>Ctrl + S</kbd>. Pick a new filename such as **Article-notes.pdf**. Luma saves a separate copy in the original page colors. Share that one file. The recipient can open the highlights and page comments in a PDF reader that supports annotations.

Open the copy in Luma PDF to keep editing. Export another copy after making changes. Reading filters and margin numbers stay in the app. Page and line references travel with the comments. For protected or digitally signed files, use **Save Markdown**.


### Select a few words or click a line number

Every page starts at line 1. Drag over the words you want to keep, then type in the small box under the selection. Click a number in the margin to select a complete line. The paper stays visible while you write.

- **Save** or <kbd>Ctrl + Enter</kbd> adds the note to the Notes panel. Clicking elsewhere also saves a nonempty note.
- **Esc** or the **×** cancels the draft.
- **Ctrl + C** copies the selected passage before you start typing.
- **Notes → Add page note** lets you comment on a chart, photograph or scan.

| Select a passage | Write under the selection |
|:---:|:---:|
| [![Empty inline editor](docs/select.png)](docs/select.png) | [![Note in progress](docs/editor.png)](docs/editor.png) |

### Return to the exact passage

Click a reference such as **Page 2 · Lines 16–17** in Notes to jump to the highlight. Saved lines are marked in amber. The pencil icon opens the same small box for revising or deleting a note. Click a quote to expand it. With four or more notes, search across your comments, quotes and line references.

![The Notes panel in Charcoal mode with two saved passages and their matching page and line references](docs/notebook.png)

| What you want to share | What to click |
|---|---|
| The document with comments | **Save PDF with notes** |
| A single quote and note | The copy icon beside it |
| All notes in page order | **Copy all notes** |
| A readable file to share or keep | **Save Markdown** |

[View the sample export](docs/example-notes.md). Each entry separates the quoted passage from your comment. The Markdown file contains text only. You choose where to send it.

Page numbers follow the viewer and may differ from printed labels. Line numbers come from the PDF's text positions. They stay the same as you zoom or rotate. Unusual layouts and dense tables can group lines differently, so check the quote alongside the number. Image-only scans need a text layer for line numbering.

## Seven reading modes

| Cream · warm paper | Charcoal · low light |
|:---:|:---:|
| [![Warm cream page with dark lettering](docs/cream.png)](docs/cream.png) | [![Same page in the Charcoal reading mode](docs/charcoal.png)](docs/charcoal.png) |

| Key | Mode | Text / page | Try it for |
|:---:|---|---|---|
| 1 | **Normal** | Original colors | Figures, photographs and maps |
| 2 | **Proofreading** | `#000000` / `#FFFFFF` | Faint type and fine details |
| 3 | **Cream** | `#242424` / `#F5EEDC` | A warmer alternative to a bright white page |
| 4 | **Peach** | `#000000` / `#EDD1B0` | Comparing a published warm background with Cream |
| 5 | **Charcoal** | `#F2F2F2` / `#1A1A1A` | Light type against dark gray |
| 6 | **Midnight** | `#FFFFFF` / `#000000` | White type against pure black |
| 7 | **Custom** | Your own colors | Fine-tuning the page and text separately |

The color pairs describe pure black text on white paper at zero dimming. **Page dimming** lowers the brightness of the document without changing the rest of the screen. **Keep color accents** preserves some color differences, but filters still affect figures. Use Normal to check anything that relies on color.

<details>
<summary><strong>What the studies actually measured</strong></summary>

The studies looked at different outcomes, including error detection, reading speed and visual fatigue. They do not establish one best color pair for every reader.

- **Proofreading.** [Buchner & Baumgartner (2007)](https://doi.org/10.1080/00140130701306413) found better proofreading with dark text on a light background in both dark and office lighting. The extra contrast adjustment is a Luma design choice.
- **Cream.** [Piepenbrock, Mayr & Buchner (2014)](https://doi.org/10.1080/00140139.2014.948496) linked light backgrounds with smaller pupils and better proofreading. Luma's warm shade is an adaptation.
- **Peach.** [Rello & Bigham (2017)](https://doi.org/10.1145/3132525.3132546) compared ten colored backgrounds in 341 participants. Peach was among the faster options. The experiment did not compare it with white or focus on nighttime use.
- **Charcoal.** [Xie et al. (2021)](https://doi.org/10.1109/ACCESS.2021.3061770) tested the gray pair used here in a high-contrast dark condition. Eye measurements favored dark mode at night, while participants reported less fatigue in light mode.
- **Midnight.** [Muhamad & Mokhtar (2024)](https://doi.org/10.31584/jhsmr.20241095) found faster average reading on black in 30 young adults. Reading errors were similar. Room lighting was 200 lux.

The reader includes these references under **Reading modes → Studies & colors**.

</details>

## Windows keyboard shortcuts

| Action | Keys | Action | Keys |
|---|---|---|---|
| Write a note | <kbd>Ctrl + N</kbd> | Save a note | <kbd>Ctrl + Enter</kbd> |
| Toggle notes | <kbd>Ctrl + Shift + N</kbd> | Toggle reading modes | <kbd>M</kbd> |
| Original ↔ last filter | <kbd>0</kbd> | Reading guide | <kbd>G</kbd> |
| Fit width / page | <kbd>W</kbd> / <kbd>F</kbd> | Rotate | <kbd>R</kbd> |
| Find text | <kbd>Ctrl + F</kbd> | Previous / next page | <kbd>←</kbd> / <kbd>→</kbd> |
| Focus / exit | <kbd>F11</kbd> / <kbd>Esc</kbd> | Help and sample PDF | <kbd>F1</kbd> |

## Where your notes live on Windows

- Luma reads PDFs locally. It has no document upload, analytics or cloud service. WebView2 maintains its own browser profile and may check for updates.
- Notes and quotes are stored in plain text in the local WebView2 profile under `%LOCALAPPDATA%\LumaPDF\WebView`, including notes from password-protected PDFs. Use care on shared PCs.
- Identical copies share notes, even after renaming. An edited PDF is treated as a different document. Save a PDF with notes before clearing the profile. Markdown is a readable backup and cannot currently be imported.
- Search, copying and passage notes require selectable text. Scans support page notes and color filters. The reader does not perform OCR, edit the original PDF or run embedded PDF scripts.

## Development and feedback

The [Android host](android/README.md) uses Java and Android System WebView. The Windows host uses C# and WebView2. [PDF.js](https://mozilla.github.io/pdf.js/) renders each page. The reading filters and note tools run locally. See the [build and test guide](docs/BUILD.md) and [third-party notices](docs/BUILD.md#components).

[Report a bug or suggest an improvement](https://github.com/sultdark/LumaPDF/issues/new). Include your Android or Windows version and the shortest steps that reproduce the problem. Use the sample PDF if possible and keep private papers and notes out of public issues.
