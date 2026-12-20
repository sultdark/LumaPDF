# Build Luma PDF on Windows

Use Windows 10 or 11 x64 with .NET Framework 4.8, WebView2, Python 3.10 or later and PowerShell. A normal user account is sufficient. The [Windows download](https://github.com/sultdark/LumaPDF/releases/latest) already includes the compiled host and local reader assets.

## Build from a checkout

Run these commands from the repository root. The first two commands use the internet to install the build dependency and fetch the pinned runtime files.

```powershell
python -m pip install requests
python deps.py
.\build.ps1
python package.py
```

Open `LumaPDF\LumaPDF.exe` to run the reader. The portable ZIP is under `dist`. Keep the reader directory alongside the executable. Launching the HTML directly skips the Windows integration.

The build uses the 64-bit C# compiler included with .NET Framework. The project already contains the sample PDF and app icon. You only need `sample.py` to regenerate those assets, which requires Windows fonts, ReportLab and Poppler's `pdftoppm`.

## How the reader works

| Location | Responsibility |
|---|---|
| [Luma.cs](../Luma.cs) | Windows host, PDF launch arguments, clipboard and Markdown save dialog |
| [reader.js](../LumaPDF/reader/reader.js) | PDF.js viewer, passwords, search, zoom, rotation and shortcuts |
| [modes.js](../LumaPDF/reader/modes.js) | Color filtering, study notes, contrast calculation and display preferences |
| [lines.js](../LumaPDF/reader/lines.js) | Group text runs into numbered lines and link them to selection offsets |
| [pdf-notes.js](../LumaPDF/reader/pdf-notes.js) | PDF highlight coordinates, comments and editable copies |
| [notes.js](../LumaPDF/reader/notes.js) | Text selections, highlights, note storage and Markdown formatting |
| [index.html](../LumaPDF/reader/index.html) | Local interface and content security policy |

The viewer computes a SHA-256 digest of the PDF bytes to identify the local notebook. It stores quote text, page numbers and offsets separately from the PDF. If text is laid out again, the reader checks the saved text against the selection offsets. It only uses a fallback match when the passage occurs once on that page.

Line numbers use the original PDF viewport, independent of the current zoom. The reader groups nearby baselines and looks for a repeated gap between columns. It processes visible pages and pages with saved notes on demand. A selected passage maps to the text runs it overlaps. Image-only pages support page notes. Complex layouts can require checking the quote alongside the reference.

PDF export uses a separate unrotated text layer for each annotated page. Highlight annotations contain standard quadrilaterals and comments. Page notes use text annotations. Each also stores Luma selection offsets and quote text for editing. When opening a Luma export, the reader removes its own annotations from an in-memory copy and displays them through the notebook. The original file stays untouched.

## Test

Run tests in a development checkout. The tests generate temporary documents, example notes and screenshots. They use a temporary Chromium profile and a server bound to the local loopback interface.

```powershell
python -m pip install playwright pillow reportlab pypdf
python -m playwright install chromium
python make_checks.py
python -X utf8 test_ui.py
python -X utf8 test_files.py
python -X utf8 test_notes.py
python -X utf8 test_lines.py
python -X utf8 test_export.py
```

The tests cover the inline editor, two-column numbering, duplicate text, rotation, clicking a line, all seven modes, search across 50 pages, invalid documents, password retry and cancellation, selection highlights, notebook persistence, edits, Arabic and German text, and agreement between copied notes and the Markdown download.

For the native Windows integration, open the executable with the included sample. Select text, save a note, copy it into a text editor, then save the Markdown file. Compare the quote and page number. Repeat after reopening the sample. The Chromium tests exercise the browser fallback for copying and downloading. The Windows build uses the system clipboard and Save As dialog.

An optional `.\build.ps1 -TestBuild` produces a hidden test host called `Check.exe`. Run it from the `LumaPDF` directory with the sample only. It writes previews and a log one level above the executable. The portable ZIP excludes this development binary.

## Components

- [pdf-lib 1.17.1](https://www.npmjs.com/package/pdf-lib/v/1.17.1) writes PDF annotations locally. The distribution includes its MIT license at reader/pdflib/LICENSE.md.
- [Mozilla PDF.js 6.5.438](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438) provides the compatibility viewer, worker and runtime data. Its Apache 2.0 license is bundled at `reader/pdfjs/LICENSE`. The character maps, fonts, color profiles and WebAssembly modules include their own notices.
- [Microsoft WebView2 SDK 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) provides the managed controls and x64 loader. The ZIP includes Microsoft's license and notice files in `licenses`.
- [deps.py](../deps.py) verifies the package digests before extracting the runtime files. Keep the PDF.js worker, viewer and library on the same release.

The component licenses apply to their respective files. This repository does not currently specify a separate license for the original Luma PDF code.
