const generateScreen = document.querySelector(".generateScreen");
const catalogScreen = document.querySelector(".catalogScreen");
const settingsScreen = document.querySelector(".settingsScreen");
const setupRequiredBanner = document.querySelector(".setupRequiredBanner");
const selectedJobFilePath = document.querySelector(".selectedJobFilePath");
const runGenerateJobButton = document.querySelector(".runGenerateJobButton");
const generateProgressLog = document.querySelector(".generateProgressLog");
const elementsForm = document.querySelector(".elementsForm");
const elementsJobIdInput = document.querySelector(".elementsJobIdInput");
const elementRowsList = document.querySelector(".elementRowsList");
const addElementRowButton = document.querySelector(".addElementRowButton");
const catalogTypesList = document.querySelector(".catalogTypesList");
const catalogReferencePathLabel = document.querySelector(".catalogReferencePathLabel");
const catalogTypeIdInput = document.querySelector(".catalogTypeIdInput");
const catalogPromptInput = document.querySelector(".catalogPromptInput");
const catalogExtraFieldsInput = document.querySelector(".catalogExtraFieldsInput");
const cloudflareAccountIdInput = document.querySelector(".cloudflareAccountIdInput");
const cloudflareApiTokenInput = document.querySelector(".cloudflareApiTokenInput");
const rembgModelInput = document.querySelector(".rembgModelInput");
const imageModelSelect = document.querySelector(".imageModelSelect");
const rembgRuntimePathLabel = document.querySelector(".rembgRuntimePathLabel");
const secretsSaveStatus = document.querySelector(".secretsSaveStatus");

let selectedJobPath = null;
let selectedReferencePngPath = null;
let currentCatalog = [];

const MAX_ELEMENT_ROWS = 10;

function populateElementRowCatalogOptions(select) {
  const previousValue = select.value;
  select.replaceChildren();
  const customOption = document.createElement("option");
  customOption.value = "";
  customOption.textContent = "Custom (new)";
  select.append(customOption);
  for (const type of currentCatalog) {
    const option = document.createElement("option");
    option.value = type.id;
    option.textContent = type.id;
    select.append(option);
  }
  if (currentCatalog.some((type) => type.id === previousValue)) {
    select.value = previousValue;
  }
}

function refreshElementRowCatalogOptions() {
  for (const select of elementRowsList.querySelectorAll(".elementRowCatalogSelect")) {
    populateElementRowCatalogOptions(select);
  }
}

function applyElementRowMode(row) {
  const select = row.querySelector(".elementRowCatalogSelect");
  const idInput = row.querySelector(".elementRowIdInput");
  const descriptionInput = row.querySelector(".elementRowDescriptionInput");
  const isCatalog = select.value !== "";
  idInput.disabled = isCatalog;
  idInput.value = isCatalog ? select.value : "";
  descriptionInput.required = !isCatalog;
  descriptionInput.placeholder = isCatalog ? "Optional refinement, e.g. gold, ornate" : "Description (required)";
}

function updateAddElementRowButton() {
  addElementRowButton.disabled = elementRowsList.children.length >= MAX_ELEMENT_ROWS;
}

function createElementRow() {
  const row = document.createElement("li");
  row.className = "elementRow";

  const select = document.createElement("select");
  select.className = "elementRowCatalogSelect";
  select.addEventListener("change", () => applyElementRowMode(row));

  const idInput = document.createElement("input");
  idInput.className = "elementRowIdInput";
  idInput.placeholder = "id";
  idInput.required = true;
  idInput.pattern = "[a-zA-Z0-9._-]+";

  const descriptionInput = document.createElement("input");
  descriptionInput.className = "elementRowDescriptionInput";

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "removeElementRowButton";
  removeButton.textContent = "✕";
  removeButton.addEventListener("click", () => {
    if (elementRowsList.children.length <= 1) return;
    row.remove();
    updateAddElementRowButton();
  });

  row.append(select, idInput, descriptionInput, removeButton);
  populateElementRowCatalogOptions(select);
  applyElementRowMode(row);
  return row;
}

function addElementRow() {
  if (elementRowsList.children.length >= MAX_ELEMENT_ROWS) return;
  elementRowsList.append(createElementRow());
  updateAddElementRowButton();
}

function collectElementRows() {
  return [...elementRowsList.children].map((row) => ({
    id: row.querySelector(".elementRowIdInput").value.trim(),
    description: row.querySelector(".elementRowDescriptionInput").value.trim(),
    isCatalog: row.querySelector(".elementRowCatalogSelect").value !== "",
  }));
}

function showScreen(name) {
  for (const screen of [generateScreen, catalogScreen, settingsScreen]) {
    const active = screen.dataset.screen === name;
    screen.hidden = !active;
    screen.classList.toggle("isActiveScreen", active);
  }
  for (const button of document.querySelectorAll(".screenNav button")) {
    button.classList.toggle("isActiveNavButton", button.dataset.screen === name);
  }
}

function appendLog(line) {
  const stamp = new Date().toLocaleTimeString();
  generateProgressLog.textContent += `[${stamp}] ${line}\n`;
  generateProgressLog.scrollTop = generateProgressLog.scrollHeight;
}

function renderCatalog(types) {
  currentCatalog = types;
  refreshElementRowCatalogOptions();
  catalogTypesList.replaceChildren();
  if (!types.length) {
    const empty = document.createElement("li");
    empty.className = "catalogTypeListItem";
    empty.textContent = "No catalog types yet.";
    catalogTypesList.append(empty);
    return;
  }
  for (const type of types) {
    const item = document.createElement("li");
    item.className = "catalogTypeListItem";
    const name = document.createElement("div");
    name.className = "catalogTypeListItemName";
    name.textContent = type.id;
    const prompt = document.createElement("p");
    prompt.className = "catalogTypeListItemPrompt";
    prompt.textContent = `${type.prompt} · fields: ${type.fields.join(", ")}`;
    item.append(name, prompt);
    catalogTypesList.append(item);
  }
}

function applyState(state) {
  setupRequiredBanner.hidden = !state.needsSetup;
  cloudflareAccountIdInput.value = state.secrets.CLOUDFLARE_ACCOUNT_ID;
  cloudflareApiTokenInput.value = state.secrets.CLOUDFLARE_API_TOKEN;
  rembgModelInput.value = state.secrets.REMBG_MODEL || "isnet-general-use";
  imageModelSelect.value = state.secrets.IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";
  rembgRuntimePathLabel.textContent = `rembg: ${state.paths.pythonPath}`;
  renderCatalog(state.catalog);
  return state;
}

function selectedCatalogFields() {
  const boxes = [
    document.querySelector(".catalogFieldColorCheckbox"),
    document.querySelector(".catalogFieldRibbonCheckbox"),
    document.querySelector(".catalogFieldNotesCheckbox"),
  ];
  const fields = boxes.filter((box) => box.checked).map((box) => box.value);
  const extra = catalogExtraFieldsInput.value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const merged = [...fields, ...extra];
  return merged.length ? merged : ["notes"];
}

document.querySelector(".screenNav").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-screen]");
  if (button) showScreen(button.dataset.screen);
});

document.querySelector(".chooseJobFileButton").addEventListener("click", async () => {
  const filePath = await window.elementGen.chooseJobJson();
  if (!filePath) return;
  selectedJobPath = filePath;
  selectedJobFilePath.textContent = filePath;
  runGenerateJobButton.disabled = false;
});

runGenerateJobButton.addEventListener("click", async () => {
  if (!selectedJobPath) return;
  runGenerateJobButton.disabled = true;
  appendLog(`Starting ${selectedJobPath}`);
  const result = await window.elementGen.runJob(selectedJobPath);
  if (!result.ok) appendLog(result.error);
  runGenerateJobButton.disabled = false;
});

addElementRowButton.addEventListener("click", addElementRow);

elementsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const jobId = elementsJobIdInput.value.trim();
  appendLog(`Starting ${jobId}`);
  const result = await window.elementGen.runJobFromElements({
    jobId,
    elements: collectElementRows(),
  });
  if (!result.ok) appendLog(result.error);
});

document.querySelector(".openOutputsFolderButton").addEventListener("click", () => {
  window.elementGen.openOutputsFolder();
});

document.querySelector(".chooseCatalogReferenceButton").addEventListener("click", async () => {
  const filePath = await window.elementGen.choosePng();
  if (!filePath) return;
  selectedReferencePngPath = filePath;
  catalogReferencePathLabel.textContent = filePath;
});

document.querySelector(".catalogTypeForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const result = await window.elementGen.saveCatalog({
    id: catalogTypeIdInput.value.trim(),
    prompt: catalogPromptInput.value.trim(),
    fields: selectedCatalogFields(),
    referencePngPath: selectedReferencePngPath,
  });
  if (!result.ok) {
    catalogReferencePathLabel.textContent = result.error;
    return;
  }
  renderCatalog(result.catalog);
  catalogTypeIdInput.value = "";
  catalogPromptInput.value = "";
  catalogExtraFieldsInput.value = "";
  selectedReferencePngPath = null;
  catalogReferencePathLabel.textContent = `Saved ${result.typePath}`;
});

document.querySelector(".secretsForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const state = await window.elementGen.saveSecrets({
    accountId: cloudflareAccountIdInput.value.trim(),
    apiToken: cloudflareApiTokenInput.value.trim(),
    rembgModel: rembgModelInput.value.trim() || "isnet-general-use",
    imageModel: imageModelSelect.value,
  });
  applyState(state);
  secretsSaveStatus.textContent = state.needsSetup
    ? "Saved. Account id and API token are still required to generate."
    : "Secrets saved.";
});

addElementRow();

window.elementGen.onJobLog(appendLog);

window.elementGen.getState().then((state) => {
  applyState(state);
  if (state.needsSetup) showScreen("settings");
});
