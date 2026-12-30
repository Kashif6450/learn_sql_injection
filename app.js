(function () {
  "use strict";

  const engine = window.SQLiLabEngine;
  const storageKey = "local-sql-lab-level-1-completed-v1";
  const form = document.getElementById("login-form");
  const dialectSelect = document.getElementById("dialect");
  const difficultySelect = document.getElementById("difficulty");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const queryPreview = document.getElementById("query-preview");
  const safeQuery = document.getElementById("safe-query");
  const fixPanel = document.getElementById("fix-panel");
  const fixToggle = document.getElementById("fix-toggle");
  const resultState = document.getElementById("result-state");
  const resultBody = document.getElementById("result-body");
  const hintText = document.getElementById("hint-text");
  const revealHint = document.getElementById("reveal-hint");
  const completed = new Set();
  let hintIndex = 0;

  function loadProgress() {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (!stored) {
        return;
      }
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (typeof entry === "string" && /^[a-z]+:[1-5]$/.test(entry)) {
            completed.add(entry);
          }
        }
      } else {
        throw new TypeError("Saved progress has an invalid format.");
      }
    } catch (error) {
      document.getElementById("progress-note").textContent = `Progress could not be loaded: ${error.message}`;
    }
  }

  function currentDialect() {
    return dialectSelect.value;
  }

  function currentMode() {
    return Number(difficultySelect.value);
  }

  function updateQueryPreview() {
    queryPreview.textContent = engine.buildVulnerableQuery(
      currentDialect(),
      currentMode(),
      usernameInput.value || "{username}",
      passwordInput.value || "{password}"
    );
  }

  function updateScenario() {
    const level = engine.getLevel(currentMode());
    resetResult();
    document.getElementById("scenario-description").textContent = level.description;
    document.getElementById("hint-drawer").open = false;
    hintIndex = 0;
    hintText.textContent = "Hints are revealed one at a time so you can try the challenge first.";
    revealHint.textContent = "Reveal hint 1";
    revealHint.disabled = false;
    safeQuery.textContent = engine.buildSafeQuery(currentDialect());
    updateQueryPreview();
    renderProgress();
  }

  function resetResult() {
    resultState.textContent = "READY";
    delete resultState.dataset.state;
    delete resultBody.dataset.state;
    resultBody.replaceChildren();
    const symbol = document.createElement("span");
    symbol.className = "result-symbol";
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = "↳";
    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = "Waiting for input";
    const message = document.createElement("p");
    message.textContent = "Submit the form to see how this scenario evaluates.";
    content.append(title, message);
    resultBody.append(symbol, content);
  }

  function renderProgress() {
    const list = document.getElementById("progress-list");
    list.replaceChildren();
    for (const mode of engine.modes) {
      const key = `${currentDialect()}:${mode}`;
      const chip = document.createElement("span");
      chip.className = "progress-chip";
      chip.dataset.complete = String(completed.has(key));
      chip.textContent = `M${mode} ${completed.has(key) ? "✓" : "○"}`;
      chip.setAttribute("aria-label", `Mode ${mode} ${completed.has(key) ? "completed" : "not completed"}`);
      list.append(chip);
    }
  }

  function saveCompletion(key) {
    completed.add(key);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(Array.from(completed)));
      document.getElementById("progress-note").textContent = "Progress is stored only in this browser.";
    } catch (error) {
      document.getElementById("progress-note").textContent = `Progress could not be saved: ${error.message}`;
    }
    renderProgress();
  }

  function showResult(result) {
    resultState.textContent = result.status.toUpperCase();
    resultState.dataset.state = result.status;
    resultBody.dataset.state = result.status;
    resultBody.replaceChildren();

    const symbol = document.createElement("span");
    symbol.className = "result-symbol";
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = result.status === "success" ? "✓" : result.status === "blocked" ? "!" : "×";

    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = result.title;
    const message = document.createElement("p");
    message.textContent = result.message;
    content.append(title, message);
    resultBody.append(symbol, content);

    if (result.status === "success" && result.bypass) {
      saveCompletion(`${currentDialect()}:${currentMode()}`);
    }
  }

  dialectSelect.addEventListener("change", updateScenario);
  difficultySelect.addEventListener("change", updateScenario);
  usernameInput.addEventListener("input", updateQueryPreview);
  passwordInput.addEventListener("input", updateQueryPreview);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = engine.executeMockLogin(
      currentDialect(),
      currentMode(),
      usernameInput.value,
      passwordInput.value
    );
    updateQueryPreview();
    showResult(result);
  });

  document.getElementById("reset-level").addEventListener("click", () => {
    usernameInput.value = "";
    passwordInput.value = "";
    updateScenario();
  });

  document.getElementById("load-example").addEventListener("click", () => {
    usernameInput.value = engine.getExamplePayload(currentDialect(), currentMode());
    passwordInput.value = "fictional-demo-only";
    updateQueryPreview();
    usernameInput.focus();
  });

  revealHint.addEventListener("click", () => {
    const hints = engine.getLevel(currentMode()).hints;
    if (hintIndex < hints.length) {
      hintText.textContent = hints[hintIndex];
      hintIndex += 1;
    }
    if (hintIndex === hints.length) {
      revealHint.textContent = "All hints revealed";
      revealHint.disabled = true;
    } else {
      revealHint.textContent = `Reveal hint ${hintIndex + 1}`;
    }
  });

  fixToggle.addEventListener("click", () => {
    const expanded = fixToggle.getAttribute("aria-expanded") === "true";
    fixToggle.setAttribute("aria-expanded", String(!expanded));
    fixToggle.querySelector(".toggle-indicator").textContent = expanded ? "＋" : "−";
    fixPanel.hidden = expanded;
  });

  loadProgress();
  updateScenario();
})();
