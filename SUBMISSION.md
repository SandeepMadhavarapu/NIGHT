# First Night | AI for Social Good

The discharge sheet says 40 mg. The bottle says 20 mg. First Night shows a family where the two disagree and prepares questions for a pharmacist.

[Try the fictional case](https://first-night.vercel.app) · [Source](https://github.com/SandeepMadhavarapu/NIGHT)

## Why we built it

Imagine coming home with a discharge sheet and a bag containing both old and new bottles. Which labels need a second look? A caregiver can compare the instructions and labels side by side, with a citation back to the line that triggered each flag.

## See it in 30 seconds

Click **Try the 30-second demo**. Look for two different problems. The furosemide strength differs from the sheet, and ibuprofen appears under STOP. Open the night card to inspect the original lines. The demo uses prepared text so anyone can reproduce the comparison. To try recognition, open Read the sheet and select an example photo.

## How it works

Tesseract OCR transcribes images. The app pauses for a visual check because a dropped decimal can survive every downstream text check. Code then compares literal instructions against labels and withholds ambiguous doses. Scanned PDFs use OCR, while text PDFs use PDF.js. The comparison also checks form, concentration and route, and flags disagreements between barcodes and printed labels.

## Evidence and limits

Across 27 synthetic text sheets, the parser matched 35 expected medicines. All 28 expected bag verdicts matched. An additional eight sheets yielded five ready and three requiring review. A stress test revealed a bug that withheld 12 valid decimal examples. After fixing the citation check, the parser retained 40 of 40 valid strengths and withheld all 240 ambiguous examples in the expanded test. Run `npm run stress` to reproduce. These are engineering tests. We have no clinical validation or measured patient outcomes. Use fictional data only.

## Built during ForgeHacks

The event build includes the web app, parser, bag comparison, source checks, pharmacist packet, evaluation and guided example. Third-party tools are credited in THIRD_PARTY.md.
