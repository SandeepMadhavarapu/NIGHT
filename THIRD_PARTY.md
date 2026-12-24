# Third-party libraries

First Night uses maintained open-source libraries to read pages and bottles. None of these libraries choose a dose.

| Library | GitHub | License | Role |
| --- | --- | --- | --- |
| tesseract.js | naptha/tesseract.js | Apache-2.0 | OCR for photos and scanned PDFs |
| sharp | lovell/sharp | Apache-2.0 | Photo cleanup and deskew before OCR |
| pdfjs-dist | mozilla/pdf.js | Apache-2.0 | PDF text extraction and page render |
| @napi-rs/canvas | Brooooooklyn/canvas | MIT | Node canvas for scanned PDF pages |
| @zxing/library | zxing-js/library | Apache-2.0 | Bottle barcode decode |
| bwip-js | metafloor/bwip-js | MIT | Sample barcode fixtures only |

Medication-reconciliation apps found on GitHub were not copied. Most were old, unlicensed, or asked a model to write the plan. Live openFDA lookups were also left out, because a label strength is not the prescribed dose.

Sample barcodes use made-up codes that start with `99999`. They are not real NDC numbers.
