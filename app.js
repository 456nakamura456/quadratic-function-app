(() => {
  const {
    EPS,
    cleanZero,
    roundTo,
    fmtNum,
    fmtNumMath,
    fmtSmart,
    formatGeneralForm,
    formatVertexForm,
    analyze,
    analyzeDomain,
    getCompletingSquareSteps,
    generateQuizQuestion,
  } = window.MathUtils;

  const STORAGE_KEY = "quadratic_lab_quiz_stats_v1";

  const state = {
    tab: "explore",
    inputMode: "general", // 'general' | 'vertex'
    a: 1,
    b: -2,
    c: -3,
    showRefCurve: false,
    showTangent: false,
    domainEnabled: false,
    domainMin: -2,
    domainMax: 3,
    quizCategory: "all",
    quizCount: 0,
    currentQuiz: null,
    quizAnswered: false,
    stats: loadStats(),
  };

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          correct: Number(parsed.correct) || 0,
          streak: Number(parsed.streak) || 0,
          total: Number(parsed.total) || 0,
        };
      }
    } catch (_) {}
    return { correct: 0, streak: 0, total: 0 };
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats));
    } catch (_) {}
  }

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  // Graph instances
  const mainGraph = new window.QuadraticGraph($("graph-canvas"), {
    interactive: true,
    showLabels: true,
    scale: 32,
    cy: 0.5,
    onHover: (pt) => {
      const readout = $("hover-readout");
      if (!pt) {
        readout.classList.add("hidden");
        return;
      }
      readout.classList.remove("hidden");
      $("hover-coords").textContent = `(${fmtNum(pt.x, 2)}, ${fmtNum(pt.y, 2)})`;
      $("hover-slope").textContent = state.showTangent
        ? `傾き ${fmtNum(pt.slope, 2)}`
        : "";
    },
  });

  const quizGraph = new window.QuadraticGraph($("quiz-canvas"), {
    interactive: false,
    showLabels: false,
    scale: 28,
  });

  // Tab switching
  function switchTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tabName}`);
    });

    if (tabName === "explore") {
      mainGraph.resize();
    } else if (tabName === "complete") {
      renderCompletingSquare();
    } else if (tabName === "quiz") {
      quizGraph.resize();
      if (!state.currentQuiz) {
        loadNextQuiz();
      }
    }
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("btn-back-to-explore").addEventListener("click", () => switchTab("explore"));

  // Input mode switching
  function setInputMode(mode) {
    state.inputMode = mode;
    $("mode-general").classList.toggle("active", mode === "general");
    $("mode-vertex").classList.toggle("active", mode === "vertex");
    $("sliders-general").classList.toggle("hidden", mode !== "general");
    $("sliders-vertex").classList.toggle("hidden", mode !== "vertex");
    syncControlsFromState();
    renderAll();
  }

  $("mode-general").addEventListener("click", () => setInputMode("general"));
  $("mode-vertex").addEventListener("click", () => setInputMode("vertex"));

  function syncControlsFromState() {
    $("input-a").value = state.a;
    $("num-a").value = state.a;
    $("input-b").value = state.b;
    $("num-b").value = state.b;
    $("input-c").value = state.c;
    $("num-c").value = state.c;

    const info = analyze(state.a, state.b, state.c);
    const p = info.vertex ? roundTo(info.vertex.x, 2) : 0;
    const q = info.vertex ? roundTo(info.vertex.y, 2) : state.c;
    $("input-va").value = state.a;
    $("num-va").value = state.a;
    $("input-vp").value = clamp(p, -8, 8);
    $("num-vp").value = p;
    $("input-vq").value = clamp(q, -8, 8);
    $("num-vq").value = q;

    $("opt-ref-curve").checked = state.showRefCurve;
    $("opt-tangent").checked = state.showTangent;
    $("opt-domain").checked = state.domainEnabled;
    $("domain-min").value = state.domainMin;
    $("domain-max").value = state.domainMax;
    $("domain-controls").classList.toggle("hidden", !state.domainEnabled);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function bindPair(sliderId, numId, onChange) {
    const slider = $(sliderId);
    const num = $(numId);
    slider.addEventListener("input", () => {
      const val = parseFloat(slider.value);
      if (Number.isFinite(val)) {
        num.value = val;
        onChange(val);
      }
    });
    num.addEventListener("input", () => {
      const val = parseFloat(num.value);
      if (Number.isFinite(val)) {
        slider.value = clamp(val, parseFloat(slider.min), parseFloat(slider.max));
        onChange(val);
      }
    });
  }

  // General form inputs
  bindPair("input-a", "num-a", (val) => {
    state.a = cleanZero(val);
    renderAll();
  });
  bindPair("input-b", "num-b", (val) => {
    state.b = cleanZero(val);
    renderAll();
  });
  bindPair("input-c", "num-c", (val) => {
    state.c = cleanZero(val);
    renderAll();
  });

  // Vertex form inputs
  function updateFromVertex() {
    const a = parseFloat($("num-va").value);
    const p = parseFloat($("num-vp").value);
    const q = parseFloat($("num-vq").value);
    if (!Number.isFinite(a) || !Number.isFinite(p) || !Number.isFinite(q)) return;
    state.a = cleanZero(a);
    state.b = cleanZero(-2 * a * p);
    state.c = cleanZero(a * p * p + q);
    renderAll();
  }

  bindPair("input-va", "num-va", updateFromVertex);
  bindPair("input-vp", "num-vp", updateFromVertex);
  bindPair("input-vq", "num-vq", updateFromVertex);

  // Presets
  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.a = parseFloat(chip.dataset.a);
      state.b = parseFloat(chip.dataset.b);
      state.c = parseFloat(chip.dataset.c);
      syncControlsFromState();
      renderAll();
    });
  });

  // Canvas option toggles
  $("opt-ref-curve").addEventListener("change", (e) => {
    state.showRefCurve = e.target.checked;
    renderAll();
  });
  $("opt-tangent").addEventListener("change", (e) => {
    state.showTangent = e.target.checked;
    renderAll();
  });
  $("opt-domain").addEventListener("change", (e) => {
    state.domainEnabled = e.target.checked;
    $("domain-controls").classList.toggle("hidden", !state.domainEnabled);
    renderAll();
  });

  $("domain-min").addEventListener("input", (e) => {
    state.domainMin = parseFloat(e.target.value);
    renderAll();
  });
  $("domain-max").addEventListener("input", (e) => {
    state.domainMax = parseFloat(e.target.value);
    renderAll();
  });

  // Zoom / reset controls
  $("btn-zoom-in").addEventListener("click", () => mainGraph.zoom(1.2));
  $("btn-zoom-out").addEventListener("click", () => mainGraph.zoom(1 / 1.2));
  $("btn-reset-view").addEventListener("click", () => mainGraph.resetView());

  $("btn-reset-all").addEventListener("click", () => {
    state.a = 1;
    state.b = -2;
    state.c = -3;
    state.showRefCurve = false;
    state.showTangent = false;
    state.domainEnabled = false;
    state.domainMin = -2;
    state.domainMax = 3;
    syncControlsFromState();
    mainGraph.resetView();
    renderAll();
  });

  function renderAll() {
    const info = analyze(state.a, state.b, state.c);
    const generalStr = formatGeneralForm(state.a, state.b, state.c);
    const vertexStr = info.isLinear
      ? "—（1次関数）"
      : formatVertexForm(state.a, info.vertex.x, info.vertex.y);

    if (state.inputMode === "general") {
      $("eq-display").textContent = generalStr;
      $("eq-alt-label").textContent = "頂点形式";
      $("eq-alt-display").textContent = vertexStr;
    } else {
      $("eq-display").textContent = vertexStr;
      $("eq-alt-label").textContent = "一般形";
      $("eq-alt-display").textContent = generalStr;
    }

    $("notice-linear").classList.toggle("hidden", !info.isLinear);

    // Analysis panel
    $("info-concavity").textContent = info.concavity;
    $("info-vertex").textContent = info.vertex
      ? `(${fmtNum(info.vertex.x)}, ${fmtNum(info.vertex.y)})`
      : "なし";
    $("info-axis").textContent = info.axis !== null ? `x = ${fmtNum(info.axis)}` : "なし";
    $("info-yint").textContent = `(0, ${fmtNum(info.yIntercept.y)})`;

    const discEl = $("info-disc");
    discEl.classList.remove("badge-d-pos", "badge-d-zero", "badge-d-neg");
    if (info.discriminant === null) {
      discEl.textContent = "—";
    } else if (info.discriminant > EPS) {
      discEl.textContent = `${fmtNum(info.discriminant)}（2つの実数解）`;
      discEl.classList.add("badge-d-pos");
    } else if (Math.abs(info.discriminant) <= EPS) {
      discEl.textContent = "0（重解）";
      discEl.classList.add("badge-d-zero");
    } else {
      discEl.textContent = `${fmtNum(info.discriminant)}（実数解なし）`;
      discEl.classList.add("badge-d-neg");
    }

    if (info.roots.length === 0) {
      $("info-roots").textContent = info.isLinear ? "なし" : "実数解なし";
    } else if (info.roots.length === 1) {
      $("info-roots").textContent = `x = ${fmtNum(info.roots[0])}`;
    } else {
      $("info-roots").textContent = `x = ${fmtNum(info.roots[0])}, ${fmtNum(info.roots[1])}`;
    }

    // Domain info
    const dMin = Math.min(state.domainMin, state.domainMax);
    const dMax = Math.max(state.domainMin, state.domainMax);
    $("domain-min-val").textContent = fmtNum(state.domainMin, 1);
    $("domain-max-val").textContent = fmtNum(state.domainMax, 1);
    $("domain-expr").textContent = `${fmtNumMath(dMin, 1)} ≤ x ≤ ${fmtNumMath(dMax, 1)}`;

    $("info-domain-row").classList.toggle("hidden", !state.domainEnabled);
    if (state.domainEnabled) {
      const dom = analyzeDomain(state.a, state.b, state.c, dMin, dMax);
      const maxXs = dom.maxPoints.map((p) => fmtNum(p.x)).join(", ");
      const minXs = dom.minPoints.map((p) => fmtNum(p.x)).join(", ");
      $("info-minmax").innerHTML =
        `最大値 <strong>${fmtNum(dom.maxY)}</strong> (x = ${maxXs})<br>` +
        `最小値 <strong>${fmtNum(dom.minY)}</strong> (x = ${minXs})`;
    }

    // Update main graph
    mainGraph.setState({
      a: state.a,
      b: state.b,
      c: state.c,
      showRefCurve: state.showRefCurve,
      showTangent: state.showTangent,
      domainEnabled: state.domainEnabled,
      domainMin: dMin,
      domainMax: dMax,
    });

    // Keep completing-the-square view fresh if active
    if (state.tab === "complete") {
      renderCompletingSquare();
    }
  }

  function renderCompletingSquare() {
    const info = analyze(state.a, state.b, state.c);
    $("cs-general").textContent = formatGeneralForm(state.a, state.b, state.c);
    $("cs-vertex").textContent = info.isLinear
      ? "1次関数（頂点なし）"
      : formatVertexForm(state.a, info.vertex.x, info.vertex.y);

    const steps = getCompletingSquareSteps(state.a, state.b, state.c);
    const container = $("complete-steps");
    container.innerHTML = "";
    steps.forEach((step, idx) => {
      const card = document.createElement("div");
      card.className = "step-card";
      card.innerHTML = `
        <div class="step-index">${idx + 1}</div>
        <div>
          <p class="step-title">${escapeHtml(step.title)}</p>
          <p class="step-formula">${escapeHtml(step.formula)}</p>
          <p class="step-note">${escapeHtml(step.note)}</p>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ========== Quiz ==========
  function renderStats() {
    $("quiz-correct").textContent = String(state.stats.correct);
    $("quiz-streak").textContent = String(state.stats.streak);
    $("quiz-total").textContent = String(state.stats.total);
  }

  document.querySelectorAll(".cat-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.quizCategory = chip.dataset.cat;
      document.querySelectorAll(".cat-chip").forEach((c) => {
        c.classList.toggle("active", c === chip);
      });
      loadNextQuiz();
    });
  });

  function loadNextQuiz() {
    state.quizCount += 1;
    state.quizAnswered = false;
    const q = generateQuizQuestion(state.quizCategory);
    state.currentQuiz = q;

    $("quiz-badge").textContent = q.badge;
    $("quiz-num").textContent = `問題 ${state.quizCount}`;
    $("quiz-question").textContent = q.question;
    $("quiz-formula").textContent = q.formula;

    const feedback = $("quiz-feedback");
    feedback.className = "quiz-feedback hidden";
    feedback.textContent = "";
    $("btn-next-quiz").classList.add("hidden");
    $("btn-open-in-graph").classList.add("hidden");

    const optionsEl = $("quiz-options");
    optionsEl.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt";
      btn.textContent = opt;
      btn.addEventListener("click", () => answerQuiz(opt, btn));
      optionsEl.appendChild(btn);
    });

    // Update quiz graph preview
    quizGraph.showLabels = q.kind === "sign" ? false : false;
    const info = analyze(q.a, q.b, q.c);
    quizGraph.setView({
      cx: info.vertex ? clamp(info.vertex.x * 0.5, -2, 2) : 0,
      cy: info.vertex ? clamp(info.vertex.y * 0.35, -2, 2) : 0,
      scale: 28,
    });
    quizGraph.setState({
      a: q.a,
      b: q.b,
      c: q.c,
      showRefCurve: false,
      showTangent: false,
      domainEnabled: false,
    });
  }

  function answerQuiz(chosen, btn) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;
    const q = state.currentQuiz;
    const isCorrect = chosen === q.answer;

    state.stats.total += 1;
    if (isCorrect) {
      state.stats.correct += 1;
      state.stats.streak += 1;
    } else {
      state.stats.streak = 0;
    }
    saveStats();
    renderStats();

    document.querySelectorAll(".quiz-opt").forEach((el) => {
      el.disabled = true;
      if (el.textContent === q.answer) {
        el.classList.add("correct");
      } else if (el === btn && !isCorrect) {
        el.classList.add("wrong");
      }
    });

    // Reveal key labels on graph after answering
    quizGraph.showLabels = true;
    quizGraph.requestDraw();

    const feedback = $("quiz-feedback");
    feedback.className = `quiz-feedback ${isCorrect ? "correct" : "wrong"}`;
    feedback.innerHTML = isCorrect
      ? `<strong>正解です！</strong> ${escapeHtml(q.explanation)}`
      : `<strong>惜しい！</strong> 正解は「${escapeHtml(q.answer)}」です。<br>${escapeHtml(q.explanation)}`;

    $("btn-next-quiz").classList.remove("hidden");
    $("btn-open-in-graph").classList.remove("hidden");
  }

  $("btn-next-quiz").addEventListener("click", loadNextQuiz);
  $("btn-open-in-graph").addEventListener("click", () => {
    if (!state.currentQuiz) return;
    state.a = state.currentQuiz.a;
    state.b = state.currentQuiz.b;
    state.c = state.currentQuiz.c;
    syncControlsFromState();
    switchTab("explore");
    mainGraph.resetView();
    renderAll();
  });

  // Initial render
  syncControlsFromState();
  renderStats();
  renderAll();
})();
