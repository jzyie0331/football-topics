(() => {
  const $ = (id) => document.getElementById(id);
  const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  // 新版素材类型（按显示顺序）
  const SECTIONS = ["梅罗", "国际足球", "中国足球"];
  const SEC_CLS = { "梅罗": "sec-ml", "国际足球": "sec-intl", "中国足球": "sec-cn" };
  const TYPES = [
    { id: "剧情线", cls: "ch-story" },
    { id: "名人评价", cls: "ch-legend" },
    { id: "球星表态", cls: "ch-talk" },
    { id: "往事旧闻", cls: "ch-past" },
    { id: "球迷舆论", cls: "ch-fans" },
    { id: "对比反差", cls: "ch-ml" },
    { id: "争议冲突", cls: "ch-drama" },
    { id: "赛场热点", cls: "ch-off" },
  ];
  // 旧版频道（11月26日～12月3日的数据），保留样式以便回看
  const LEGACY = [
    { id: "名宿谈巨星", cls: "ch-legend" },
    { id: "球星专访", cls: "ch-talk" },
    { id: "梅罗对比", cls: "ch-ml" },
    { id: "互怼与争议", cls: "ch-drama" },
    { id: "花边与恋情", cls: "ch-gossip" },
    { id: "场外与趣闻", cls: "ch-off" },
  ];
  const ORDER = [...TYPES, ...LEGACY].map((t) => t.id);
  const TYPE_CLS = Object.fromEntries([...TYPES, ...LEGACY].map((c) => [c.id, c.cls]));
  const HEAT_RANK = { S: 0, A: 1, B: 2 };

  const state = {
    dates: [], day: null,
    section: "全部", type: "全部", heat: "全部", line: "全部", q: "",
    hideUsed: false,
  };

  // ---------- 已写标记：只存在本浏览器 ----------
  const USED_KEY = "mlTopicsUsed";
  let used = {};
  try { used = JSON.parse(localStorage.getItem(USED_KEY) || "{}") || {}; } catch (e) { used = {}; }
  const saveUsed = () => { try { localStorage.setItem(USED_KEY, JSON.stringify(used)); } catch (e) { /* 忽略 */ } };
  const usedKey = (t, qi) => `${t._id}#${qi}`;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const weekday = (d) => WEEK[new Date(d + "T00:00:00").getDay()];
  const fetchJSON = (url) => fetch(url, { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  });

  // 旧数据没有 type 字段：沿用旧频道，或按关键词归类
  function legacyChannel(item) {
    if (item.channel && TYPE_CLS[item.channel]) return item.channel;
    const text = [item.title, item.quote, ...(item.tags || [])].join(" ");
    if (/女友|男友|恋情|绯闻|分手|离婚|约会|妻子|结婚|派对|夜店/.test(text)) return "花边与恋情";
    if (/C罗.*梅西|梅西.*C罗|梅罗/.test(text)) return "梅罗对比";
    if (/质疑|回怼|炮轰|批评|吐槽|冲突|矛盾|指责|争议/.test(text)) return "互怼与争议";
    if (/谈|评价|盛赞|称赞|表示|透露/.test(text)) return "名宿谈巨星";
    if (/采访|回应|计划|表态|自述/.test(text)) return "球星专访";
    return "场外与趣闻";
  }

  function normalize(t, i, date) {
    const type = (t.type && TYPE_CLS[t.type]) ? t.type : (t.type || legacyChannel(t));
    let quotes = Array.isArray(t.quotes) ? t.quotes : [];
    if (!quotes.length && t.quote) quotes = [{ text: t.quote }];
    quotes = quotes.map((q) => (typeof q === "string" ? { text: q } : q)).filter((q) => q && q.text);
    const blob = [t.title, t.quote, ...(t.about || t.tags || [])].join(" ");
    const section = SECTIONS.includes(t.section) ? t.section
      : /梅西|C罗|迷你罗|梅罗|乔治娜|安东内拉/.test(blob) ? "梅罗"
      : /国足|中超|中甲|足协|U\d+国足|中国(男|女)足|女足|亚冠/.test(blob) ? "中国足球" : "国际足球";
    const heat = HEAT_RANK[t.heat_level] !== undefined ? t.heat_level : (t.hot ? "A" : "B");
    return {
      ...t,
      _id: t.id || `${date}-${String(i + 1).padStart(2, "0")}`,
      _type: type,
      _section: section,
      _quotes: quotes,
      _heat: heat,
      _about: t.about || t.tags || [],
      _idx: i,
    };
  }

  async function init() {
    try {
      const idx = await fetchJSON("data/index.json");
      state.dates = (idx.dates || []).slice().sort().reverse();
      $("updated").textContent = idx.updated ? `更新于 ${idx.updated}` : "";
    } catch (e) {
      $("updated").textContent = "读取 data/index.json 失败";
      $("empty").hidden = false;
      $("empty").textContent = "还没有数据，或者需要通过网页服务器打开（不能直接双击 html）。";
      return;
    }
    $("dateList").innerHTML = state.dates.map((d) =>
      `<li data-d="${d}"><span>${d.slice(5).replace("-", "月")}日</span><span class="wk">${weekday(d)}</span></li>`
    ).join("");
    const h = location.hash.slice(1);
    loadDay(state.dates.includes(h) ? h : state.dates[0]);
  }

  async function loadDay(date) {
    if (!date) return;
    document.querySelectorAll("#dateList li").forEach((li) =>
      li.classList.toggle("active", li.dataset.d === date));
    history.replaceState(null, "", "#" + date);
    $("sidebar").classList.remove("open");
    let notes = "";
    try {
      const data = await fetchJSON(`data/${date}.json`);
      notes = data.notes || "";
      const items = (data.items || []).map((t, i) => normalize(t, i, date));
      items.sort((a, b) => (HEAT_RANK[a._heat] - HEAT_RANK[b._heat]) || (a._idx - b._idx));
      state.day = { date, items };
    } catch (e) {
      state.day = { date, items: [] };
    }
    state.section = "全部"; state.type = "全部"; state.heat = "全部"; state.line = "全部";
    $("dayTitle").textContent = `${date} ${weekday(date)}`;
    $("notes").hidden = !notes;
    $("notes").textContent = notes ? `收集备注：${notes}` : "";
    renderTabs();
    renderFilters();
    render();
  }

  function renderTabs() {
    const items = state.day.items || [];
    const counts = { "全部": items.length };
    items.forEach((t) => { counts[t._section] = (counts[t._section] || 0) + 1; });
    $("channelBar").innerHTML = ["全部", ...SECTIONS].map((id) => `
      <button class="ch-tab ${id === state.section ? "active" : ""}" data-ch="${esc(id)}">
        ${esc(id)}<span class="cnt">${counts[id] || 0}</span>
      </button>`).join("");
  }

  function renderFilters() {
    const all = state.day.items || [];
    const items = state.section === "全部" ? all : all.filter((t) => t._section === state.section);
    const typeCnt = {};
    items.forEach((t) => { typeCnt[t._type] = (typeCnt[t._type] || 0) + 1; });
    const isNew = all.some((t) => t.type);
    const typeIds = ORDER.filter((id) => typeCnt[id] || (isNew && TYPES.some((x) => x.id === id)));
    const typeSel = `
      <select id="typeSel" class="line-sel">
        <option value="全部">全部类型（${items.length}）</option>
        ${typeIds.map((id) => `<option value="${esc(id)}" ${state.type === id ? "selected" : ""}>${esc(id)}（${typeCnt[id] || 0}）</option>`).join("")}
      </select>`;
    const heatCnt = { S: 0, A: 0, B: 0 };
    const lines = {};
    items.forEach((t) => {
      heatCnt[t._heat] = (heatCnt[t._heat] || 0) + 1;
      if (t.storyline) lines[t.storyline] = (lines[t.storyline] || 0) + 1;
    });
    const hasHeat = items.some((t) => t.heat_level);
    const heatBtns = hasHeat ? ["全部", "S", "A", "B"].map((h) => `
      <button class="chip ${state.heat === h ? "active" : ""}" data-heat="${h}">
        ${h === "全部" ? "全部热度" : h + " 级"}${h !== "全部" ? `<span class="cnt">${heatCnt[h] || 0}</span>` : ""}
      </button>`).join("") : "";
    const lineNames = Object.keys(lines).sort((a, b) => lines[b] - lines[a]);
    const lineSel = lineNames.length ? `
      <select id="lineSel" class="line-sel">
        <option value="全部">全部剧情线</option>
        ${lineNames.map((n) => `<option value="${esc(n)}" ${state.line === n ? "selected" : ""}>${esc(n)}（${lines[n]}）</option>`).join("")}
      </select>` : "";
    $("filterBar").innerHTML = `
      ${typeSel}
      <div class="chips">${heatBtns}</div>
      ${lineSel}
      <label class="hide-used"><input type="checkbox" id="hideUsed" ${state.hideUsed ? "checked" : ""}/> 隐藏已写</label>`;
    $("filterBar").hidden = false;
  }

  function itemFullyUsed(t) {
    if (!t._quotes.length) return !!used[usedKey(t, 0)];
    return t._quotes.every((_, qi) => used[usedKey(t, qi)]);
  }

  function verifyBadge(v) {
    if (!v) return "";
    const cls = v === "存疑" ? "vf-bad" : v === "已核原始出处" ? "vf-ok" : "vf-mid";
    const label = v === "已核原始出处" ? "已核原文" : v === "仅二手转述" ? "二手转述" : v;
    return `<span class="vf ${cls}">${esc(label)}</span>`;
  }

  function render() {
    let list = state.day.items || [];
    if (state.section !== "全部") list = list.filter((t) => t._section === state.section);
    if (state.type !== "全部") list = list.filter((t) => t._type === state.type);
    if (state.heat !== "全部") list = list.filter((t) => t._heat === state.heat);
    if (state.line !== "全部") list = list.filter((t) => t.storyline === state.line);
    if (state.hideUsed) list = list.filter((t) => !itemFullyUsed(t));
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter((t) => [
        t.title, t.content, t.speaker, t.storyline, t._type, t._section, t.heat,
        ...t._quotes.map((x) => x.text + " " + (x.original || "")),
        ...t._about,
      ].join(" ").toLowerCase().includes(q));
    }
    const nQuotes = list.reduce((s, t) => s + Math.max(t._quotes.length, 1), 0);
    $("dayCount").textContent = `共 ${list.length} 条素材 · ${nQuotes} 个可写话头`;
    $("empty").hidden = list.length > 0;
    $("list").innerHTML = list.map((t) => {
      const about = t._about.filter((g) => g && g !== t._type).slice(0, 3);
      const quotes = t._quotes.map((q, qi) => {
        const k = usedKey(t, qi);
        return `
        <li class="q ${used[k] ? "used" : ""}">
          <blockquote>“${esc(q.text)}”</blockquote>
          ${q.note ? `<div class="q-note">${esc(q.note)}</div>` : ""}
          ${q.original ? `<details class="q-orig"><summary>原文</summary>${esc(q.original)}</details>` : ""}
          <div class="q-act">
            <button class="mini copy" data-copy="${esc(q.text)}">复制</button>
            <button class="mini mark" data-key="${esc(k)}">${used[k] ? "已写 ✓" : "标记已写"}</button>
          </div>
        </li>`;
      }).join("");
      const k0 = usedKey(t, 0);
      return `
      <article class="card heat-${t._heat} ${itemFullyUsed(t) ? "is-used" : ""}">
        <div class="card-top">
          <span class="heat-badge h-${t._heat}">${t._heat}</span>
          <span class="sec-badge ${SEC_CLS[t._section] || ""}">${esc(t._section)}</span>
          <span class="ch-badge ${TYPE_CLS[t._type] || ""}">${esc(t._type)}</span>
          ${t.is_followup ? `<span class="flag">后续</span>` : ""}
          ${verifyBadge(t.verify)}
          ${t.surfaced_at || t.time ? `<span class="time">${esc(String(t.surfaced_at || t.time).replace(/^\d{4}-/, ""))}</span>` : ""}
        </div>
        ${t.storyline ? `<div class="line-tag">📌 ${esc(t.storyline)}</div>` : ""}
        ${t.image ? `<img class="card-img" src="${esc(t.image)}" alt="" loading="lazy" onerror="this.remove()" />` : ""}
        <h3>${esc(t.title)}</h3>
        ${t.speaker || about.length ? `<div class="who">${t.speaker ? `<b>${esc(t.speaker)}</b>` : ""}${about.length ? ` → ${about.map(esc).join("、")}` : ""}${t.said_at ? `<span class="said">原话时间 ${esc(t.said_at)}</span>` : ""}</div>` : ""}
        ${quotes ? `<ul class="quotes">${quotes}</ul>` : ""}
        ${t.content ? `<p>${esc(t.content)}</p>` : ""}
        ${t.heat ? `<div class="heat-line">🔥 ${esc(t.heat)}</div>` : ""}
        ${t.cn_coverage ? `<div class="cov">中文圈：${esc(t.cn_coverage)}</div>` : ""}
        <div class="card-foot">
          <div class="sources">${(t.sources || []).map((s) =>
            `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name || "来源")}</a>`).join("")}</div>
          ${!t._quotes.length ? `<button class="mini mark" data-key="${esc(k0)}">${used[k0] ? "已写 ✓" : "标记已写"}</button>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  // ---------- 事件 ----------
  $("dateList").addEventListener("click", (e) => {
    const li = e.target.closest("li");
    if (li) loadDay(li.dataset.d);
  });
  $("channelBar").addEventListener("click", (e) => {
    const btn = e.target.closest(".ch-tab");
    if (!btn) return;
    state.section = btn.dataset.ch;
    state.type = "全部"; state.line = "全部";
    document.querySelectorAll(".ch-tab").forEach((x) => x.classList.toggle("active", x === btn));
    renderFilters();
    render();
  });
  $("filterBar").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    state.heat = chip.dataset.heat;
    document.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === chip));
    render();
  });
  $("filterBar").addEventListener("change", (e) => {
    if (e.target.id === "lineSel") state.line = e.target.value;
    if (e.target.id === "typeSel") state.type = e.target.value;
    if (e.target.id === "hideUsed") state.hideUsed = e.target.checked;
    render();
  });
  $("search").addEventListener("input", (e) => { state.q = e.target.value.trim(); render(); });
  $("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("list").addEventListener("click", (e) => {
    const img = e.target.closest(".card-img");
    if (img) {
      $("lightboxImg").src = img.src;
      $("lightbox").hidden = false;
      return;
    }
    const mark = e.target.closest(".mark");
    if (mark) {
      const k = mark.dataset.key;
      if (used[k]) delete used[k]; else used[k] = Date.now();
      saveUsed();
      render();
      return;
    }
    const copy = e.target.closest(".copy");
    if (copy) {
      const txt = copy.dataset.copy;
      const done = () => { copy.textContent = "已复制"; setTimeout(() => { copy.textContent = "复制"; }, 1200); };
      try {
        navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
      } catch (err) { fallbackCopy(txt, done); }
    }
  });
  function fallbackCopy(txt, done) {
    const ta = document.createElement("textarea");
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* 忽略 */ }
    ta.remove();
  }
  $("lightbox").addEventListener("click", () => { $("lightbox").hidden = true; });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("lightbox").hidden = true;
  });
  window.addEventListener("hashchange", () => {
    const d = location.hash.slice(1);
    if (state.dates.includes(d) && d !== state.day?.date) loadDay(d);
  });

  init();
})();
