<div align="center">
  <img src="docs/icon.png" width="82" height="82" alt="Luma PDF moon and book logo">
  <h1>Luma PDF</h1>
  <p><strong>Read papers after dark. Keep every question next to the passage that prompted it.</strong></p>
  <p>Windows 10 &amp; 11 · x64 · Works offline · No account or subscription</p>
  <p><a href="https://github.com/sultdark/LumaPDF/raw/826abb06acece479af67a158c05455a15d5da334/LumaPDF-1.1.0-Windows-x64.zip"><strong>Download for Windows</strong></a> &nbsp; · &nbsp; <a href="#take-notes-and-share-them">How notes work</a> &nbsp; · &nbsp; <a href="#seven-reading-modes">Reading modes</a> &nbsp; · &nbsp; <a href="docs/BUILD.md">Build from source</a></p>
</div>

![Luma PDF in Charcoal mode with two highlights listed by page and a Copy for ChatGPT button](docs/notebook.png)

Luma PDF started with a problem that comes up halfway through a research paper. A bright page feels uncomfortable at night, but a dark filter can change the meaning of a color-coded chart. Choose a reading mode for the text. When you reach a figure, press <kbd>0</kbd> to see its original colors. Press it again to keep reading.

If a number looks wrong, select it and write a question. Luma keeps the quote and page number with your note. You can later copy a single question or export the whole review without changing the PDF.

## Get started

1. Download the [Windows ZIP](https://github.com/sultdark/LumaPDF/raw/826abb06acece479af67a158c05455a15d5da334/LumaPDF-1.1.0-Windows-x64.zip) and choose **Extract All**.
2. Open the extracted folder and double-click **LumaPDF.exe**. Keep the adjacent files and folders together.
3. Try the sample paper, drag in a PDF, or press <kbd>Ctrl</kbd> + <kbd>O</kbd>. You can also choose Luma PDF from Windows **Open with**.

The portable build requires .NET Framework 4.8 and a current [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The executable is unsigned. The [release page](https://github.com/sultdark/LumaPDF/releases/tag/v1.1.0) lists the SHA-256 checksum for the Windows ZIP.

## Take notes and share them

| 1 · Select the exact words | 2 · Write the question |
|:---:|:---:|
| [![Selected numbers beside the Add note button](docs/select.png)](docs/select.png) | [![Note editor with the selection, page number and a question](docs/editor.png)](docs/editor.png) |

Select a passage and click **Add note**. Type your question and press <kbd>Ctrl</kbd> + <kbd>Enter</kbd>. The passage stays highlighted. For a graph, equation or scanned page, use **Notes → Add page note**.

In **Notes**, click a page number to return to the passage. Choose **Edit** to revise or delete a note.

| What you want to share | What to click |
|---|---|
| One quote and question | **Copy** beside that note |
| Every note in page order | **Copy for ChatGPT**, then paste into a chat |
| A file to attach or keep | **Save notes as Markdown** |

The export separates the author's words from your own. Page numbers follow the PDF viewer, which may differ from the printed page labels. [See the complete example export](docs/example-notes.md).

> **Welcome.pdf · Page 2**
>
> **Selected text**  
> The weekday peak is 93 MW, compared with 81 MW on the weekend.
>
> **My note**  
> Check both peaks against the chart. What is the percentage difference relative to the weekend?

**Copy for ChatGPT** puts text on your clipboard. You decide where to paste it. If a question depends on a chart, attach the chart or PDF as well. The export contains text only.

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

## Keyboard shortcuts

| Action | Keys | Action | Keys |
|---|---|---|---|
| Write a note | <kbd>Ctrl + N</kbd> | Save a note | <kbd>Ctrl + Enter</kbd> |
| Toggle notes | <kbd>Ctrl + Shift + N</kbd> | Toggle reading modes | <kbd>M</kbd> |
| Original ↔ last filter | <kbd>0</kbd> | Reading guide | <kbd>G</kbd> |
| Fit width / page | <kbd>W</kbd> / <kbd>F</kbd> | Rotate | <kbd>R</kbd> |
| Find text | <kbd>Ctrl + F</kbd> | Previous / next page | <kbd>←</kbd> / <kbd>→</kbd> |
| Focus / exit | <kbd>F11</kbd> / <kbd>Esc</kbd> | Help and sample PDF | <kbd>F1</kbd> |

## Where your notes live

- Luma reads PDFs locally. It has no document upload, analytics service or AI API connection. WebView2 maintains its own browser profile and may check for updates.
- Notes and quotes are stored in plain text in the local WebView2 profile under `%LOCALAPPDATA%\LumaPDF\WebView`, including notes from password-protected PDFs. Use care on shared PCs.
- Identical copies share notes, even after renaming. An edited PDF is treated as a different document. Export notes before clearing the profile. Markdown is a readable backup and cannot currently be imported.
- Search, copying and passage notes require selectable text. Scans support page notes and color filters. The reader does not perform OCR, edit the original PDF or run embedded PDF scripts.

## Development and feedback

The Windows host uses C# and WebView2. [PDF.js](https://mozilla.github.io/pdf.js/) renders each page. The reading filters and note tools run locally. See the [build and test guide](docs/BUILD.md) and [third-party notices](docs/BUILD.md#components).

[Report a bug or suggest an improvement](https://github.com/sultdark/LumaPDF/issues/new). Include your Windows version and the shortest steps that reproduce the problem. Use the sample PDF if possible and keep private papers and notes out of public issues.
