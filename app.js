(function () {
  const data = window.SITE_DATA || {};
  const fmt = (n) => n.toLocaleString("en-US");
  const SVG = "http://www.w3.org/2000/svg";

  function el(name, attrs, text) {
    const node = document.createElementNS(SVG, name);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (text != null) node.textContent = text;
    return node;
  }

  function wrapWords(text, maxChars) {
    const lines = [];
    text.split(" ").forEach((w) => {
      const last = lines[lines.length - 1];
      if (last && (last + " " + w).length <= maxChars) lines[lines.length - 1] = last + " " + w;
      else lines.push(w);
    });
    return lines;
  }

  function bridgeRows(bars, W, max) {
    const labelW = 112;
    const valueW = 46;
    const rowH = 40;
    const H = bars.length * rowH;
    const x = (v) => labelW + (W - labelW - valueW) * (v / max);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });

    bars.forEach((b, i) => {
      const top = i * rowH;
      const mid = top + rowH / 2;
      const left = x(Math.min(b.from, b.to));
      const right = x(Math.max(b.from, b.to));
      const fill = b.total ? "#0c3a2c" : b.value >= 0 ? "#1f7a52" : "#c0432f";

      const lines = wrapWords(b.label, 17).slice(0, 2);
      lines.forEach((line, li) => {
        const ly = mid + 4 + (li - (lines.length - 1) / 2) * 14;
        svg.appendChild(el("text", { x: 0, y: ly, "font-size": 12, "font-weight": b.total ? 700 : 400, fill: "#3b4842" }, line));
      });

      svg.appendChild(el("rect", { x: left, y: top + 10, width: Math.max(2, right - left), height: rowH - 20, rx: 3, fill }));

      const label = b.total ? fmt(b.value) : (b.value > 0 ? "+" : "−") + fmt(Math.abs(b.value));
      svg.appendChild(el("text", { x: right + 6, y: mid + 4, "font-size": 12, "font-weight": 700, fill: b.total ? "#0f1a15" : fill }, label));

      if (i < bars.length - 1) {
        svg.appendChild(el("line", { x1: x(b.to), x2: x(b.to), y1: top + rowH - 10, y2: top + rowH + 10, stroke: "#9aa59f", "stroke-dasharray": "3 3" }));
      }
    });

    svg.insertBefore(el("line", { x1: labelW, x2: labelW, y1: 0, y2: H, stroke: "#c6ccc5" }), svg.firstChild);
    return svg;
  }

  function renderBridge(key) {
    const chart = document.getElementById("bridge-chart");
    const bridge = data.bridges && data.bridges[key];
    if (!chart || !bridge) return;

    document.getElementById("bridge-title").textContent = bridge.title;
    document.getElementById("bridge-desc").textContent = bridge.desc;

    const W = Math.max(280, Math.round(chart.clientWidth - 36) || 960);
    const narrow = W < 560;
    const steps = bridge.steps;
    const pad = { top: 30, bottom: 64, left: 4, right: 4 };
    const slot = (W - pad.left - pad.right) / steps.length;
    const H = Math.min(340, Math.max(300, W * 0.36));
    const barW = Math.min(96, slot * 0.58);
    const maxChars = Math.min(14, Math.max(8, Math.floor(slot / 7.6)));

    let running = 0;
    const bars = steps.map((s) => {
      let from;
      let to;
      if (s.total) {
        from = 0;
        to = s.value;
        running = s.value;
      } else {
        from = running;
        to = running + s.value;
        running = to;
      }
      return { ...s, from, to };
    });

    const max = Math.max(...bars.map((b) => Math.max(b.from, b.to))) * 1.08;

    if (narrow) {
      chart.replaceChildren(bridgeRows(bars, W, max));
      return;
    }

    const y = (v) => pad.top + (H - pad.top - pad.bottom) * (1 - v / max);

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });
    svg.appendChild(el("line", { x1: pad.left, x2: W - pad.right, y1: y(0), y2: y(0), stroke: "#c6ccc5" }));

    bars.forEach((b, i) => {
      const cx = pad.left + slot * i + slot / 2;
      const top = y(Math.max(b.from, b.to));
      const bottom = y(Math.min(b.from, b.to));
      const fill = b.total ? "#0c3a2c" : b.value >= 0 ? "#1f7a52" : "#c0432f";

      svg.appendChild(el("rect", { x: cx - barW / 2, y: top, width: barW, height: Math.max(2, bottom - top), rx: 4, fill }));

      if (i < bars.length - 1) {
        const next = cx + slot;
        svg.appendChild(el("line", { x1: cx + barW / 2, x2: next - barW / 2, y1: y(b.to), y2: y(b.to), stroke: "#9aa59f", "stroke-dasharray": "3 3" }));
      }

      const label = b.total ? fmt(b.value) : (b.value > 0 ? "+" : "−") + fmt(Math.abs(b.value));
      svg.appendChild(el("text", { x: cx, y: top - 10, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: b.total ? "#0f1a15" : fill }, label));

      wrapWords(b.label, maxChars).slice(0, 3).forEach((line, li) => {
        svg.appendChild(el("text", { x: cx, y: y(0) + 22 + li * 17, "text-anchor": "middle", "font-size": 13.5, "font-weight": b.total ? 700 : 400, fill: "#3b4842" }, line));
      });
    });

    chart.replaceChildren(svg);
  }

  let bridgeKey = "ebitda";
  document.querySelectorAll("[data-bridge]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-bridge]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      bridgeKey = btn.getAttribute("data-bridge");
      renderBridge(bridgeKey);
    });
  });
  renderBridge(bridgeKey);

  let lastChartWidth = 0;
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = document.getElementById("bridge-chart")?.clientWidth || 0;
      if (w !== lastChartWidth) {
        lastChartWidth = w;
        renderBridge(bridgeKey);
      }
    }, 150);
  });

  let sortKey = "rank";
  let sortDir = 1;

  function verdictClass(v) {
    if (v.startsWith("Standalone")) return "go";
    if (v.startsWith("Too small")) return "no";
    return "";
  }

  function renderScorecard() {
    const tbody = document.querySelector("#scorecard tbody");
    if (!tbody || !data.counties) return;
    const rows = data.counties.slice().sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string") return av.localeCompare(bv) * sortDir;
      return (av - bv) * sortDir;
    });
    tbody.innerHTML = rows
      .map(
        (c) => `<tr class="${c.rank === 1 ? "top" : ""}">
        <td>${c.rank}</td>
        <td><strong>${c.name}</strong><div class="sub">${c.region}</div></td>
        <td><div class="score-cell"><span>${c.score}</span><span class="mini-bar"><span style="width:${c.score}%"></span></span></div></td>
        <td>$${fmt(c.income)}</td>
        <td>${c.own}%</td>
        <td>${c.competition}</td>
        <td><span class="pill ${verdictClass(c.verdict)}">${c.verdict}</span></td>
      </tr>`
      )
      .join("");
  }

  document.querySelectorAll("#scorecard [data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-sort");
      if (sortKey === key) sortDir *= -1;
      else {
        sortKey = key;
        sortDir = ["name", "rank", "competition", "verdict"].includes(key) ? 1 : -1;
      }
      renderScorecard();
    });
  });
  renderScorecard();

  const tornado = document.getElementById("tornado");
  if (tornado && data.tornado) {
    const max = Math.max(...data.tornado.map((d) => d.swing));
    tornado.innerHTML = data.tornado
      .map((d) => {
        const w = Math.round((d.swing / max) * 100);
        return `<div class="tornado-row${d.swing < 30 ? " small" : ""}">
          <div>${d.driver}</div>
          <div class="tornado-bar"><span style="width:${w}%"></span></div>
          <div class="tornado-val">${d.swing}</div>
        </div>`;
      })
      .join("");
  }

  const heat = document.getElementById("heatmap");
  if (heat && data.heatmap) {
    const vals = data.heatmap.values.flat();
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const color = (v) => {
      if (v < 0) return `rgba(192, 67, 47, ${0.18 + (Math.abs(v) / Math.abs(min)) * 0.5})`;
      return `rgba(31, 122, 82, ${0.08 + (v / max) * 0.55})`;
    };
    let html = "<thead><tr><th>Wage ↓ / Util. →</th>" + data.heatmap.utils.map((u) => `<th>${u}</th>`).join("") + "</tr></thead><tbody>";
    data.heatmap.wages.forEach((w, i) => {
      html += `<tr><th>${w}</th>`;
      data.heatmap.values[i].forEach((v, j) => {
        const base = w === "Base" && data.heatmap.utils[j] === "Base";
        html += `<td class="${base ? "base" : ""}" style="background:${color(v)}">${v}</td>`;
      });
      html += "</tr>";
    });
    heat.innerHTML = html + "</tbody>";
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Live SQL in the hero
  const QUERIES = [
    {
      file: "arr_rollforward.sql",
      sql: "-- net new ARR by month\nSELECT month,\n  SUM(new + expansion - churn) AS net_new\nFROM arr_movements\nGROUP BY month\nORDER BY month;",
      out: "12 rows · net new ARR <b>+$800K</b>"
    },
    {
      file: "ar_aging.sql",
      sql: "-- who to call this week\nSELECT customer, SUM(balance) AS past_due\nFROM ar_open\nWHERE days_out > 60\nGROUP BY customer\nORDER BY past_due DESC LIMIT 5;",
      out: "5 rows · collections list <b>ready</b>"
    },
    {
      file: "adj_ebitda.sql",
      sql: "-- reported to adjusted EBITDA\nSELECT ebitda\n  + owner_comp_addback\n  + one_time_costs AS adj_ebitda\nFROM monthly_pnl\nWHERE month = '2026-11';",
      out: "1 row · adj. EBITDA <b>$1,495K</b>"
    },
    {
      file: "county_shortlist.sql",
      sql: "-- Jamiez expansion shortlist\nSELECT county, score\nFROM county_viability\nWHERE score >= 55\nORDER BY score DESC;",
      out: "4 rows · <b>Alameda</b> leads at 77"
    }
  ];

  const KEYWORDS = new Set(["SELECT", "FROM", "WHERE", "GROUP", "BY", "ORDER", "DESC", "LIMIT", "AS", "AND"]);
  const FUNCS = new Set(["SUM", "COUNT", "AVG"]);
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  function tokenize(sql) {
    const re = /(--[^\n]*)|('[^']*')|(\b\d+\b)|([A-Za-z_]+)|(\s+|.)/g;
    const tokens = [];
    let m;
    while ((m = re.exec(sql))) {
      let cls = "";
      if (m[1]) cls = "cm";
      else if (m[2]) cls = "str";
      else if (m[3]) cls = "num";
      else if (m[4] && KEYWORDS.has(m[4])) cls = "kw";
      else if (m[4] && FUNCS.has(m[4])) cls = "fn";
      tokens.push({ text: m[0], cls });
    }
    return tokens;
  }

  function highlight(tokens, n) {
    let html = "";
    for (const t of tokens) {
      if (n <= 0) break;
      const part = esc(t.text.slice(0, n));
      n -= t.text.length;
      html += t.cls ? `<span class="${t.cls}">${part}</span>` : part;
    }
    return html;
  }

  const term = document.querySelector(".terminal");
  const codeEl = document.getElementById("sql-code");
  const outEl = document.getElementById("sql-out");
  const fileEl = document.getElementById("sql-file");

  if (term && codeEl) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let onScreen = true;

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        onScreen = entries[0].isIntersecting;
      }).observe(term);
    }

    const ready = async () => {
      while (!onScreen || document.hidden) await wait(300);
    };

    const show = (q, n, tokens) => {
      fileEl.textContent = q.file;
      codeEl.innerHTML = highlight(tokens, n);
    };

    if (reduceMotion) {
      const q = QUERIES[0];
      show(q, q.sql.length, tokenize(q.sql));
      outEl.innerHTML = q.out;
      outEl.classList.add("show");
    } else {
      (async function loop() {
        let i = 0;
        for (;;) {
          const q = QUERIES[i % QUERIES.length];
          const tokens = tokenize(q.sql);
          term.classList.add("typing");
          for (let n = 1; n <= q.sql.length; n++) {
            await ready();
            show(q, n, tokens);
            const ch = q.sql[n - 1];
            await wait(ch === "\n" ? 160 : 24 + Math.random() * 42);
          }
          term.classList.remove("typing");
          await wait(450);
          outEl.innerHTML = q.out;
          outEl.classList.add("show");
          await wait(3200);
          outEl.classList.remove("show");
          term.classList.add("typing");
          for (let n = q.sql.length; n >= 0; n -= 3) {
            await ready();
            show(q, n, tokens);
            await wait(10);
          }
          codeEl.innerHTML = "";
          term.classList.remove("typing");
          await wait(500);
          i++;
        }
      })();
    }
  }

  // Pointer follower (mouse) and tap ripple (touch)
  const DARK = ".topbar, .hero, .recommend, .contact, footer";
  const INTERACTIVE = "a, button, [role='tab']";

  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const dot = document.createElement("div");
    dot.className = "pointer-dot";
    dot.setAttribute("aria-hidden", "true");
    dot.appendChild(document.createElement("span"));
    document.body.appendChild(dot);

    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let started = false;

    const tick = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(tick);
    };

    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!started) {
        x = tx;
        y = ty;
        started = true;
        requestAnimationFrame(tick);
      }
      dot.classList.add("visible");
      const t = e.target instanceof Element ? e.target : null;
      dot.classList.toggle("dark", !!(t && t.closest(DARK)));
      dot.classList.toggle("grow", !!(t && t.closest(INTERACTIVE)));
    });

    document.addEventListener("pointerdown", () => dot.classList.add("press"));
    document.addEventListener("pointerup", () => dot.classList.remove("press"));
    document.documentElement.addEventListener("mouseleave", () => dot.classList.remove("visible"));
  }

  if (!reduceMotion) {
    document.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      const r = document.createElement("span");
      r.className = "tap-ripple";
      if (e.target instanceof Element && e.target.closest(DARK)) r.classList.add("dark");
      r.style.left = e.clientX + "px";
      r.style.top = e.clientY + "px";
      r.addEventListener("animationend", () => r.remove());
      document.body.appendChild(r);
    }, { passive: true });
  }
})();
