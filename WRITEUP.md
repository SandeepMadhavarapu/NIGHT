# First Night

## The night after discharge

A family leaves hospital with a discharge sheet and a bag of bottles. The sheet is the plan. The bottles are what is actually in the house. On the first night, a wrong bottle or a guessed dose is the failure.

Forster and colleagues found adverse events in 19% of patients after discharge; 66% of those events were drug-related. AHRQ reported 13.9 readmissions per 100 hospital stays in 2016–2020. First Night does not try to be a medical chatbot. It quotes the sheet, then checks the bag against that sheet.

## What the code owns

- A medicine line is kept only when it has a name, a dose number, and a unit.
- The night card copies the sheet line. It does not rewrite the dose.
- A line such as "Lisinopril as directed" is left off the card. No dose is guessed.
- A blurred or empty page is refused. The card is not built.
- A bottle is a claim. The verdict is MATCH, DIFFERENT DOSE, STOPPED, ALLERGY CONFLICT, DUPLICATE, NOT ON SHEET, MISSING FROM BAG, DOSE UNREADABLE, or UNREADABLE.
- Missed-dose advice appears only when the sheet has that line.
- Timing chips copy phrases already on the sheet line, such as "once daily in the morning". They do not invent a clock time.
- OCR may repair a split unit such as "40 m g" into "40 mg". It does not change the number.

OCR may read a photo. Code decides. The model is not asked to write the plan.

## Eval

Tuned sheets live in `fixtures/tuned`. Held-out sheets live in `fixtures/held-out` and were not used to write the parser.

`npm run eval` scores status, exact medicines, call-if counts, missed-dose presence, card citations, and bag verdicts. Invented medicines and invented doses must be 0.

## Demo path

1. Open the heart sample, or the heart sample photo.
2. The night card lists furosemide 40 mg, lisinopril 10 mg, and metformin 500 mg, each with the sheet line.
3. Check the sample bag. Furosemide 20 mg is a different dose. Ibuprofen is listed under stop.
4. Incomplete dose leaves lisinopril off the card.
5. An unreadable page refuses the card.
6. The eval page shows the held-out score.

This demo uses made-up sheets. It does not diagnose, change a dose, or replace a clinician.
