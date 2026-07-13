const state = {
  summaries: [],
  evaluation: null,
  config: { aiEnabled: false, modelProfiles: [] },
  templates: [],
  pendingTemplateId: null,
  tab: "overview",
  saving: false,
  showCreateForm: false,
  setupQuestions: [],
  setupAnswers: {},
  setupProfileId: "quality",
};

const app = document.querySelector("#app");
const toastElement = document.querySelector("#toast");
let saveTimer;

const tabs = [
  ["overview", "Overview"],
  ["setup", "AI decision setup"],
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
  state.setupQuestions = [];
  state.setupAnswers = {};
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
  const pages = { overview, setup, criteria, alternatives, judgments, scoring, results, research };
  renderShell(pages[state.tab]());
  bindPage();
}

function overview() {
  const evaluation = state.evaluation;
  const qualified = evaluation.alternatives.filter((alternative) =>
    evaluation.gates.every((gate) => !gate.required || alternative.gateResults?.[gate.id]),
  ).length;
  return `${pageHeading("Decision canvas", "Start with the choice, not the mathematics", "Describe what you want to decide. ChoiceCraft can research alternatives, criteria, constraints and weight ranges before AHP begins.")}
    <div class="grid three">
      <article class="card metric"><span class="tag">Alternatives</span><div class="metric-value">${evaluation.alternatives.length}</div><p>${qualified} currently pass all mandatory constraints</p></article>
      <article class="card metric"><span class="tag">Criteria</span><div class="metric-value">${evaluation.criteria.length}</div><p>${(evaluation.criteria.length * (evaluation.criteria.length - 1)) / 2} pairwise judgments required</p></article>
      <article class="card metric"><span class="tag">Evidence</span><div class="metric-value">${evaluation.research.length}</div><p>AI research briefs awaiting or completing review</p></article>
    </div>
    <div class="section-title"><h3>Decision statement</h3></div>
    <article class="card decision-card">
      <label>Evaluation name<input id="evaluation-name" value="${escapeHtml(evaluation.name)}" maxlength="160" /></label>
      <label>What do you want to decide?<textarea id="evaluation-objective" maxlength="2000" placeholder="Example: Choose the best family car between Maruti Suzuki, Hyundai and Honda">${escapeHtml(evaluation.objective)}</textarea></label>
      <div class="button-row"><button class="btn primary" data-tab-jump="setup">Start AI decision setup</button><button class="btn secondary" id="recommend-template">Use curated template instead</button></div>
      <p>AI suggestions remain pending until you approve them. Only approved inputs enter the deterministic AHP workflow.</p>
    </article>`;
}

function modelProfileOptions() {
  return state.config.modelProfiles
    .map(
      (profile) =>
        `<option value="${profile.id}" ${profile.id === state.setupProfileId ? "selected" : ""}>${escapeHtml(profile.label)} · ${escapeHtml(profile.model)}</option>`,
    )
    .join("");
}

function setupSourceLinks(urls = []) {
  if (!urls.length) return '<span class="source-gap">No linked source</span>';
  return `<div class="source-chips">${urls.map((url, index) => `<a href="${safeUrl(url)}" target="_blank" rel="noreferrer">Source ${index + 1}</a>`).join("")}</div>`;
}

function setup() {
  const draft = state.evaluation.setupDraft;
  if (draft) return setupReview(draft);

  if (!state.setupQuestions.length) {
    return `${pageHeading("AI setup · Stage 1", "Clarify before researching", "OpenAI first asks focused questions. It does not select a winner, set final weights or change your evaluation.")}
      <article class="setup-hero">
        <div><span class="tag">Manager-controlled</span><h3>${escapeHtml(state.evaluation.objective)}</h3><p>The answers will guide web research for alternatives, criteria, subcriteria, constraints, weight ranges and scoring guidance.</p></div>
        <div class="setup-control"><label>OpenAI model profile<select id="setup-profile">${modelProfileOptions()}</select></label><button class="btn primary" id="generate-questions">Generate clarification questions</button><small>${state.config.aiEnabled ? "OpenAI is configured. Generating questions may use the API." : "OpenAI is unavailable; a curated clarification checklist will be used."}</small></div>
      </article>
      <div class="trust-grid"><article><strong>1 · Clarify</strong><span>Manager supplies the missing context</span></article><article><strong>2 · Research</strong><span>AI proposes source-backed inputs</span></article><article><strong>3 · Approve</strong><span>Nothing enters AHP without review</span></article></div>`;
  }

  return `${pageHeading("AI setup · Stage 2", "Answer the decision questions", "These answers shape research; they are not used as hidden scores or rankings.")}
    <form class="card clarification-form" id="clarification-form">
      ${state.setupQuestions
        .map(
          (question) =>
            `<label>${escapeHtml(question.label)}${question.required ? " *" : ""}<small>${escapeHtml(question.helpText)}</small><textarea data-setup-answer="${escapeHtml(question.id)}" ${question.required ? "required" : ""} maxlength="2000" placeholder="${escapeHtml(question.placeholder)}">${escapeHtml(state.setupAnswers[question.id] || "")}</textarea></label>`,
        )
        .join("")}
      <div class="button-row"><button class="btn secondary" type="button" id="restart-setup">Back</button><button class="btn primary" type="submit">Research and suggest setup</button></div>
    </form>`;
}

function setupReview(draft) {
  const weightOptions = Array.from({ length: 20 }, (_, index) => (index + 1) * 5);
  const initialTotal = draft.criteria.reduce(
    (sum, item) => sum + Number(item.suggestedWeight || 0),
    0,
  );
  const modeLabel =
    draft.mode === "ai-web-research"
      ? "AI web research complete"
      : draft.mode === "fallback"
        ? "Curated fallback"
        : "Review draft loaded";
  return `${pageHeading("AI setup · Stage 3", "Review every suggestion", "Accept, reject or edit each item. Applying this review replaces the current starting structure but never calculates a winner.")}
    <div class="notice ${draft.mode === "ai-web-research" ? "success" : ""}"><strong>${modeLabel}.</strong> ${escapeHtml(draft.warning || "Every suggestion is pending manager approval.")}</div>
    <article class="card setup-summary"><header><div><span class="tag">Pending manager approval</span><h3>Research summary</h3></div><span class="confidence ${draft.mode === "fallback" ? "low" : "medium"}">${escapeHtml(draft.mode)}</span></header><p>${escapeHtml(draft.summary)}</p>${draft.assumptions?.length ? `<h4>Assumptions to verify</h4><ul>${draft.assumptions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}</article>
    <div class="section-title"><h3>Suggested alternatives</h3><span class="tag">Accept or reject</span></div>
    <div class="grid two">${draft.alternatives
      .map(
        (item, index) =>
          `<article class="card suggestion-card" data-setup-alternative="${index}"><header><label class="approval-toggle"><input type="checkbox" data-accept checked /> Accept</label><span class="confidence ${item.confidence}">${escapeHtml(item.confidence)}</span></header><label>Name<input data-field="name" value="${escapeHtml(item.name)}" maxlength="160" /></label><label>Reference URL<input data-field="website" value="${escapeHtml(item.website || "")}" maxlength="500" /></label><label>Manager notes<textarea data-field="details" maxlength="5000">${escapeHtml(item.details || "")}</textarea></label><details><summary>Why suggested?</summary><p>${escapeHtml(item.rationale)}</p>${setupSourceLinks(item.sourceUrls)}</details></article>`,
      )
      .join("")}</div>
    <div class="section-title"><h3>Suggested criteria and subcriteria</h3><span class="tag" id="review-weight-total">Proposed total ${initialTotal.toFixed(0)}%</span></div>
    <div class="setup-stack">${draft.criteria
      .map(
        (item, index) =>
          `<article class="card suggestion-card criterion-suggestion" data-setup-criterion="${index}"><header><label class="approval-toggle"><input type="checkbox" data-accept checked /> Accept</label><span class="confidence ${item.confidence}">${escapeHtml(item.confidence)}</span></header><div class="form-row"><label>Criterion or subcriterion<input data-field="name" value="${escapeHtml(item.name)}" maxlength="100" /></label><label>Category<input data-field="category" value="${escapeHtml(item.category)}" maxlength="100" /></label></div><label>Description<input data-field="description" value="${escapeHtml(item.description)}" maxlength="500" /></label><div class="weight-review"><label>Suggested weight<select data-field="suggestedWeight" data-review-weight>${weightOptions.map((weight) => `<option value="${weight}" ${Math.round(item.suggestedWeight / 5) * 5 === weight ? "selected" : ""}>${weight}%</option>`).join("")}</select></label><span>AI range: ${item.minimumWeight}%–${item.maximumWeight}%</span></div><details><summary>Why suggested?</summary><p>${escapeHtml(item.rationale)}</p>${setupSourceLinks(item.sourceUrls)}</details></article>`,
      )
      .join("")}</div>
    <div class="section-title"><h3>Mandatory constraints</h3><span class="tag">Qualification gates</span></div>
    <div class="setup-stack">${draft.gates
      .map(
        (item, index) =>
          `<article class="card suggestion-card gate-suggestion" data-setup-gate="${index}"><header><label class="approval-toggle"><input type="checkbox" data-accept checked /> Accept</label><label class="required-toggle"><input type="checkbox" data-field="required" ${item.required ? "checked" : ""} /> Required</label></header><label>Constraint<input data-field="name" value="${escapeHtml(item.name)}" maxlength="160" /></label><details><summary>Why suggested?</summary><p>${escapeHtml(item.rationale)}</p>${setupSourceLinks(item.sourceUrls)}</details></article>`,
      )
      .join("")}</div>
    ${draft.scoringGuidance?.length ? `<div class="section-title"><h3>Scoring guidance</h3></div><article class="card guidance-list">${draft.scoringGuidance.map((item) => `<div><strong>${escapeHtml(item.criterionName)}</strong><p>${escapeHtml(item.guidance)}</p></div>`).join("")}</article>` : ""}
    ${draft.sources?.length ? `<div class="section-title"><h3>Research sources</h3></div><article class="card"><ol class="source-list">${draft.sources.map((source) => `<li><a href="${safeUrl(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a></li>`).join("")}</ol></article>` : ""}
    <div class="approval-bar"><div><strong>Manager approval required</strong><span>Accepted inputs will initialize AHP with neutral scores and unconfirmed qualification gates.</span></div><button class="btn primary" id="apply-ai-setup">Apply approved setup</button></div>`;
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

function calculationReadiness(evaluation) {
  const blockers = [];
  if (evaluation.alternatives.length < 2) blockers.push("Add at least two alternatives.");
  const qualified = evaluation.alternatives.filter((alternative) =>
    evaluation.gates.every((gate) => !gate.required || alternative.gateResults?.[gate.id] === true),
  ).length;
  if (evaluation.alternatives.length >= 2 && qualified < 2) {
    blockers.push("Confirm that at least two alternatives pass every mandatory constraint.");
  }
  return blockers;
}

function results() {
  const result = state.evaluation.result;
  if (!result) {
    const blockers = calculationReadiness(state.evaluation);
    return `${pageHeading("Decision output", "Turn judgments into a ranking", "Run the deterministic calculation when qualification, comparisons and scoring are ready.")}<div class="empty"><p>${blockers.length ? "Complete the quality gates before calculation." : "No calculation has been run yet."}</p>${blockers.length ? `<ul class="blocker-list">${blockers.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}<button class="btn primary" id="calculate" ${blockers.length ? "disabled" : ""}>Calculate ranking</button></div>`;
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
  document.querySelector("#setup-profile")?.addEventListener("change", (event) => {
    state.setupProfileId = event.target.value;
  });
  document.querySelector("#generate-questions")?.addEventListener("click", generateSetupQuestions);
  document.querySelector("#restart-setup")?.addEventListener("click", () => {
    state.setupQuestions = [];
    state.setupAnswers = {};
    render();
  });
  document
    .querySelector("#clarification-form")
    ?.addEventListener("submit", generateSetupSuggestions);
  document.querySelector("#apply-ai-setup")?.addEventListener("click", applyAiSetup);
  document
    .querySelectorAll("[data-review-weight], [data-setup-criterion] [data-accept]")
    .forEach((control) =>
      control.addEventListener("change", () => {
        const total = [...document.querySelectorAll("[data-setup-criterion]")]
          .filter((card) => card.querySelector("[data-accept]").checked)
          .reduce(
            (sum, card) => sum + Number(card.querySelector('[data-field="suggestedWeight"]').value),
            0,
          );
        const label = document.querySelector("#review-weight-total");
        if (label) label.textContent = `Accepted total ${total}%`;
      }),
    );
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

async function generateSetupQuestions() {
  const button = document.querySelector("#generate-questions");
  button.disabled = true;
  button.textContent = "Preparing questions…";
  try {
    await saveEvaluation();
    const result = await api(`/api/evaluations/${state.evaluation.id}/setup/questions`, {
      method: "POST",
      body: JSON.stringify({ profileId: state.setupProfileId }),
    });
    state.setupQuestions = result.questions;
    render();
    if (result.warning) toast(result.warning);
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    button.textContent = "Generate clarification questions";
  }
}

async function generateSetupSuggestions(event) {
  event.preventDefault();
  state.setupAnswers = Object.fromEntries(
    [...document.querySelectorAll("[data-setup-answer]")].map((input) => [
      input.dataset.setupAnswer,
      input.value.trim(),
    ]),
  );
  const button = event.target.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Researching alternatives and criteria…";
  try {
    const suggestions = await api(`/api/evaluations/${state.evaluation.id}/setup/suggestions`, {
      method: "POST",
      body: JSON.stringify({ profileId: state.setupProfileId, answers: state.setupAnswers }),
    });
    state.evaluation.setupDraft = suggestions;
    render();
    toast("Suggestions are ready and pending your approval.");
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    button.textContent = "Research and suggest setup";
  }
}

function acceptedSetupItems(selector, mapper) {
  return [...document.querySelectorAll(selector)]
    .filter((card) => card.querySelector("[data-accept]").checked)
    .map(mapper);
}

async function applyAiSetup() {
  const alternatives = acceptedSetupItems("[data-setup-alternative]", (card) => ({
    name: card.querySelector('[data-field="name"]').value.trim(),
    website: card.querySelector('[data-field="website"]').value.trim(),
    details: card.querySelector('[data-field="details"]').value.trim(),
  }));
  const criteria = acceptedSetupItems("[data-setup-criterion]", (card) => ({
    name: card.querySelector('[data-field="name"]').value.trim(),
    category: card.querySelector('[data-field="category"]').value.trim(),
    description: card.querySelector('[data-field="description"]').value.trim(),
    suggestedWeight: Number(card.querySelector('[data-field="suggestedWeight"]').value),
  }));
  const gates = acceptedSetupItems("[data-setup-gate]", (card) => ({
    name: card.querySelector('[data-field="name"]').value.trim(),
    required: card.querySelector('[data-field="required"]').checked,
  }));
  if (alternatives.length < 2 || criteria.length < 2) {
    toast("Approve at least two alternatives and two criteria before applying.");
    return;
  }
  const button = document.querySelector("#apply-ai-setup");
  button.disabled = true;
  button.textContent = "Applying approved setup…";
  try {
    state.evaluation = await api(`/api/evaluations/${state.evaluation.id}/setup/apply`, {
      method: "POST",
      body: JSON.stringify({ alternatives, criteria, gates }),
    });
    const summary = state.summaries.find((item) => item.id === state.evaluation.id);
    if (summary) {
      summary.status = state.evaluation.status;
      summary.alternativeCount = state.evaluation.alternatives.length;
    }
    state.tab = "criteria";
    render();
    toast("Approved inputs applied. Review weights and qualification gates next.");
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    button.textContent = "Apply approved setup";
  }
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
