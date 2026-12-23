(() => {
  const { evaluate, derivative, analyze, analyzeDomain, fmtNum } = window.MathUtils;

  const COLORS = {
    bg: "#ffffff",
    gridMinor: "#f1efe9",
    gridMajor: "#e5e2da",
    axis: "#4b5059",
    tickText: "#7a7f89",
    curve: "#1d4ed8",
    curveMuted: "rgba(29, 78, 216, 0.25)",
    refCurve: "#9ca3af",
    vertex: "#dc4c3e",
    root: "#0f766e",
    yint: "#b45309",
    tangent: "#64748b",
    domainShade: "rgba(29, 78, 216, 0.075)",
    domainEdge: "rgba(29, 78, 216, 0.45)",
    maxDot: "#dc4c3e",
    minDot: "#0f766e",
  };

  class QuadraticGraph {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.interactive = options.interactive !== false;
      this.showLabels = options.showLabels !== false;
      this.onHover = options.onHover || null;

      this.state = {
        a: 1,
        b: -2,
        c: -3,
        showRefCurve: false,
        showTangent: false,
        domainEnabled: false,
        domainMin: -2,
        domainMax: 3,
      };

      this.view = {
        cx: options.cx ?? 0,
        cy: options.cy ?? 0,
        scale: options.scale ?? 40, // pixels per math unit
      };

      this.width = 0;
      this.height = 0;
      this.dpr = window.devicePixelRatio || 1;
      this.hoverX = null;
      this.isDragging = false;
      this.dragStart = null;
      this.rafId = null;

      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);

      if (this.interactive) {
        this._bindEvents();
      }
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = window.devicePixelRatio || 1;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.requestDraw();
    }

    setState(partial) {
      Object.assign(this.state, partial);
      this.requestDraw();
    }

    setView(partial) {
      Object.assign(this.view, partial);
      this.requestDraw();
    }

    resetView() {
      this.view.cx = 0;
      this.view.cy = 0;
      this.view.scale = Math.min(46, Math.max(30, this.width / 15));
      this.requestDraw();
    }

    zoom(factor) {
      const next = Math.min(180, Math.max(12, this.view.scale * factor));
      this.view.scale = next;
      this.requestDraw();
    }

    toScreenX(mx) {
      return this.width / 2 + (mx - this.view.cx) * this.view.scale;
    }

    toScreenY(my) {
      return this.height / 2 - (my - this.view.cy) * this.view.scale;
    }

    toMathX(sx) {
      return this.view.cx + (sx - this.width / 2) / this.view.scale;
    }

    toMathY(sy) {
      return this.view.cy - (sy - this.height / 2) / this.view.scale;
    }

    requestDraw() {
      if (this.rafId !== null) return;
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.draw();
      });
    }

    _niceStep(scale) {
      const targetPx = 64;
      const raw = targetPx / scale;
      const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
      const norm = raw / pow10;
      if (norm < 1.5) return 1 * pow10;
      if (norm < 3.5) return 2 * pow10;
      if (norm < 7.5) return 5 * pow10;
      return 10 * pow10;
    }

    _bindEvents() {
      this.canvas.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.dragStart = {
          x: e.clientX,
          y: e.clientY,
          cx: this.view.cx,
          cy: this.view.cy,
        };
        this.canvas.setPointerCapture(e.pointerId);
      });

      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        if (this.isDragging && this.dragStart) {
          const dx = e.clientX - this.dragStart.x;
          const dy = e.clientY - this.dragStart.y;
          this.view.cx = this.dragStart.cx - dx / this.view.scale;
          this.view.cy = this.dragStart.cy + dy / this.view.scale;
          this.requestDraw();
          return;
        }

        const mx = this.toMathX(sx);
        this.hoverX = mx;
        if (this.onHover) {
          const my = evaluate(this.state.a, this.state.b, this.state.c, mx);
          const slope = derivative(this.state.a, this.state.b, mx);
          this.onHover({ x: mx, y: my, slope });
        }
        this.requestDraw();
      });

      const stopDrag = () => {
        this.isDragging = false;
        this.dragStart = null;
      };
      this.canvas.addEventListener("pointerup", stopDrag);
      this.canvas.addEventListener("pointercancel", stopDrag);
      this.canvas.addEventListener("pointerleave", () => {
        this.hoverX = null;
        if (this.onHover) this.onHover(null);
        this.requestDraw();
      });

      this.canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const rect = this.canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const beforeX = this.toMathX(sx);
          const beforeY = this.toMathY(sy);

          const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
          this.view.scale = Math.min(180, Math.max(12, this.view.scale * factor));

          const afterX = this.toMathX(sx);
          const afterY = this.toMathY(sy);
          this.view.cx += beforeX - afterX;
          this.view.cy += beforeY - afterY;
          this.requestDraw();
        },
        { passive: false }
      );
    }

    draw() {
      const { ctx, width, height, dpr } = this;
      if (width === 0 || height === 0) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, width, height);

      const minX = this.toMathX(0);
      const maxX = this.toMathX(width);
      const minY = this.toMathY(height);
      const maxY = this.toMathY(0);

      const step = this._niceStep(this.view.scale);

      // Optional domain shaded band
      if (this.state.domainEnabled) {
        const dMin = Math.min(this.state.domainMin, this.state.domainMax);
        const dMax = Math.max(this.state.domainMin, this.state.domainMax);
        const sx1 = this.toScreenX(dMin);
        const sx2 = this.toScreenX(dMax);

        ctx.fillStyle = COLORS.domainShade;
        ctx.fillRect(sx1, 0, sx2 - sx1, height);

        ctx.strokeStyle = COLORS.domainEdge;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx1, 0);
        ctx.lineTo(sx1, height);
        ctx.moveTo(sx2, 0);
        ctx.lineTo(sx2, height);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Grid lines
      this._drawGrid(minX, maxX, minY, maxY, step);

      // Axes
      this._drawAxes(minX, maxX, minY, maxY, step);

      const { a, b, c } = this.state;
      const info = analyze(a, b, c);

      // Axis of symmetry
      if (!info.isLinear && this.showLabels) {
        const ax = this.toScreenX(info.axis);
        if (ax >= -20 && ax <= width + 20) {
          ctx.save();
          ctx.strokeStyle = COLORS.vertex;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(ax, 0);
          ctx.lineTo(ax, height);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Reference curve y = x^2
      if (this.state.showRefCurve) {
        this._plotCurve((x) => x * x, COLORS.refCurve, 1.5, [6, 5]);
      }

      // Main curve
      if (this.state.domainEnabled) {
        this._plotCurve((x) => evaluate(a, b, c, x), COLORS.curveMuted, 2.2);
        const dMin = Math.min(this.state.domainMin, this.state.domainMax);
        const dMax = Math.max(this.state.domainMin, this.state.domainMax);
        this._plotCurve(
          (x) => evaluate(a, b, c, x),
          COLORS.curve,
          3.2,
          [],
          dMin,
          dMax
        );
      } else {
        this._plotCurve((x) => evaluate(a, b, c, x), COLORS.curve, 2.75);
      }

      // Tangent line at hoverX
      if (this.state.showTangent && this.hoverX !== null && this.interactive) {
        const hx = this.hoverX;
        const hy = evaluate(a, b, c, hx);
        const m = derivative(a, b, hx);
        this._plotCurve((x) => m * (x - hx) + hy, COLORS.tangent, 1.5, [4, 4]);
      }

      // Key points
      if (this.showLabels) {
        // y-intercept
        this._drawPoint(0, info.yIntercept.y, COLORS.yint, 4.8);
        this._drawLabel(
          0,
          info.yIntercept.y,
          `(0, ${fmtNum(info.yIntercept.y)})`,
          COLORS.yint,
          10,
          -10
        );

        // x-intercepts (roots)
        for (const r of info.roots) {
          this._drawPoint(r, 0, COLORS.root, 5);
          const skipLabel =
            info.vertex && Math.abs(r - info.vertex.x) < 0.08 && Math.abs(info.vertex.y) < 0.08;
          if (!skipLabel) {
            this._drawLabel(r, 0, `(${fmtNum(r)}, 0)`, COLORS.root, 0, -13, "center");
          }
        }

        // Vertex
        if (info.vertex) {
          this._drawPoint(info.vertex.x, info.vertex.y, COLORS.vertex, 6, true);
          const yOffset = info.a > 0 ? 18 : -16;
          this._drawLabel(
            info.vertex.x,
            info.vertex.y,
            `頂点 (${fmtNum(info.vertex.x)}, ${fmtNum(info.vertex.y)})`,
            COLORS.vertex,
            0,
            yOffset,
            "center"
          );
        }

        // Domain max / min highlights
        if (this.state.domainEnabled) {
          const dom = analyzeDomain(a, b, c, this.state.domainMin, this.state.domainMax);
          for (const pt of dom.maxPoints) {
            const isVertex =
              info.vertex &&
              Math.abs(pt.x - info.vertex.x) < 0.08 &&
              Math.abs(pt.y - info.vertex.y) < 0.08;
            this._drawRing(pt.x, pt.y, COLORS.maxDot, 9);
            const dy = isVertex ? (info.a < 0 ? -36 : -20) : -18;
            const sy = this.toScreenY(pt.y);
            const safeDy = sy + dy < 20 ? 22 : dy;
            this._drawLabel(pt.x, pt.y, `最大 ${fmtNum(pt.y)}`, COLORS.maxDot, 0, safeDy, "center");
          }
          for (const pt of dom.minPoints) {
            const isVertex =
              info.vertex &&
              Math.abs(pt.x - info.vertex.x) < 0.08 &&
              Math.abs(pt.y - info.vertex.y) < 0.08;
            this._drawRing(pt.x, pt.y, COLORS.minDot, 9);
            const dy = isVertex ? (info.a > 0 ? 38 : 22) : 22;
            const sy = this.toScreenY(pt.y);
            const safeDy = sy + dy > this.height - 20 ? -20 : dy;
            this._drawLabel(pt.x, pt.y, `最小 ${fmtNum(pt.y)}`, COLORS.minDot, 0, safeDy, "center");
          }
        }
      }

      // Hover trace dot
      if (this.hoverX !== null && this.interactive) {
        const hy = evaluate(a, b, c, this.hoverX);
        const sy = this.toScreenY(hy);
        if (sy >= -20 && sy <= height + 20) {
          this._drawPoint(this.hoverX, hy, COLORS.curve, 5, true);
        }
      }

      ctx.restore();
    }

    _drawGrid(minX, maxX, minY, maxY, step) {
      const { ctx, width, height } = this;
      const minor = step / 2;

      ctx.lineWidth = 1;
      ctx.strokeStyle = COLORS.gridMinor;
      ctx.beginPath();
      for (let x = Math.floor(minX / minor) * minor; x <= maxX; x += minor) {
        const sx = Math.round(this.toScreenX(x)) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = Math.floor(minY / minor) * minor; y <= maxY; y += minor) {
        const sy = Math.round(this.toScreenY(y)) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = COLORS.gridMajor;
      ctx.beginPath();
      for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
        const sx = Math.round(this.toScreenX(x)) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
        const sy = Math.round(this.toScreenY(y)) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
    }

    _drawAxes(minX, maxX, minY, maxY, step) {
      const { ctx, width, height } = this;
      const ox = this.toScreenX(0);
      const oy = this.toScreenY(0);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (oy >= 0 && oy <= height) {
        ctx.moveTo(0, oy);
        ctx.lineTo(width, oy);
      }
      if (ox >= 0 && ox <= width) {
        ctx.moveTo(ox, 0);
        ctx.lineTo(ox, height);
      }
      ctx.stroke();

      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.tickText;

      // X ticks
      const yLabelPos = Math.min(height - 10, Math.max(16, oy + 15));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
        if (Math.abs(x) < 1e-6) continue;
        const sx = this.toScreenX(x);
        if (sx < 18 || sx > width - 18) continue;
        ctx.fillText(fmtNum(x, 1), sx, yLabelPos);
      }

      // Y ticks
      const xLabelPos = Math.min(width - 14, Math.max(24, ox - 8));
      ctx.textAlign = ox < 34 ? "left" : "right";
      for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
        if (Math.abs(y) < 1e-6) continue;
        const sy = this.toScreenY(y);
        if (sy < 14 || sy > height - 14) continue;
        ctx.fillText(fmtNum(y, 1), ox < 34 ? Math.max(6, ox + 8) : xLabelPos, sy);
      }

      // Axis names
      ctx.font = 'italic 600 13px "STIX Two Text", Georgia, serif';
      ctx.fillStyle = COLORS.axis;
      if (oy >= 0 && oy <= height) {
        ctx.textAlign = "right";
        ctx.fillText("x", width - 8, Math.max(14, oy - 10));
      }
      if (ox >= 0 && ox <= width) {
        ctx.textAlign = "left";
        ctx.fillText("y", Math.min(width - 14, ox + 8), 14);
      }
    }

    _plotCurve(fn, color, lineWidth, dash = [], rangeMin = null, rangeMax = null) {
      const { ctx, width } = this;
      const startX = rangeMin !== null ? Math.max(this.toMathX(0), rangeMin) : this.toMathX(0);
      const endX = rangeMax !== null ? Math.min(this.toMathX(width), rangeMax) : this.toMathX(width);
      if (endX <= startX) return;

      const samples = Math.max(180, Math.round(width * 0.7));
      const dx = (endX - startX) / samples;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);
      ctx.beginPath();

      let started = false;
      for (let i = 0; i <= samples; i++) {
        const mx = startX + i * dx;
        const my = fn(mx);
        if (!Number.isFinite(my)) {
          started = false;
          continue;
        }
        const sx = this.toScreenX(mx);
        const sy = this.toScreenY(my);
        if (sy < -4000 || sy > 4000) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawPoint(mx, my, color, radius, ring = false) {
      const sx = this.toScreenX(mx);
      const sy = this.toScreenY(my);
      if (sx < -20 || sx > this.width + 20 || sy < -20 || sy > this.height + 20) return;

      const { ctx } = this;
      ctx.save();
      if (ring) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(sx, sy, radius + 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRing(mx, my, color, radius) {
      const sx = this.toScreenX(mx);
      const sy = this.toScreenY(my);
      if (sx < -20 || sx > this.width + 20 || sy < -20 || sy > this.height + 20) return;
      const { ctx } = this;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawLabel(mx, my, text, color, ox = 0, oy = -12, align = "left") {
      const sx = this.toScreenX(mx) + ox;
      const sy = this.toScreenY(my) + oy;
      if (sx < -10 || sx > this.width + 10 || sy < 6 || sy > this.height - 6) return;

      const { ctx } = this;
      ctx.save();
      ctx.font = '600 11px "Noto Sans JP", system-ui, sans-serif';
      const metrics = ctx.measureText(text);
      const padX = 5;
      const boxW = metrics.width + padX * 2;
      const boxH = 18;
      let bx = sx;
      if (align === "center") bx = sx - boxW / 2;
      else if (align === "right") bx = sx - boxW;
      const by = sy - boxH / 2;

      // Subtle pill backing for crisp legibility over grid lines
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 5);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + boxW / 2, sy + 0.5);
      ctx.restore();
    }
  }

  window.QuadraticGraph = QuadraticGraph;
})();
