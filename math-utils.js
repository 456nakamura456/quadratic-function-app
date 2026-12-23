(() => {
  const EPS = 1e-9;

  function cleanZero(n) {
    return Math.abs(n) < EPS ? 0 : n;
  }

  function roundTo(n, digits = 3) {
    const f = Math.pow(10, digits);
    return cleanZero(Math.round(n * f) / f);
  }

  function fmtNum(n, digits = 2) {
    const v = cleanZero(n);
    if (Math.abs(v - Math.round(v)) < 1e-6) {
      return String(Math.round(v));
    }
    const s = v.toFixed(digits).replace(/\.?0+$/, "");
    return s === "-0" ? "0" : s;
  }

  function fmtNumMath(n, digits = 2) {
    const v = cleanZero(n);
    const s = fmtNum(Math.abs(v), digits);
    return v < 0 ? `−${s}` : s;
  }

  function gcd(a, b) {
    let x = Math.abs(Math.round(a));
    let y = Math.abs(Math.round(b));
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x || 1;
  }

  function toFraction(n, maxDenom = 100) {
    const v = cleanZero(n);
    if (Math.abs(v - Math.round(v)) < 1e-6) {
      return { num: Math.round(v), den: 1 };
    }
    for (let d = 1; d <= maxDenom; d++) {
      const num = Math.round(v * d);
      if (Math.abs(num / d - v) < 1e-4) {
        const g = gcd(num, d);
        return { num: num / g, den: d / g };
      }
    }
    return null;
  }

  function fmtSmart(n) {
    const f = toFraction(n, 40);
    if (!f) return fmtNumMath(n, 3);
    if (f.den === 1) return fmtNumMath(f.num, 0);
    const sign = f.num < 0 ? "−" : "";
    return `${sign}${Math.abs(f.num)}/${f.den}`;
  }

  function fmtCoeffLeading(a) {
    const v = cleanZero(a);
    if (Math.abs(v - 1) < EPS) return "";
    if (Math.abs(v + 1) < EPS) return "−";
    return fmtNumMath(v, 2);
  }

  function formatGeneralForm(a, b, c) {
    const ca = cleanZero(a);
    const cb = cleanZero(b);
    const cc = cleanZero(c);
    const parts = [];

    if (ca !== 0) {
      parts.push(`${fmtCoeffLeading(ca)}x²`);
    }

    if (cb !== 0) {
      const absB = Math.abs(cb);
      const bStr = Math.abs(absB - 1) < EPS ? "x" : `${fmtNum(absB, 2)}x`;
      if (parts.length === 0) {
        parts.push(cb < 0 ? `−${bStr}` : bStr);
      } else {
        parts.push(cb < 0 ? `− ${bStr}` : `+ ${bStr}`);
      }
    }

    if (cc !== 0 || parts.length === 0) {
      const absC = Math.abs(cc);
      const cStr = fmtNum(absC, 2);
      if (parts.length === 0) {
        parts.push(cc < 0 ? `−${cStr}` : cStr);
      } else {
        parts.push(cc < 0 ? `− ${cStr}` : `+ ${cStr}`);
      }
    }

    return `y = ${parts.join(" ")}`;
  }

  function formatVertexForm(a, p, q) {
    const ca = cleanZero(a);
    const cp = cleanZero(p);
    const cq = cleanZero(q);

    if (ca === 0) {
      return "1次関数（頂点なし）";
    }

    const aStr = fmtCoeffLeading(ca);
    let sqPart;
    if (cp === 0) {
      sqPart = `${aStr}x²`;
    } else {
      const sign = cp > 0 ? "−" : "+";
      sqPart = `${aStr}(x ${sign} ${fmtSmart(Math.abs(cp))})²`;
    }

    if (cq === 0) {
      return `y = ${sqPart}`;
    }
    const qSign = cq > 0 ? "+" : "−";
    return `y = ${sqPart} ${qSign} ${fmtSmart(Math.abs(cq))}`;
  }

  function evaluate(a, b, c, x) {
    return a * x * x + b * x + c;
  }

  function derivative(a, b, x) {
    return 2 * a * x + b;
  }

  function analyze(a, b, c) {
    const ca = cleanZero(a);
    const cb = cleanZero(b);
    const cc = cleanZero(c);

    if (ca === 0) {
      const roots = cb !== 0 ? [cleanZero(-cc / cb)] : [];
      return {
        isLinear: true,
        a: 0,
        b: cb,
        c: cc,
        concavity: cb === 0 ? "定数関数（水平線）" : "直線（1次関数）",
        vertex: null,
        axis: null,
        yIntercept: { x: 0, y: cc },
        discriminant: null,
        roots,
        rootCount: roots.length,
      };
    }

    const p = cleanZero(-cb / (2 * ca));
    const q = cleanZero(evaluate(ca, cb, cc, p));
    const D = cleanZero(cb * cb - 4 * ca * cc);

    let roots = [];
    if (D > EPS) {
      const sqrtD = Math.sqrt(D);
      const r1 = cleanZero((-cb - sqrtD) / (2 * ca));
      const r2 = cleanZero((-cb + sqrtD) / (2 * ca));
      roots = [Math.min(r1, r2), Math.max(r1, r2)];
    } else if (Math.abs(D) <= EPS) {
      roots = [p];
    }

    return {
      isLinear: false,
      a: ca,
      b: cb,
      c: cc,
      concavity: ca > 0 ? "下に凸（a > 0）" : "上に凸（a < 0）",
      vertex: { x: p, y: q },
      axis: p,
      yIntercept: { x: 0, y: cc },
      discriminant: D,
      roots,
      rootCount: roots.length,
    };
  }

  function analyzeDomain(a, b, c, m, n) {
    const minX = Math.min(m, n);
    const maxX = Math.max(m, n);
    const candidates = [
      { x: minX, y: cleanZero(evaluate(a, b, c, minX)), role: "endpoint" },
      { x: maxX, y: cleanZero(evaluate(a, b, c, maxX)), role: "endpoint" },
    ];

    if (cleanZero(a) !== 0) {
      const vx = cleanZero(-b / (2 * a));
      if (vx > minX + EPS && vx < maxX - EPS) {
        candidates.push({
          x: vx,
          y: cleanZero(evaluate(a, b, c, vx)),
          role: "vertex",
        });
      }
    }

    let maxPt = candidates[0];
    let minPt = candidates[0];
    for (const pt of candidates) {
      if (pt.y > maxPt.y + EPS) maxPt = pt;
      if (pt.y < minPt.y - EPS) minPt = pt;
    }

    const maxPoints = candidates.filter((pt) => Math.abs(pt.y - maxPt.y) <= EPS);
    const minPoints = candidates.filter((pt) => Math.abs(pt.y - minPt.y) <= EPS);

    return { minX, maxX, maxY: maxPt.y, minY: minPt.y, maxPoints, minPoints };
  }

  function getCompletingSquareSteps(a, b, c) {
    const ca = cleanZero(a);
    const cb = cleanZero(b);
    const cc = cleanZero(c);

    if (ca === 0) {
      return [
        {
          title: "1次関数のため平方完成は不要です",
          formula: formatGeneralForm(0, cb, cc),
          note: "a = 0 のときは2乗の項が消え、直線の方程式になります。「グラフ探索」で a ≠ 0 に戻すと途中式を確認できます。",
        },
      ];
    }

    const bOverA = cleanZero(cb / ca);
    const half = cleanZero(bOverA / 2);
    const halfSq = cleanZero(half * half);
    const p = cleanZero(-half);
    const q = cleanZero(cc - ca * halfSq);

    const aLead = fmtCoeffLeading(ca);
    const aWrap = Math.abs(ca - 1) < EPS ? "" : aLead;
    const step1InnerB =
      bOverA === 0
        ? ""
        : ` ${bOverA > 0 ? "+" : "−"} ${Math.abs(Math.abs(bOverA) - 1) < EPS ? "" : fmtSmart(Math.abs(bOverA))}x`;
    const cTail = cc === 0 ? "" : ` ${cc > 0 ? "+" : "−"} ${fmtSmart(Math.abs(cc))}`;

    const steps = [
      {
        title: "もとの一般形",
        formula: formatGeneralForm(ca, cb, cc),
        note: "x² の係数 a に注目して、x を含む2つの項をグループ化します。",
      },
    ];

    if (cb === 0) {
      steps.push({
        title: "1次の項が 0 のため、すでに頂点形式です",
        formula: formatVertexForm(ca, 0, cc),
        note: `頂点は (0, ${fmtSmart(cc)})、対称軸は x = 0（y軸）です。`,
      });
      return steps;
    }

    const grouped =
      Math.abs(ca - 1) < EPS
        ? `y = (x²${step1InnerB})${cTail}`
        : `y = ${aWrap}(x²${step1InnerB})${cTail}`;

    steps.push({
      title: `x² と x の項を a = ${fmtSmart(ca)} でくくる`,
      formula: grouped,
      note:
        Math.abs(ca - 1) < EPS
          ? "x² の係数が 1 なので、そのままカッコでまとめるだけです。"
          : `カッコ内は x² + (b/a)x の形になり、b/a = ${fmtSmart(bOverA)} です。`,
    });

    const halfAbsStr = fmtSmart(Math.abs(half));
    const sqSign = half >= 0 ? "+" : "−";
    const halfSqStr = fmtSmart(halfSq);

    steps.push({
      title: `カッコ内で x の係数の半分（${fmtSmart(half)}）の2乗を足して引く`,
      formula: `y = ${aWrap}(x²${step1InnerB} + ${halfSqStr} − ${halfSqStr})${cTail}`,
      note: `同じ数 ${halfSqStr} を足して引くことで式の値を変えずに、完全平方式 (x ${sqSign} ${halfAbsStr})² を作ります。`,
    });

    const outerTerm = cleanZero(-ca * halfSq);
    const outerSign = outerTerm >= 0 ? "+" : "−";
    steps.push({
      title: `完全平方式にまとめ、−${halfSqStr} をカッコの外に出す`,
      formula: `y = ${aWrap}(x ${sqSign} ${halfAbsStr})² ${outerSign} ${fmtSmart(Math.abs(outerTerm))}${cTail}`,
      note:
        Math.abs(ca - 1) < EPS
          ? `定数項 ${outerSign} ${fmtSmart(Math.abs(outerTerm))} と ${fmtSmart(cc)} をまとめます。`
          : `カッコの外に出すときは a = ${fmtSmart(ca)} を掛け忘れないように注意します（${fmtSmart(ca)} × (−${halfSqStr}) = ${fmtSmart(outerTerm)}）。`,
    });

    steps.push({
      title: "定数項を整理して完成",
      formula: formatVertexForm(ca, p, q),
      note: `したがって、頂点は (${fmtSmart(p)}, ${fmtSmart(q)})、対称軸は x = ${fmtSmart(p)} です。`,
    });

    return steps;
  }

  function randChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function generateQuizQuestion(category = "all") {
    const pool = category === "all" ? ["vertex", "disc", "sign"] : [category];
    const kind = randChoice(pool);

    if (kind === "vertex") {
      const a = randChoice([-2, -1, 1, 2]);
      const p = randChoice([-3, -2, -1, 1, 2, 3]);
      const q = randChoice([-4, -3, -2, -1, 0, 1, 2, 3, 4]);
      const b = -2 * a * p;
      const c = a * p * p + q;

      const correct = `(${p}, ${q})`;
      const distractors = new Set();
      const candidates = [
        `(${-p}, ${q})`,
        `(${p}, ${-q})`,
        `(${-p}, ${-q})`,
        `(${q}, ${p})`,
        `(${p + 1}, ${q})`,
        `(${p}, ${q + 2})`,
      ];
      for (const cand of candidates) {
        if (cand !== correct && distractors.size < 3) {
          distractors.add(cand);
        }
      }

      return {
        kind,
        badge: "頂点を求める",
        question: "次の2次関数のグラフの頂点座標はどれですか？",
        formula: formatGeneralForm(a, b, c),
        a,
        b,
        c,
        options: shuffle([correct, ...distractors]),
        answer: correct,
        explanation: `平方完成すると ${formatVertexForm(a, p, q)} となるため、頂点は (${p}, ${q}) です。`,
        hideLabels: true,
      };
    }

    if (kind === "disc") {
      const target = randChoice(["two", "one", "zero"]);
      let a = 1;
      let b = 0;
      let c = 0;

      if (target === "two") {
        a = randChoice([-1, 1]);
        const r1 = randChoice([-3, -2, -1, 0]);
        const r2 = r1 + randChoice([2, 3, 4]);
        b = -a * (r1 + r2);
        c = a * r1 * r2;
      } else if (target === "one") {
        a = randChoice([-1, 1, 2]);
        const p = randChoice([-2, -1, 1, 2]);
        b = -2 * a * p;
        c = a * p * p;
      } else {
        a = randChoice([-1, 1]);
        const p = randChoice([-2, -1, 0, 1, 2]);
        const qMag = randChoice([1, 2, 3]);
        const q = a > 0 ? qMag : -qMag;
        b = -2 * a * p;
        c = a * p * p + q;
      }

      const D = b * b - 4 * a * c;
      const ansMap = {
        two: "異なる2つの実数解（D > 0）",
        one: "重解・1つの実数解（D = 0）",
        zero: "実数解なし（D < 0）",
      };
      const correct = ansMap[target];
      const options = [
        "異なる2つの実数解（D > 0）",
        "重解・1つの実数解（D = 0）",
        "実数解なし（D < 0）",
        "解が無限個ある",
      ];

      return {
        kind,
        badge: "判別式・解の個数",
        question: "次の2次関数と x 軸の共有点の個数として正しいものはどれですか？",
        formula: formatGeneralForm(a, b, c),
        a,
        b,
        c,
        options,
        answer: correct,
        explanation: `D = (${b})² − 4×(${a})×(${c}) = ${D} なので、「${correct}」です。`,
        hideLabels: true,
      };
    }

    // sign question
    const a = randChoice([-1, 1]);
    const p = randChoice([-2, -1, 1, 2]);
    const q = randChoice([-3, -2, -1, 1, 2, 3]);
    const b = -2 * a * p;
    const c = a * p * p + q;

    const sub = randChoice(["a", "c", "b"]);
    let questionText = "";
    let correct = "";
    let explanation = "";

    if (sub === "a") {
      questionText = "右のグラフの 2次関数 y = ax² + bx + c について、係数 a の符号は？";
      correct = a > 0 ? "a > 0（正）" : "a < 0（負）";
      explanation = a > 0 ? "グラフが下に凸に開いているので a > 0 です。" : "グラフが上に凸に開いているので a < 0 です。";
    } else if (sub === "c") {
      questionText = "右のグラフの 2次関数 y = ax² + bx + c について、定数 c の符号は？";
      correct = c > 0 ? "c > 0（正）" : c < 0 ? "c < 0（負）" : "c = 0";
      explanation = `y切片は (0, c) なので、y軸との交点が${c > 0 ? "x軸より上" : c < 0 ? "x軸より下" : "原点"}にあることから「${correct}」です。`;
    } else {
      questionText = "右のグラフの 2次関数 y = ax² + bx + c について、係数 b の符号は？";
      correct = b > 0 ? "b > 0（正）" : b < 0 ? "b < 0（負）" : "b = 0";
      explanation = `軸は x = −b/2a = ${p} です。a ${a > 0 ? "> 0" : "< 0"} かつ軸が${p > 0 ? "正（右側）" : "負（左側）"}なので、「${correct}」になります。`;
    }

    const options =
      sub === "a"
        ? ["a > 0（正）", "a < 0（負）", "a = 0", "グラフからは判定できない"]
        : sub === "c"
          ? ["c > 0（正）", "c < 0（負）", "c = 0", "グラフからは判定できない"]
          : ["b > 0（正）", "b < 0（負）", "b = 0", "グラフからは判定できない"];

    return {
      kind,
      badge: "グラフから符号を判定",
      question: questionText,
      formula: "y = ax² + bx + c",
      a,
      b,
      c,
      options,
      answer: correct,
      explanation,
      hideLabels: true,
    };
  }

  window.MathUtils = {
    EPS,
    cleanZero,
    roundTo,
    fmtNum,
    fmtNumMath,
    fmtSmart,
    formatGeneralForm,
    formatVertexForm,
    evaluate,
    derivative,
    analyze,
    analyzeDomain,
    getCompletingSquareSteps,
    generateQuizQuestion,
  };
})();
