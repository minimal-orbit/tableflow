# TableFlow

Select rows and columns from an HTML table and paste them into a spreadsheet. Save a selection as Excel, CSV, Markdown or JSON. Excel can put each selected table on a separate sheet.

[Website](https://minimal-orbit.github.io/projects/tableflow/) · [Privacy](https://minimal-orbit.github.io/privacy/tableflow/) · [Feedback](https://github.com/minimal-orbit/tableflow/issues) · [Optional support](https://buymeacoffee.com/minimalorbit)

## Install from source

1. Download the repository ZIP and extract it.
2. In Chrome, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**.
3. Choose the `extension` directory containing manifest.json. Open a webpage with a table and click TableFlow.

The popup starts in English. Choose 한국어 from the language menu to switch. The popup follows the system appearance. All features are free.

## What gets exported

TableFlow reads rendered HTML tables in the current page's main document on demand. It collapses whitespace and places merged cell text in the first position. It cannot fetch unloaded rows, paginated results, cross-frame content, PDF tables or canvas grids. Scan again after the page changes. A new scan resets selections. Scans are bounded to one million grid positions and eight million text units.

Copy writes tab-separated text. CSV uses UTF-8 with a BOM. Spreadsheet-like formulas are prefixed with an apostrophe in clipboard and CSV output. Excel stores those values as strings and preserves leading zeros in identifiers. Markdown uses the first selected row as headings. JSON contains arrays of cell strings. Keep the popup open while Excel is being prepared.

## Privacy and permissions

`activeTab` gives temporary access to the invoked tab. `scripting` runs the bundled table reader. Table data stays in memory until the popup closes or the next scan replaces it. Only the language preference persists in extension local storage. Files and clipboard contents are controlled by the user. No analytics, remote processing or accounts. The optional donation link opens Buy Me a Coffee.

## 한국어

현재 웹페이지에서 TableFlow를 열고 필요한 행과 열을 선택하세요. 엑셀용 복사와 Excel, CSV, Markdown, JSON 저장이 가능합니다. 엑셀 파일 하나에 여러 표를 시트별로 저장할 수 있습니다. 표 데이터는 브라우저에서 처리하며 모든 기능은 무료입니다. [한국어 안내](https://minimal-orbit.github.io/ko/projects/tableflow/)

## Dependencies

JSZip 3.10.1 and its compression dependencies are bundled locally. See [JSZip](extension/vendor/LICENSE.markdown) and [pako](extension/vendor/PAKO-LICENSE.txt) notices.

Minimal Orbit · Less code. More clarity.
