const state = {
  summaries: [],
  evaluation: null,
  config: { aiEnabled: false, modelProfiles: [] },
  templates: [],
  pendingTemplateId: null,
  tab: "overview",
  saving: false,
  showCreateForm: false,
};

const app = document.querySelector("#app");
const toastElement = document.querySelector("#toast");
let saveTimer;

const tabs = [
  ["overview", "Overview"],
  ["criteria", "Criteria & weights"],
  ["alternatives", "Alternatives"],
  ["judgments", "Pairwise judgments"],
  ["scoring", "Alternative scoring"],
  ["results", "Results"],
  ["research", "AI research"],
];

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value = "") {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? escapeHtml(url.href) : "#";
  } catch {
    return "#";
  }
}

function toast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("show");
  setTimeout(() => toastElement.classList.remove("show"), 2500);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

async function load() {
  try {
    [state.summaries, state.config, state.templates] = await Promise.all([
      api("/api/evaluations"),
      api("/api/config"),
      api("/api/templates"),
    ]);
    if (state.summaries.length) await selectEvaluation(state.summaries[0].id);
    else render();
  } catch (error) {
    app.innerHTML = `<main class="loading-shell"><h2>Unable to load ChoiceCraft</h2><p>${escapeHtml(error.message)}</p></main>`;
  }
}

async function selectEvaluation(id) {
  state.evaluation = await api(`/api/evaluations/${id}`);
  render();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveEvaluation, 500);
}

async function saveEvaluation() {
  if (!state.evaluation || state.saving) return;
  state.saving = true;
  try {
    state.evaluation = await api(`/api/evaluations/${state.evaluation.id}`, {
      method: "PUT",
      body: JSON.stringify(state.evaluation),
    });
    const summary = state.summaries.find((item) => item.id === state.evaluation.id);
    if (summary) {
      summary.name = state.evaluation.name;
      summary.status = state.evaluation.status;
      summary.alternativeCount = state.evaluation.alternatives.length;
    }
  } catch (error) {
    toast(error.message);
  } finally {
    state.saving = false;
  }
}

function pageHeading(kicker, title, description, action = "") {
  return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h2>${title}</h2><p class="lede">${description}</p></div>${action}</div>`;
}

function renderShell(content) {
  const current = state.evaluation;
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><div class="brand-mark">CC</div><div><strong>ChoiceCraft</strong><span>AHP DECISION STUDIO</span></div></div>
        <p class="sidebar-label">Evaluations</p>
        <div>${state.summaries
          .map(
            (item) =>
              `<button class="evaluation-link ${item.id === current?.id ? "active" : ""}" data-evaluation-id="${item.id}"><strong>${escapeHtml(item.name)}</strong><small>${item.alternativeCount} alternatives · ${escapeHtml(item.status)}</small></button>`,
          )
          .join("")}</div>
        <button class="new-evaluation" id="new-evaluation">＋ New evaluation</button>
        ${
          state.showCreateForm
            ? `<form class="sidebar-create" id="create-evaluation-form"><label>Decision name<input name="name" required maxlength="160" placeholder="Example: Choose a family car" autofocus /></label><div><button class="btn lime" type="submit">Create</button><button class="btn ghost" type="button" id="cancel-create">Cancel</button></div></form>`
            : ""
        }
        ${current ? `<p class="sidebar-label">Workspace</p><nav>${tabs.map(([id, label]) => `<button class="nav-link ${state.tab === id ? "active" : ""}" data-tab="${id}">${label}</button>`).join("")}</nav>` : ""}
      </aside>
      <section class="workspace">
        <header class="topbar"><h1>${current ? escapeHtml(current.name) : "Decision workspace"}</h1>${current ? `<span class="status-pill">${escapeHtml(current.status)}</span>` : ""}</header>
        <main class="content">${content}</main>
      </section>
    </div>`;
  bindShell();
}

function render() {
  if (!state.evaluation) {
    renderShell(
      `${pageHeading("Start here", "Make a decision you can explain", "Create an AHP evaluation for a purchase, selection, prioritization or comparison.")}<div class="empty"><button class="btn primary" id="empty-create">Create decision</button></div>`,
    );
    document.querySelector("#empty-create")?.addEventListener("click", createEvaluation);
    return;
  }
  const pages = { overview, criteria, alternatives, judgments, scoring, results, research };
  renderShell(pages[state.tab]());
  bindPage();
}

function overview() {
  const evaluation = state.evaluation;
  const qualified = evaluation.alternatives.filter((alternative) =>
    evaluation.gates.every((gate) => !gate.required || alternative.gateResults?.[gate.id]),
  ).length;
  return `${pageHeading("Decision canvas", "Start with the choice, not the mathematics", "Describe what you want to decide. ChoiceCraft will recommend an editable criteria template and suggested weights.")}
    <div class="grid three">
      <article class="card metric"><span class="tag">Alternatives</span><div class="metric-value">${evaluation.alternatives.length}</div><p>${qualified} currently pass all mandatory constraints</p></article>
      <article class="card metric"><span class="tag">Criteria</span><div class="metric-value">${evaluation.criteria.length}</div><p>${(evaluation.criteria.length * (evaluation.criteria.length - 1)) / 2} pairwise judgments required</p></article>
      <article class="card metric"><span class="tag">Evidence</span><div class="metric-value">${evaluation.research.length}</div><p>AI research briefs awaiting or completing review</p></article>
    </div>
    <div class="section-title"><h3>Decision statement</h3></div>
    <article class="card decision-card">
      <label>Evaluation name<input id="evaluation-name" value="${escapeHtml(evaluation.name)}" maxlength="160" /></label>
      <label>What do you want to decide?<textarea id="evaluation-objective" maxlength="2000" placeholder="Example: Choose the best family car between Maruti Suzuki, Hyundai and Honda">${escapeHtml(evaluation.objective)}</textarea></label>
      <div class="button-row"><button class="btn secondary" id="recommend-template">Suggest criteria for this decision</button><button class="btn primary" data-tab-jump="criteria">Review criteria & weights</button></div>
      <p>Changes are saved automatically. Suggestions provide a starting point; you own the final criteria, weights and scores.</p>
    </article>`;
}

function criteria() {
  const evaluation = state.evaluation;
  const activeTemplateId = state.pendingTemplateId || evaluation.templateId;
  const selectedTemplate = state.templates.find((template) => template.id === activeTemplateId);
  const weightOptions = Array.from({ length: 20 }, (_, index) => (index + 1) * 5);
  const weightTotal = evaluation.criteria.reduce(
    (sum, criterion) => sum + Number(criterion.suggestedWeight ?? 0),
    0,
  );
  return `${pageHeading("Decision design", "Choose a thoughtful starting point", "Use a curated template, then edit the criteria and suggested percentage weights to match your decision.")}
    <article class="template-hero">
      <div><p class="eyebrow">Suggested criteria library</p><h3>${escapeHtml(selectedTemplate?.name || "Custom decision")}</h3><p>${escapeHtml(selectedTemplate?.description || "Your custom criteria set")}</p></div>
      <div class="template-actions"><label>Decision template<select id="template-select">${state.templates.map((template) => `<option value="${template.id}" ${template.id === activeTemplateId ? "selected" : ""}>${escapeHtml(template.name)}</option>`).join("")}</select></label><button class="btn lime" id="apply-template">Apply template</button></div>
    </article>
    <div class="section-title"><h3>Criteria and direct weight suggestions</h3><span class="tag ${Math.abs(weightTotal - 100) < 0.1 ? "good" : "warn"}" id="weight-total">Total ${weightTotal.toFixed(0)}%</span></div>
    <article class="card criteria-table">
      ${evaluation.criteria
        .map(
          (criterion) =>
            `<div class="criterion-row" data-criterion="${criterion.id}"><div><input class="criterion-name" value="${escapeHtml(criterion.name)}" maxlength="100" aria-label="Criterion name" /><input class="criterion-description" value="${escapeHtml(criterion.description || "")}" maxlength="240" aria-label="Criterion description" /></div><label>Suggested weight<select data-direct-weight="${criterion.id}">${weightOptions.map((weight) => `<option value="${weight}" ${Math.round(Number(criterion.suggestedWeight) / 5) * 5 === weight ? "selected" : ""}>${weight}%</option>`).join("")}</select></label></div>`,
        )
        .join("")}
      <div class="button-row"><button class="btn primary" id="apply-weights">Apply weights to AHP</button></div>
    </article>
    <div class="notice success">Applying direct weights creates a perfectly consistent reciprocal AHP matrix. You can refine the judgments on the next screen.</div>`;
}

function alternatives() {
  const evaluation = state.evaluation;
  return `${pageHeading("Choice set", "Compare real alternatives", "Add the products, people, places, projects or options you are deciding between, then confirm mandatory constraints.", '<button class="btn primary" id="add-alternative">＋ Add alternative</button>')}
    <div id="add-alternative-form"></div>
    <div class="grid two">${evaluation.alternatives.length ? evaluation.alternatives.map(alternativeCard).join("") : '<div class="empty">No alternatives yet. Add at least two options to compare.</div>'}</div>`;
}

function alternativeCard(alternative) {
  const evaluation = state.evaluation;
  const qualified = evaluation.gates.every(
    (gate) => !gate.required || alternative.gateResults?.[gate.id],
  );
  return `<article class="card vendor-card" data-alternative="${alternative.id}">
    <header><div><h3>${escapeHtml(alternative.name)}</h3>${alternative.website ? `<a href="${safeUrl(alternative.website)}" target="_blank" rel="noreferrer">${escapeHtml(alternative.website)}</a>` : ""}</div><span class="tag">${qualified ? "Eligible" : "Constraint review"}</span></header>
    <p>${escapeHtml(alternative.details || "No decision-maker notes supplied.")}</p>
    <div class="check-list">${evaluation.gates
      .map(
        (gate) =>
          `<label class="check-item"><input type="checkbox" data-gate="${gate.id}" ${alternative.gateResults?.[gate.id] ? "checked" : ""} /> ${escapeHtml(gate.name)} ${gate.required ? "(required)" : ""}</label>`,
      )
      .join("")}</div>
  </article>`;
}

const scaleOptions = [
  [1 / 9, "Right is extremely more important"],
  [1 / 8, "Right is between very strong and extreme"],
  [1 / 7, "Right is very strongly more important"],
  [1 / 6, "Right is between strong and very strong"],
  [1 / 5, "Right is strongly more important"],
  [1 / 4, "Right is between moderate and strong"],
  [1 / 3, "Right is moderately more important"],
  [1 / 2, "Right is slightly more important"],
  [1, "Equal importance"],
  [2, "Left is slightly more important"],
  [3, "Left is moderately more important"],
  [4, "Left is between moderate and strong"],
  [5, "Left is strongly more important"],
  [6, "Left is between strong and very strong"],
  [7, "Left is very strongly more important"],
  [8, "Left is between very strong and extreme"],
  [9, "Left is extremely more important"],
];

function judgments() {
  const evaluation = state.evaluation;
  const rows = [];
  for (let left = 0; left < evaluation.criteria.length; left += 1) {
    for (let right = left + 1; right < evaluation.criteria.length; right += 1) {
      const leftCriterion = evaluation.criteria[left];
      const rightCriterion = evaluation.criteria[right];
      const key = `${leftCriterion.id}:${rightCriterion.id}`;
      const selected = Number(evaluation.comparisons[key] ?? 1);
      const hasPreset = scaleOptions.some(([value]) => Math.abs(value - selected) < 0.0001);
      rows.push(
        `<div class="comparison-row"><strong>${escapeHtml(leftCriterion.name)}</strong><select data-comparison="${key}" aria-label="Compare ${escapeHtml(leftCriterion.name)} with ${escapeHtml(rightCriterion.name)}">${hasPreset ? "" : `<option value="${selected}" selected>Suggested ratio · ${selected.toFixed(2)} to 1</option>`}${scaleOptions.map(([value, label]) => `<option value="${value}" ${Math.abs(value - selected) < 0.0001 ? "selected" : ""}>${label}</option>`).join("")}</select><strong>${escapeHtml(rightCriterion.name)}</strong></div>`,
      );
    }
  }
  return `${pageHeading("AHP judgments", "Compare what matters", "Use Saaty’s reciprocal scale. The consistency check will identify whether the judgments form a coherent set.")}
    <div class="notice">Complete each comparison independently. A consistency ratio at or below 10% is the acceptance gate used by this tool.</div>
    <article class="card">${rows.join("")}</article>
    <div class="button-row"><button class="btn primary" id="check-consistency">Calculate and check consistency</button></div>`;
}

function scoring() {
  const evaluation = state.evaluation;
  return `${pageHeading("Evidence scoring", "Score only what you can support", "Assign a 0–100 score against a documented rubric. AI can collect evidence, but the decision-maker owns every score.")}
    ${evaluation.alternatives.length ? evaluation.alternatives.map(scoreCard).join("") : '<div class="empty">Add alternatives before scoring.</div>'}`;
}

function scoreCard(alternative) {
  return `<article class="card score-vendor" data-alternative="${alternative.id}"><h3>${escapeHtml(alternative.name)}</h3>${state.evaluation.criteria
    .map((criterion) => {
      const score = Number(alternative.scores?.[criterion.id] ?? 0);
      return `<div class="score-row"><div><strong>${escapeHtml(criterion.name)}</strong><small>${escapeHtml(criterion.description || "")}</small></div><input type="range" min="0" max="100" value="${score}" data-score-range="${criterion.id}" aria-label="${escapeHtml(criterion.name)} score" /><input type="number" min="0" max="100" value="${score}" data-score-number="${criterion.id}" /></div>`;
    })
    .join("")}</article>`;
}

function results() {
  const result = state.evaluation.result;
  if (!result) {
    return `${pageHeading("Decision output", "Turn judgments into a ranking", "Run the deterministic calculation when qualification, comparisons and scoring are ready.")}<div class="empty"><p>No calculation has been run yet.</p><button class="btn primary" id="calculate">Calculate ranking</button></div>`;
  }
  const leader = result.results.find((item) => item.qualified);
  return `${pageHeading("Decision output", "A ranking you can explain", "Review weights, consistency, qualification status and sensitivity before making a recommendation.", '<button class="btn primary" id="calculate">Recalculate</button>')}
    <div class="notice ${result.isConsistent ? "success" : ""}">${result.isConsistent ? "Quality gate passed" : "Review required"}: consistency ratio ${(result.consistencyRatio * 100).toFixed(2)}% ${result.isConsistent ? "is within" : "exceeds"} the 10% threshold.</div>
    <div class="section-title"><h3>Alternative ranking</h3>${leader ? `<span class="tag">Leader · ${escapeHtml(leader.alternativeName)}</span>` : ""}</div>
    <article class="card">${result.results
      .map(
        (item) =>
          `<div class="result-row"><span class="result-rank">${item.rank ?? "—"}</span><strong>${escapeHtml(item.alternativeName)}</strong><div>${item.qualified ? `<progress class="score-progress" max="100" value="${item.score}">${item.score.toFixed(1)}</progress>` : `<span class="tag">Failed: ${escapeHtml(item.failedGates.join(", "))}</span>`}</div><strong>${item.qualified ? item.score.toFixed(1) : "DQ"}</strong></div>`,
      )
      .join("")}</article>
    <div class="grid two">
      <article class="card"><h3>Criteria weights</h3>${result.criteria.map((item) => `<div class="result-row"><span></span><span>${escapeHtml(item.name)}</span><progress class="score-progress" max="100" value="${item.weight * 100}">${(item.weight * 100).toFixed(1)}</progress><strong>${(item.weight * 100).toFixed(1)}%</strong></div>`).join("")}</article>
      <article class="card"><h3>Sensitivity: +20% criterion weight</h3>${result.sensitivity.map((item) => `<p><strong>${escapeHtml(item.criterionName)}:</strong> ${escapeHtml(item.leader || "No eligible alternative")} leads</p>`).join("")}</article>
    </div>`;
}

function research() {
  const evaluation = state.evaluation;
  const options = evaluation.alternatives
    .map(
      (alternative) => `<option value="${alternative.id}">${escapeHtml(alternative.name)}</option>`,
    )
    .join("");
  const profiles = state.config.modelProfiles
    .map(
      (profile) =>
        `<option value="${profile.id}">${escapeHtml(profile.label)} · ${escapeHtml(profile.model)}</option>`,
    )
    .join("");
  return `${pageHeading("Evidence assistant", "Research with traceable sources", "OpenAI web search prepares a procurement brief. Every result is pending review and never changes a score automatically.")}
    <article class="card">
      ${state.config.aiEnabled ? `<div class="form-row"><label>Alternative<select id="research-alternative">${options}</select></label><label>Model profile<select id="research-profile">${profiles}</select></label></div><div class="button-row"><button class="btn primary" id="run-research" ${evaluation.alternatives.length ? "" : "disabled"}>Research alternative</button></div>` : '<div class="notice">OpenAI research is disabled. Add OPENAI_API_KEY to the server secret or .env file; deterministic AHP evaluation remains fully available.</div>'}
    </article>
    <div class="section-title"><h3>Research briefs</h3><span class="tag">Human review required</span></div>
    ${evaluation.research.length ? evaluation.research.map(researchCard).join("") : '<div class="empty">No AI research has been run.</div>'}`;
}

function researchCard(item) {
  return `<article class="card research-card"><header><div><h3>${escapeHtml(item.alternativeName ?? item.vendorName ?? "Alternative")}</h3><p>${escapeHtml(item.model)} · ${new Date(item.createdAt).toLocaleString()}</p></div><span class="tag">${escapeHtml(item.status)}</span></header><div class="research-output">${escapeHtml(item.summary)}</div>${item.sources?.length ? `<h4>Sources</h4><ol class="source-list">${item.sources.map((source) => `<li><a href="${safeUrl(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a></li>`).join("")}</ol>` : ""}</article>`;
}

function bindShell() {
  document
    .querySelectorAll("[data-evaluation-id]")
    .forEach((button) =>
      button.addEventListener("click", () => selectEvaluation(button.dataset.evaluationId)),
    );
  document.querySelectorAll("[data-tab]").forEach((button) =>
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      render();
    }),
  );
  document.querySelector("#new-evaluation")?.addEventListener("click", createEvaluation);
  document.querySelector("#create-evaluation-form")?.addEventListener("submit", submitEvaluation);
  document.querySelector("#cancel-create")?.addEventListener("click", () => {
    state.showCreateForm = false;
    render();
  });
}

function bindPage() {
  document.querySelector("#evaluation-name")?.addEventListener("input", (event) => {
    state.evaluation.name = event.target.value;
    scheduleSave();
  });
  document.querySelector("#evaluation-objective")?.addEventListener("input", (event) => {
    state.evaluation.objective = event.target.value;
    scheduleSave();
  });
  document.querySelector("#recommend-template")?.addEventListener("click", recommendCriteria);
  document.querySelector("#apply-template")?.addEventListener("click", applySelectedTemplate);
  document.querySelector("#template-select")?.addEventListener("change", (event) => {
    state.pendingTemplateId = event.target.value;
  });
  document.querySelector("#apply-weights")?.addEventListener("click", applyDirectWeights);
  document.querySelectorAll("[data-direct-weight]").forEach((select) =>
    select.addEventListener("change", () => {
      const criterion = state.evaluation.criteria.find(
        (item) => item.id === select.dataset.directWeight,
      );
      criterion.suggestedWeight = Number(select.value);
      const total = state.evaluation.criteria.reduce(
        (sum, item) => sum + Number(item.suggestedWeight),
        0,
      );
      document.querySelector("#weight-total").textContent = `Total ${total}%`;
    }),
  );
  document
    .querySelectorAll(".criterion-name")
    .forEach((input) => input.addEventListener("change", () => updateCriterion(input, "name")));
  document
    .querySelectorAll(".criterion-description")
    .forEach((input) =>
      input.addEventListener("change", () => updateCriterion(input, "description")),
    );
  document.querySelectorAll("[data-tab-jump]").forEach((button) =>
    button.addEventListener("click", () => {
      state.tab = button.dataset.tabJump;
      render();
    }),
  );
  document.querySelector("#add-alternative")?.addEventListener("click", showAlternativeForm);
  document.querySelectorAll("[data-gate]").forEach((checkbox) =>
    checkbox.addEventListener("change", () => {
      const alternative = state.evaluation.alternatives.find(
        (item) => item.id === checkbox.closest("[data-alternative]").dataset.alternative,
      );
      alternative.gateResults[checkbox.dataset.gate] = checkbox.checked;
      state.evaluation.result = null;
      scheduleSave();
      render();
    }),
  );
  document.querySelectorAll("[data-comparison]").forEach((select) =>
    select.addEventListener("change", () => {
      state.evaluation.comparisons[select.dataset.comparison] = Number(select.value);
      state.evaluation.result = null;
      scheduleSave();
    }),
  );
  document.querySelector("#check-consistency")?.addEventListener("click", calculate);
  document.querySelector("#calculate")?.addEventListener("click", calculate);
  document.querySelectorAll("[data-score-range]").forEach((range) => {
    range.addEventListener("input", () => updateScore(range, "range"));
  });
  document.querySelectorAll("[data-score-number]").forEach((number) => {
    number.addEventListener("change", () => updateScore(number, "number"));
  });
  document.querySelector("#run-research")?.addEventListener("click", runResearch);
}

async function recommendCriteria() {
  try {
    await saveEvaluation();
    const recommendation = await api(
      `/api/templates/recommend?objective=${encodeURIComponent(state.evaluation.objective)}`,
    );
    state.pendingTemplateId = recommendation.id;
    state.tab = "criteria";
    render();
    toast(`${recommendation.name} is the suggested starting point.`);
  } catch (error) {
    toast(error.message);
  }
}

async function applySelectedTemplate() {
  const templateId = document.querySelector("#template-select").value;
  try {
    state.evaluation = await api(`/api/evaluations/${state.evaluation.id}/template`, {
      method: "POST",
      body: JSON.stringify({ templateId }),
    });
    state.pendingTemplateId = null;
    render();
    toast("Suggested criteria and weights applied. Review them before scoring.");
  } catch (error) {
    toast(error.message);
  }
}

async function applyDirectWeights() {
  const weights = Object.fromEntries(
    [...document.querySelectorAll("[data-direct-weight]")].map((select) => [
      select.dataset.directWeight,
      Number(select.value),
    ]),
  );
  try {
    state.evaluation = await api(`/api/evaluations/${state.evaluation.id}/weights`, {
      method: "POST",
      body: JSON.stringify({ weights }),
    });
    render();
    toast("Weights normalized and applied to a consistent AHP matrix.");
  } catch (error) {
    toast(error.message);
  }
}

function updateCriterion(input, property) {
  const row = input.closest("[data-criterion]");
  const criterion = state.evaluation.criteria.find((item) => item.id === row.dataset.criterion);
  criterion[property] = input.value.trim();
  state.evaluation.result = null;
  scheduleSave();
}

function createEvaluation() {
  state.showCreateForm = true;
  render();
  document.querySelector('#create-evaluation-form input[name="name"]')?.focus();
}

async function submitEvaluation(event) {
  event.preventDefault();
  const name = new FormData(event.target).get("name")?.trim();
  if (!name) return;
  try {
    const evaluation = await api("/api/evaluations", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    state.summaries.unshift({
      id: evaluation.id,
      name: evaluation.name,
      objective: evaluation.objective,
      status: evaluation.status,
      alternativeCount: 0,
      updatedAt: evaluation.updatedAt,
    });
    state.evaluation = evaluation;
    state.showCreateForm = false;
    state.tab = "overview";
    render();
    toast("Decision workspace created.");
  } catch (error) {
    toast(error.message);
  }
}

function showAlternativeForm() {
  const container = document.querySelector("#add-alternative-form");
  container.innerHTML = `<form class="card" id="alternative-form"><div class="form-row"><label>Alternative name<input name="name" required maxlength="160" placeholder="Example: Maruti Suzuki" /></label><label>Reference URL (optional)<input name="website" type="url" maxlength="500" placeholder="https://" /></label></div><label>Notes<textarea name="details" maxlength="5000" placeholder="What should reviewers know about this option?"></textarea></label><div class="button-row"><button class="btn primary" type="submit">Save alternative</button></div></form>`;
  container.querySelector("form").addEventListener("submit", addAlternative);
}

async function addAlternative(event) {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  try {
    const alternative = await api(`/api/evaluations/${state.evaluation.id}/alternatives`, {
      method: "POST",
      body: JSON.stringify(values),
    });
    state.evaluation.alternatives.push(alternative);
    render();
    toast("Alternative added.");
  } catch (error) {
    toast(error.message);
  }
}

function updateScore(element, source) {
  const card = element.closest("[data-alternative]");
  const alternative = state.evaluation.alternatives.find(
    (item) => item.id === card.dataset.alternative,
  );
  const criterion = element.dataset.scoreRange || element.dataset.scoreNumber;
  const value = Math.max(0, Math.min(100, Number(element.value) || 0));
  alternative.scores[criterion] = value;
  state.evaluation.result = null;
  const counterpart = card.querySelector(
    source === "range" ? `[data-score-number="${criterion}"]` : `[data-score-range="${criterion}"]`,
  );
  counterpart.value = value;
  scheduleSave();
}

async function calculate() {
  await saveEvaluation();
  try {
    state.evaluation.result = await api(`/api/evaluations/${state.evaluation.id}/calculate`, {
      method: "POST",
    });
    state.evaluation.status = state.evaluation.result.isConsistent
      ? "evaluated"
      : "review-required";
    state.tab = "results";
    render();
  } catch (error) {
    toast(error.message);
  }
}

async function runResearch() {
  const button = document.querySelector("#run-research");
  button.disabled = true;
  button.textContent = "Researching…";
  try {
    const report = await api(`/api/evaluations/${state.evaluation.id}/research`, {
      method: "POST",
      body: JSON.stringify({
        alternativeId: document.querySelector("#research-alternative").value,
        profileId: document.querySelector("#research-profile").value,
      }),
    });
    state.evaluation.research.unshift(report);
    render();
    toast("Research brief created for review.");
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    button.textContent = "Research alternative";
  }
}

load();
