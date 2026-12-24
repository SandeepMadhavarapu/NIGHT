const sheetText = document.querySelector("#sheet-text");
const bottleText = document.querySelector("#bottle-text");
const card = document.querySelector("#card");
const sheetStatus = document.querySelector("#sheet-status");
const verdicts = document.querySelector("#verdicts");
const evalGrid = document.querySelector("#eval-grid");
const evalFailures = document.querySelector("#eval-failures");
const sheetPreview = document.querySelector("#sheet-preview");
const ocrMeta = document.querySelector("#ocr-meta");
const bagSummary = document.querySelector("#bag-summary");
const sheetSource = document.querySelector("#sheet-source");

let currentSheet = "";
let currentReceipt = null;
let currentCard = [];
let pendingConflicts = [];

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", async () => {
    const response = await fetch(button.dataset.sample);
    sheetText.value = await response.text();
    sheetPreview.hidden = true;
    ocrMeta.hidden = true;
    await buildCard();
  });
});

document.querySelectorAll("[data-photo]").forEach((button) => {
  button.addEventListener("click", async () => {
    showTab("sheet");
    sheetStatus.textContent = "Reading the sample photo…";
    const response = await fetch(button.dataset.photo);
    const blob = await response.blob();
    showPreview(blob);
    const photo = await readPhoto(blob);
    sheetText.value = photo.text;
    setOcrMeta(photo.confidence);
    await buildCard();
  });
});

document.querySelectorAll("[data-pdf]").forEach((button) => {
  button.addEventListener("click", async () => {
    showTab("sheet");
    const response = await fetch(button.dataset.pdf);
    const blob = await response.blob();
    await readSheetFile(blob);
  });
});

bindDrop("#sheet-drop", "#sheet-photo", async (file) => {
  await readSheetFile(file);
});

bindDrop("#bottle-drop", "#bottle-photo", async (file) => {
  const bottle = await readBottlePhoto(file);
  if (bottle.conflict) {
    pendingConflicts.push(bottle);
    bottleText.value = [bottleText.value.trim(), ""].filter(Boolean).join("\n");
    return;
  }
  if (bottle.bottleText) {
    bottleText.value = [bottleText.value.trim(), bottle.bottleText].filter(Boolean).join("\n");
  }
});

document.querySelector("#build-card").addEventListener("click", buildCard);
document.querySelector("#print-card").addEventListener("click", () => window.print());
document.querySelector("#guided-demo").addEventListener("click", runGuidedDemo);
document.querySelector("#download-card").addEventListener("click", downloadCard);
document.querySelector("#download-receipt").addEventListener("click", downloadReceipt);

document.querySelector("#load-wrong-bag").addEventListener("click", () => {
  pendingConflicts = [];
  bottleText.value = [
    "FUROSEMIDE 20 MG tablets",
    "LISINOPRIL 10 MG",
    "METFORMIN 500 MG",
    "IBUPROFEN 200 MG",
  ].join("\n");
});

document.querySelector("#load-bag-photos").addEventListener("click", async () => {
  pendingConflicts = [];
  const photos = [
    "/fixtures/photos/furosemide-20.png",
    "/fixtures/photos/lisinopril-10.png",
    "/fixtures/photos/metformin-500.png",
    "/fixtures/photos/ibuprofen-200.png",
  ];
  const lines = [];
  for (const path of photos) {
    const blob = await (await fetch(path)).blob();
    lines.push((await readPhoto(blob)).text.replace(/\s+/g, " ").trim());
  }
  bottleText.value = lines.join("\n");
  await checkBag();
});

document.querySelector("#load-bag-barcodes").addEventListener("click", async () => {
  pendingConflicts = [];
  const photos = [
    "/fixtures/photos/barcode-99999000101.png",
    "/fixtures/photos/barcode-99999000301.png",
    "/fixtures/photos/barcode-99999000401.png",
    "/fixtures/photos/barcode-99999000501.png",
  ];
  const lines = [];
  for (const path of photos) {
    const blob = await (await fetch(path)).blob();
    const bottle = await readBottlePhoto(blob);
    if (bottle.conflict) pendingConflicts.push(bottle);
    else if (bottle.bottleText) lines.push(bottle.bottleText);
  }
  bottleText.value = lines.join("\n");
  await checkBag();
});

document.querySelector("#load-label-conflict").addEventListener("click", async () => {
  pendingConflicts = [];
  const blob = await (await fetch("/fixtures/photos/barcode-conflict.png")).blob();
  const bottle = await readBottlePhoto(blob);
  if (bottle.conflict) pendingConflicts.push(bottle);
  bottleText.value = "";
  await checkBag();
});

document.querySelector("#check-bag").addEventListener("click", checkBag);
document.querySelector("#run-eval").addEventListener("click", runEval);

function showTab(name) {
  document.querySelectorAll(".rail-step").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === name);
  });
  document.querySelectorAll(".stage").forEach((panel) => panel.classList.add("hidden"));
  const stage = document.querySelector(`#${name}`);
  stage.classList.remove("hidden");
  stage.scrollIntoView({ behavior: "smooth", block: "start" });
}

function bindDrop(dropSelector, inputSelector, onFile) {
  const drop = document.querySelector(dropSelector);
  const input = document.querySelector(inputSelector);
  input.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (file) await onFile(file);
  });
  drop.addEventListener("dragover", (event) => event.preventDefault());
  drop.addEventListener("drop", async (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) await onFile(file);
  });
}

function showPreview(blob) {
  if (!blob.type.startsWith("image/")) {
    sheetPreview.hidden = true;
    return;
  }
  sheetPreview.src = URL.createObjectURL(blob);
  sheetPreview.hidden = false;
}

function setOcrMeta(confidence, source) {
  ocrMeta.hidden = false;
  if (source === "pdf-text") {
    ocrMeta.textContent = "PDF text was extracted. The card still quotes only parsed sheet lines.";
    return;
  }
  ocrMeta.textContent = `Photo read with OCR confidence ${Math.round(confidence)}. The card still quotes only parsed sheet lines.`;
}

async function readSheetFile(file) {
  showPreview(file);
  if (file.type === "application/pdf" || file.name?.endsWith(".pdf")) {
    const pdf = await readPdf(file);
    sheetText.value = pdf.text;
    setOcrMeta(pdf.confidence ?? 0, pdf.source);
    await buildCard();
    return;
  }
  const photo = await readPhoto(file);
  sheetText.value = photo.text;
  setOcrMeta(photo.confidence);
  await buildCard();
}

async function readPhoto(file) {
  const imageBase64 = await blobToBase64(file);
  const response = await fetch("/api/ocr", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The photo could not be read.");
  return { text: data.text || "", confidence: Number(data.confidence || 0) };
}

async function readPdf(file) {
  const pdfBase64 = await blobToBase64(file);
  const response = await fetch("/api/pdf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pdfBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The PDF could not be read.");
  return data;
}

async function readBottlePhoto(file) {
  const imageBase64 = await blobToBase64(file);
  const response = await fetch("/api/bottle-photo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The bottle photo could not be read.");
  return data;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function buildCard() {
  currentSheet = sheetText.value;
  const response = await fetch("/api/sheet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: currentSheet }),
  });
  const data = await response.json();
  const status = data.result.status;
  currentReceipt = data.receipt;
  currentCard = data.card;
  sheetStatus.textContent =
    status === "READY"
      ? "Night card built from the sheet."
      : status === "CHECK"
        ? "Night card built. One or more lines need a person to check them."
        : data.result.reason;
  sheetStatus.className = `status ${status}`;
  card.innerHTML = data.card
    .map((item) => {
      const chips = [
        item.doseLabel ? `<span class="dose-chip">${escapeHtml(item.doseLabel)}</span>` : "",
        item.timing ? `<span class="time-chip">${escapeHtml(item.timing)}</span>` : "",
      ].join("");
      const cite = item.citation
        ? `<span class="cite">Sheet line ${item.citation.lineNumber}</span>`
        : "";
      const line = item.citation ? ` data-line="${item.citation.lineNumber}"` : "";
      return `<li class="${escapeHtml(item.kind)}"${line}><span class="kind">${escapeHtml(item.heading)}</span>${chips}<div>${escapeHtml(item.body)}</div>${cite}</li>`;
    })
    .join("");
  card.querySelectorAll("[data-line]").forEach((item) => {
    item.addEventListener("click", () => highlightSheetLine(Number(item.dataset.line)));
  });
  sheetSource.hidden = true;
  showTab("night-card");
}

function highlightSheetLine(lineNumber) {
  const lines = (currentSheet || sheetText.value).split("\n");
  sheetSource.hidden = false;
  sheetSource.innerHTML = lines
    .map((line, index) => {
      const text = escapeHtml(line || " ");
      return index + 1 === lineNumber ? `<span class="mark">${text}</span>` : text;
    })
    .join("\n");
}

async function checkBag() {
  const bottles = bottleText.value.split("\n").map((line) => line.trim()).filter(Boolean);
  const response = await fetch("/api/bag", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sheet: currentSheet || sheetText.value, bottles }),
  });
  const data = await response.json();
  if (!response.ok) {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>UNREADABLE</strong><div>${escapeHtml(data.error)}</div></li>`;
    bagSummary.hidden = true;
    return;
  }
  currentReceipt = data.receipt;
  const conflictVerdicts = pendingConflicts.map((item) => ({
    kind: "LABEL_CONFLICT",
    detail: item.detail,
    sheetLine: null,
  }));
  const allVerdicts = [...conflictVerdicts, ...data.verdicts];
  renderSummary(data.summary, conflictVerdicts.length);
  verdicts.innerHTML = allVerdicts
    .map((item) => {
      const cite = item.sheetLine
        ? `<span class="cite">Sheet line ${item.sheetLine.lineNumber}: ${escapeHtml(item.sheetLine.text)}</span>`
        : "";
      return `<li class="verdict ${item.kind}"><strong>${escapeHtml(item.kind.replaceAll("_", " "))}</strong><div>${escapeHtml(item.detail)}</div>${cite}</li>`;
    })
    .join("");
  showTab("bag");
}

function renderSummary(summary, conflictCount = 0) {
  if (!summary) {
    bagSummary.hidden = true;
    return;
  }
  bagSummary.hidden = false;
  const rows = [
    ["Match", summary.match],
    ["Different dose", summary.differentDose],
    ["Stopped on sheet", summary.stopped],
    ["Allergy conflict", summary.allergy],
    ["Expired", summary.expired],
    ["Label conflict", conflictCount],
    ["Not on sheet", summary.notOnSheet],
    ["Missing from bag", summary.missing],
    ["Duplicate", summary.duplicate],
    ["Follow the sheet only", summary.safeToFollowSheet && conflictCount === 0 ? "Yes" : "No"],
  ];
  bagSummary.innerHTML = `<h3>Bag summary</h3><dl class="summary-grid">${rows
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
    .join("")}</dl>`;
}

async function runEval() {
  const response = await fetch("/api/eval");
  const report = await response.json();
  const tiles = [
    ["Sheets scored", `${report.statusCorrect} of ${report.sheets}`],
    ["Held-out sheets", `${report.heldOutStatusCorrect} of ${report.heldOutSheets}`],
    ["Medicines exact", `${report.medicineExact} of ${report.medicineExpected}`],
    ["Invented medicines", String(report.inventedMedicines)],
    ["Invented doses", String(report.inventedDoses)],
    ["Cards quote the sheet", `${report.cardsQuoteSheet} of ${report.sheets}`],
    ["Call-if counts", `${report.callIfExact} of ${report.sheets}`],
    ["Missed-dose presence", `${report.missedDoseExact} of ${report.sheets}`],
    ["Bag verdicts", `${report.bagVerdictsCorrect} of ${report.bagVerdicts}`],
  ];
  evalGrid.innerHTML = tiles
    .map(([label, value]) => `<article class="eval-tile"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
  evalFailures.innerHTML = report.failures.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

async function runGuidedDemo() {
  const response = await fetch("/fixtures/tuned/heart-night.txt");
  sheetText.value = await response.text();
  await buildCard();
  showTab("bag");
  pendingConflicts = [];
  bottleText.value = [
    "FUROSEMIDE 20 MG tablets",
    "LISINOPRIL 10 MG",
    "METFORMIN 500 MG",
    "IBUPROFEN 200 MG",
  ].join("\n");
  await checkBag();
}

function downloadCard() {
  const text = currentCard.map((item) => `${item.heading}: ${item.body}`).join("\n");
  downloadText("first-night-card.txt", text || "Build a card first.");
}

function downloadReceipt() {
  downloadText("first-night-receipt.json", JSON.stringify(currentReceipt ?? { error: "Build a card first." }, null, 2));
}

function downloadText(name, text) {
  const blob = new Blob([text], { type: "text/plain" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
