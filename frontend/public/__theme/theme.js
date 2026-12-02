// Najdiyah theme layer: one language at a time, shemagh robots, journey stepper, companion robot
(function () {
  const AR_RE = /[؀-ۿ]/, LA_RE = /[A-Za-z]/;
  const lang = () => (document.documentElement.lang === "en" ? "en" : "ar");
  const ROBOT = { 2: "clay", 3: "palm", 4: "brown", 5: "brown" };  // stage number -> robot (NAWA, stage 1, uses robot_core)
  // Safety net for any stale text that still carries an old agent count: the network has five agents.
  const SWAP = [[/Agents Registered (9\/9|6\/6)/g, "Agents Registered 5/5"], [/^(9\/9|6\/6)$/g, "5/5"], [/(9\/9|6\/6) Agents Registered/g, "5/5 Agents Registered"], [/Coordinating (9|6) Specialized Agents/g, "Coordinating 4 Specialist Agents"],
    [/(Nine|Six) specialized/g, "Five"], [/all (9|6) specialized/g, "all 5"], [/(9|6) وكلاء/g, "5 وكلاء"], [/الوكلاء (التسعة|الستة)/g, "الوكلاء الخمسة"], [/(تسعة|ستة) وكلاء/g, "خمسة وكلاء"]];

  // ── 1. one language only ──────────────────────────────────────────
  const SEP = /^[\s|•&\/\-—:,·]+|[\s|•&\/\-—:,·]+$/g;
  function strip(t, keep) {
    const drop = keep === "ar" ? /^[A-Za-zÀ-ÿ'’]+$/ : /^[؀-ۿً-ٟ]+$/;
    let out = (t.match(/[؀-ۿً-ٟ]+|[A-Za-zÀ-ÿ'’]+|[^A-Za-zÀ-ÿ'’؀-ۿ]+/g) || []).map((p) => (drop.test(p) ? " " : p)).join("");
    out = out.replace(/\(\s*\)/g, " ").replace(/\s*[|•]\s*\(/g, " (").replace(/(\s*[|•&\/—:·]\s*){2,}/g, " • ").replace(/\s{2,}/g, " ");
    const keepRe = keep === "ar" ? AR_RE : LA_RE;
    const m = out.match(/\(([^()]*)\)/);
    if (m && keepRe.test(m[1]) && !keepRe.test(out.replace(m[0], ""))) out = out.replace(m[0], m[1]);
    out = out.replace(SEP, "").trim();
    return out;
  }
  const ORIG = new WeakMap(), LAST = new WeakMap();
  function convert(base, L, dict) {
    let t = base; for (const [a, b] of SWAP) t = t.replace(a, b);
    const tr = t.trim(); if (!tr) return t;
    const hasA = AR_RE.test(tr), hasL = /[A-Za-z]{2}/.test(tr);
    if (L === "ar") {
      if (dict[tr] !== undefined) t = t.replace(tr, dict[tr]);
      else if (hasA && hasL) { let s = strip(tr, "ar"); if (dict[s] !== undefined) s = dict[s]; if (s) t = t.replace(tr, s); }
    } else if (hasA && hasL) { const s = strip(tr, "en"); if (s) t = t.replace(tr, s); }
    return t;
  }
  function purify() {
    const L = lang(), dict = window.NJ_AR || {};
    for (const o of document.querySelectorAll("option")) {
      if (o.closest("[data-nj-keep]")) continue; // bilingual components render their own language
      const cur = o.textContent;
      if (o.dataset.njOut !== cur) o.dataset.njOrig = cur;
      const base = o.dataset.njOrig.trim(); let v = base;
      if (L === "ar") { if (dict[base] !== undefined) v = dict[base]; else if (AR_RE.test(base)) { const m = base.match(/\(([^()]*[؀-ۿ][^()]*)\)/); v = m ? m[1].trim() : strip(base, "ar"); } }
      else if (AR_RE.test(base)) v = strip(base, "en") || base;
      if (v !== cur) o.textContent = v;
      o.dataset.njOut = o.textContent;
    }
    for (const h of document.querySelectorAll("[data-nj-hid]")) if (L === "ar") { h.style.display = ""; delete h.dataset.njHid; }
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest("script,style,#nj-rafiq,#nj-steps,textarea,option,[data-nj-keep]")) continue;
      if (p.closest(".font-mono") && !(L === "ar" && dict[n.nodeValue.trim()] !== undefined) && !SWAP.some(([a]) => a.test(n.nodeValue))) continue;
      if (LAST.get(n) !== n.nodeValue) ORIG.set(n, n.nodeValue);
      const base = ORIG.get(n), out = convert(base, L, dict);
      if (out !== n.nodeValue) n.nodeValue = out;
      LAST.set(n, n.nodeValue);
      if (L === "en") {
        const tr = out.trim();
        if (AR_RE.test(tr) && !/[A-Za-z]{2}/.test(tr) && p.children.length === 0) {
          const sib = p.previousElementSibling || p.nextElementSibling;
          if (sib && /[A-Za-z]{3}/.test(sib.textContent)) { p.style.display = "none"; p.dataset.njHid = "1"; }
        }
      }
    }
  }

  // ── 2. shemagh robots on agent cards, muqassab robot on the core ───
  function img(src, size) {
    const i = document.createElement("img");
    i.src = "/__theme/" + src; i.alt = "";
    i.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;box-shadow:0 4px 12px -4px rgba(31,59,46,.5);flex-shrink:0`;
    i.dataset.nj = "1"; return i;
  }
  // React-safe: never add/remove nodes inside React trees; only set styles/attributes
  function robots() {
    const isLab = (e) => e.children.length === 0 && /^(Agent|الوكيل|Stage|المرحلة)\s*[2-5]$/.test(e.textContent.trim());
    for (const lab of [...document.querySelectorAll("main span, main div, main p")].filter(isLab)) {
      const k = +lab.textContent.trim().slice(-1);
      let card = lab;
      while (card.parentElement && card.parentElement.closest("main") && [...card.parentElement.querySelectorAll("*")].filter(isLab).length === 1) card = card.parentElement;
      const svg = [...card.querySelectorAll("svg")].find((s) => { const r = s.getBoundingClientRect(); return r.width > 14 && r.width < 60 && !s.closest("a,button") && !s.parentElement.contains(lab); });
      const NC = { 2: "#B5652F", 3: "#4C7A5C", 4: "#8A6A45", 5: "#8A6A45" };
      const NAMES = /^(رصد|بصيرة|رواق|دليل|إتقان|اتقان|RASD|BASEERAH|RIWAQ|DALEEL|ITQAN)$/;
      for (const el of card.querySelectorAll("span,h3,h4,p,div")) {
        if (el.children.length || !NAMES.test(el.textContent.replace(/[\u064B-\u0652\s]/g, ""))) continue;
        Object.assign(el.style, { fontSize: "26px", lineHeight: "1.3", fontWeight: "700", color: NC[k],
          fontFamily: document.documentElement.lang === "en" ? "Tajawal, sans-serif" : '"Aref Ruqaa", serif' });
        el.style.setProperty("color", NC[k], "important");
      }
      if (!svg) continue;
      const box = svg.parentElement;
      if (box.dataset.njBot === String(k)) continue;
      box.dataset.njBot = String(k);
      svg.style.visibility = "hidden";
      Object.assign(box.style, { width: "54px", height: "54px", minWidth: "54px", borderRadius: "50%", border: "0", padding: "0",
        background: "url(/__theme/robotc_" + ROBOT[k] + ".png) center/cover no-repeat", boxShadow: "0 4px 12px -4px rgba(31,59,46,.5)" });
    }
    const core = [...document.querySelectorAll("main h3, main h4, main div, main span")].find((e) => e.children.length === 0 && /NAWA|نواة|نَواة/.test(e.textContent) && e.closest("[class*='bg-najdi-dark']"));
    if (core) { const host = core.closest("[class*='bg-najdi-dark']"); if (host) host.dataset.njCore = "1"; }
  }

  // ── 3. journey stepper on the four working pages ─────────────────
  const STEPS = [["/inspect", "التقاط الصورة", "Capture"], ["/analysis", "تحليل الأضرار", "Analyse"], ["/review", "مراجعة المختص", "Review"], ["/reports", "التقرير", "Report"]];
  function stepper() {
    const main = document.querySelector("main"); if (!main) return;
    const idx = STEPS.findIndex((s) => location.pathname.startsWith(s[0]));
    let bar = document.getElementById("nj-steps");
    if (idx < 0) { if (bar) bar.remove(); return; }
    const L = lang(), key = idx + L;
    if (bar && bar.dataset.key === key && bar.parentElement === main) return;
    if (bar) bar.remove();
    bar = document.createElement("nav"); bar.id = "nj-steps"; bar.dataset.key = key;
    bar.innerHTML = STEPS.map((s, i) => `<a data-href="${s[0]}" class="${i < idx ? "done" : i === idx ? "now" : ""}"><b>${i < idx ? "✓" : i + 1}</b><span>${L === "ar" ? s[1] : s[2]}</span></a>`).join("<i></i>");
    bar.addEventListener("click", (e) => { const a = e.target.closest("a[data-href]"); if (a) window.next?.router?.push(a.dataset.href); });
    main.prepend(bar);
  }

  // ── 4. companion robot ───────────────────────────────────────────
  const G = {
    "/": { ar: ["أهلاً بك في نجديّة", "هذه لوحة التحكم: ترى فيها عدد المباني والفحوص والحالات التي تنتظر المختص.", [["ابدأ فحصاً جديداً", "/inspect"], ["جرّب التحليل الفوري", "/test-lab"]]],
           en: ["Welcome to Najdiyah", "This dashboard shows buildings, inspections and the cases waiting for a specialist.", [["Start an inspection", "/inspect"], ["Try instant analysis", "/test-lab"]]] },
    "/inspect": { ar: ["الخطوة 1: التقاط الصورة", "اختر المبنى والواجهة، ثم صوّر الجدار أو ارفع صورته، واضغط «أرسل الفحص» لتبدأ الوكلاء التحليل تلقائياً.", [["التالي: نتيجة التحليل", "/analysis"]]],
                  en: ["Step 1: Capture", "Pick the building and wall, take or upload a photo, then submit. The agents start automatically.", [["Next: analysis", "/analysis"]]] },
    "/analysis": { ar: ["الخطوة 2: تحليل الأضرار", "بدّل بين الصورة الأصلية وقناع الذكاء الاصطناعي، والجدول تحتها يبيّن كل ضرر ونوعه وخطورته.", [["التالي: مراجعة المختص", "/review"]]],
                   en: ["Step 2: Analysis", "Switch between the photo and the AI mask. The table lists each defect, its type and severity.", [["Next: review", "/review"]]] },
    "/review": { ar: ["الخطوة 3: مراجعة المختص", "راجع تصنيف كل ضرر وخطورته وعدّله إن لزم، ثم اعتمد خطة الترميم.", [["التالي: التقرير", "/reports"]]],
                 en: ["Step 3: Review", "Check each defect's class and severity, adjust if needed, then approve the plan.", [["Next: report", "/reports"]]] },
    "/reports": { ar: ["الخطوة 4: التقرير", "نزّل التقرير الرسمي بصيغة PDF لأي فحص.", [["ابدأ فحصاً جديداً", "/inspect"]]],
                  en: ["Step 4: Report", "Download the official PDF report for any inspection.", [["New inspection", "/inspect"]]] },
    "/network": { ar: ["منظومة الوكلاء", "خمسة وكلاء: نواة تنسق رصد وبصيرة ورواق ودليل بالترتيب، ويسلّم كل وكيل نتيجته للتالي.", [["جرّب المسار كاملاً", "/inspect"]]],
                  en: ["The agents", "Five agents: NAWA runs RASD, BASEERAH, RIWAQ and DALEEL in order; each hands its result to the next.", [["Try the full flow", "/inspect"]]] },
    "/vision": { ar: ["النظارة الذكية", "وجّه الكاميرا نحو الجدار وابدأ المسح؛ النتائج من محرك التحليل الفعلي وتُحفظ في سجل المبنى عند الالتقاط.", [["التوأم الرقمي", "/digital-twin"]]], en: ["NAJDIYAH VISION", "Point the camera at a wall and scan; results come from the real analysis engine and are saved to the building record on capture.", [["Digital twin", "/digital-twin"]]] },
    "/digital-twin": { ar: ["التوأم الرقمي", "النموذج مرتبط بفحوصات المبنى وصورها الأصلية؛ فعّل الطبقات واضغط على أي ضرر لبطاقته.", []], en: ["Digital twin", "Linked to the building's inspections and original photos; toggle layers and click any damage for its card.", []] },
    "/ndt": { ar: ["الفحص غير الإتلافي", "استيراد بيانات الأجهزة المتخصصة (حراري، LiDAR، GPR، موجات فوق صوتية، استشعار عن بعد) وربطها بالمبنى.", []], en: ["NDT & remote sensing", "Import data from specialist devices and link it to the building.", []] },
    "/test-lab": { ar: ["معمل التحليل الفوري", "ارفع صورة أي جدار طيني وشاهد الأضرار تُكتشف خلال ثوانٍ.", []], en: ["Instant lab", "Upload any mud-wall photo and watch the damage being detected in seconds.", []] },
    "/map": { ar: ["خريطة التلف", "كل نقطة معلم أو موقع ضرر، اضغطها لترى بياناتها.", []], en: ["Damage map", "Each pin is a monument or a defect; click it for details.", []] },
    "/buildings": { ar: ["سجل المباني", "اختر معلماً لترى واجهاته وتبدأ فحصه.", [["ابدأ فحصاً", "/inspect"]]], en: ["Buildings", "Pick a monument to see its walls and start an inspection.", [["Start", "/inspect"]]] },
    "/sensors": { ar: ["مستشعرات السلامة", "قراءات الرطوبة والاهتزاز والميلان لكل جدار، مع حدود الأمان.", []], en: ["Sensors", "Moisture, vibration and tilt readings for each wall, with safe limits.", []] },
    "/conservation": { ar: ["توصيات الترميم", "لكل ضرر معالجة مقترحة ومواد معتمدة ومحاذير، من مراجع اليونسكو وهيئة التراث.", []], en: ["Conservation", "Each defect gets a treatment, approved materials and precautions from UNESCO and the Heritage Commission.", []] },
    "/monitoring": { ar: ["المراقبة الزمنية", "مقارنة صورة الجدار السابقة بالحالية لقياس تطور الضرر.", []], en: ["Monitoring", "Compare the previous and current photo of a wall to measure how damage evolves.", []] },
    "/knowledge": { ar: ["قاعدة المعرفة", "ابحث في أدلة الترميم المعتمدة.", []], en: ["Knowledge base", "Search the approved conservation guides.", []] },
  };
  const AG = {
    rasd: ["robotc_clay.png", "رصد", "RASD", "يتحقق من الصورة ويطمس الوجوه", "Checks the photo, blurs faces", "#B5652F"],
    baseerah: ["robotc_palm.png", "بصيرة", "BASEERAH", "يكتشف الأضرار", "Detects damage", "#4C7A5C"],
    riwaq: ["robotc_brown.png", "رواق", "RIWAQ", "يقيس الخطورة ويقترح المعالجة", "Measures severity, suggests treatment", "#8A6A45"],
    daleel: ["robotc_brown.png", "دليل", "DALEEL", "يربط النتائج بالموقع والتوأم والسجل الزمني", "Links results to place, twin & time", "#8A6A45"],
    core: ["robot_core.png", "نواة", "NAWA", "ينسق الوكلاء", "Coordinates the agents", "#D6A24E"],
  };
  const PAGE_AG = { "/": ["core"], "/inspect": ["rasd"], "/analysis": ["baseerah", "riwaq"], "/test-lab": ["baseerah", "riwaq"],
    "/review": ["core"], "/reports": ["core"], "/map": ["daleel"], "/monitoring": ["daleel"], "/sensors": ["rasd", "daleel"],
    "/vision": ["rasd", "baseerah"], "/digital-twin": ["daleel"], "/ndt": ["rasd", "riwaq"],
    "/conservation": ["riwaq"], "/knowledge": ["riwaq"], "/network": ["core"], "/buildings": ["rasd"] };
  function rafiq() {
    let box = document.getElementById("nj-rafiq");
    if (!box) {
      box = document.createElement("div"); box.id = "nj-rafiq";
      box.innerHTML = `<div class="nj-bubble"><button class="nj-x" aria-label="close">×</button><h4></h4><p></p><div class="nj-acts"></div></div>
        <button class="nj-bot" aria-label="assistant"><img src="/__theme/robot_core.png" alt=""><span class="nj-name"></span></button>`;
      document.body.appendChild(box);
      box.querySelector(".nj-bot").onclick = () => { box.classList.toggle("closed"); try { localStorage.setItem("nj_rafiq_closed", box.classList.contains("closed") ? "1" : "0"); } catch (e) {} };
      box.querySelector(".nj-x").onclick = () => box.querySelector(".nj-bot").click();
      box.querySelector(".nj-acts").addEventListener("click", (e) => { const b = e.target.closest("[data-href]"); if (b) window.next?.router?.push(b.dataset.href); });
      try { const v = localStorage.getItem("nj_rafiq_closed"); if (v === "1" || (v === null && innerWidth < 760)) box.classList.add("closed"); } catch (e) {}
    }
    const L = lang(), path = "/" + (location.pathname.split("/")[1] || "");
    const g = (G[path] || G["/"])[L], key = path + L;
    box.dir = L === "ar" ? "rtl" : "ltr";
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.querySelector(".nj-name").textContent = "";
    const ids = PAGE_AG[path] || ["core"];
    box.querySelector(".nj-bot img").src = "/__theme/" + AG[ids[0]][0];
    let crew = box.querySelector(".nj-crew");
    if (!crew) { crew = document.createElement("div"); crew.className = "nj-crew"; box.querySelector(".nj-bubble").insertBefore(crew, box.querySelector(".nj-bubble h4")); }
    crew.innerHTML = '<span class="lbl">' + (L === "ar" ? (ids.length > 1 ? "يعمل هنا الوكيلان" : "يعمل هنا") : (ids.length > 1 ? "Agents at work here" : "Agent at work here")) + "</span>" +
      ids.map((id) => { const a = AG[id]; return '<div class="ag"><img src="/__theme/' + a[0] + '" alt=""><div><b style="color:' + a[5] + '">' + (L === "ar" ? a[1] : a[2]) + "</b><small>" + (L === "ar" ? a[3] : a[4]) + "</small></div></div>"; }).join("");
    box.querySelector("h4").textContent = g[0];
    box.querySelector("p").textContent = g[1];
    box.querySelector(".nj-acts").innerHTML = g[2].map(([t, h]) => `<button data-href="${h}">${t}</button>`).join("");
    box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop");
  }


  // ── 5. simplified, grouped side menu ─────────────────────────────
  const MENU = [
    ["ابدأ من هنا", "Start", [["/home", "FaHome", "الرئيسية", "Home"], ["/?app=1", "FaGauge", "لوحة التحكم", "Dashboard"]]],
    ["خطوات الفحص", "Inspection flow", [["/inspect", "1", "التقاط الصورة", "Capture"], ["/vision", "", "النظارة الذكية", "Smart glasses"], ["/analysis", "2", "تحليل الأضرار", "Analysis"], ["/review", "3", "مراجعة المختص", "Review"], ["/reports", "4", "التقارير", "Reports"]]],
    ["المتابعة", "Monitoring", [["/map", "", "خريطة التلف", "Damage map"], ["/digital-twin", "", "التوأم الرقمي", "Digital twin"], ["/monitoring", "", "المراقبة الزمنية", "Over time"], ["/sensors", "", "المستشعرات", "Sensors"], ["/ndt", "", "الفحص غير الإتلافي", "NDT"], ["/conservation", "", "توصيات الترميم", "Conservation"]]],
    ["المنصة", "Platform", [["/network", "", "الوكلاء", "Agents"], ["/buildings", "", "المباني", "Buildings"], ["/knowledge", "", "قاعدة المعرفة", "Knowledge"], ["/test-lab", "", "التحليل الفوري", "Instant lab"]]],
    ["الإدارة", "Admin", [["/users", "", "المستخدمون", "Users"], ["/settings", "", "الإعدادات", "Settings"]]],
  ];
  function sideNav() {
    const aside = document.querySelector("aside"); if (!aside) return;
    const L = lang(); let box = document.getElementById("nj-nav");
    const path = location.pathname === "/" ? "/?app=1" : location.pathname, key = L + path;
    if (box && box.dataset.key === key && box.parentElement === aside) return;
    if (!box) { box = document.createElement("div"); box.id = "nj-nav"; box.addEventListener("click", (e) => { const a = e.target.closest("[data-href]"); if (!a) return; const h = a.dataset.href; if (h === "/home") location.href = "/home"; else window.next?.router?.push(h === "/?app=1" ? "/" : h); }); }
    box.dataset.key = key;
    box.innerHTML = MENU.map(([ga, ge, items]) => '<div class="g"><h6>' + (L === "ar" ? ga : ge) + '</h6>' + items.map(([h, n, a, e]) =>
      '<a data-href="' + h + '" class="' + (path === h || (h !== "/?app=1" && h !== "/home" && path.startsWith(h)) ? "on" : "") + '">' + (/^\d$/.test(n) ? '<b>' + n + '</b>' : '<i></i>') + '<span>' + (L === "ar" ? a : e) + '</span></a>').join("") + '</div>').join("");
    if (box.parentElement !== aside) aside.appendChild(box);
  }

  // ── 6. top tabs: logical groups with dropdowns ───────────────────
  const NAV = [
    ["/home", "الرئيسية", "Home"],
    ["الفحص", "Inspection", [["/inspect", "التقاط الصورة", "Capture"], ["/vision", "النظارة الذكية", "NAJDIYAH VISION"], ["/analysis", "نتائج التحليل", "Analysis results"], ["/review", "مراجعة المختص", "Specialist review"], ["/reports", "التقارير", "Reports"], ["/test-lab", "تحليل فوري لصورة", "Instant analysis"]]],
    ["المتابعة", "Monitoring", [["/map", "خريطة الأضرار", "Damage map"], ["/digital-twin", "التوأم الرقمي", "Digital twin"], ["/monitoring", "تطور الضرر عبر الزمن", "Change over time"], ["/sensors", "المستشعرات", "Sensors"], ["/ndt", "الفحص غير الإتلافي", "NDT & remote sensing"]]],
    ["الترميم", "Conservation", [["/conservation", "توصيات الترميم", "Recommendations"], ["/knowledge", "مراجع الترميم", "References"]]],
    ["/buildings", "المعالم", "Monuments"],
    ["الإدارة", "Admin", [["/?app=1", "لوحة المؤشرات", "Dashboard"], ["/users", "المستخدمون والصلاحيات", "Users & roles"], ["/settings", "الإعدادات", "Settings"]]],
  ];
  const isOn = (h, path) => h === path || (h !== "/?app=1" && h !== "/home" && path.startsWith(h));
  function go(h) { if (h === "/home") location.href = "/home"; else window.next?.router?.push(h === "/?app=1" ? "/" : h); }
  function topTabs() {
    if (!document.querySelector("header")) return;
    const L = lang(), path = location.pathname === "/" ? "/?app=1" : location.pathname, key = L + path;
    let bar = document.getElementById("nj-tabs");
    if (bar && bar.dataset.key === key && bar.parentElement === document.body) return;
    if (!bar) {
      bar = document.createElement("nav"); bar.id = "nj-tabs";
      bar.addEventListener("click", (e) => {
        if (e.target.closest(".lang")) { const b = [...document.querySelectorAll("header button")].find((x) => /English|العربية|عربي/.test(x.textContent)); if (b) b.click(); return; }
        const a = e.target.closest("[data-href]"); if (a) { bar.querySelectorAll(".dd.open").forEach((d) => d.classList.remove("open")); go(a.dataset.href); return; }
        const d = e.target.closest(".dd"); if (d) { const o = d.classList.contains("open"); bar.querySelectorAll(".dd.open").forEach((x) => x.classList.remove("open")); if (!o) d.classList.add("open"); }
      });
      document.addEventListener("click", (e) => { if (!e.target.closest("#nj-tabs")) bar.querySelectorAll(".dd.open").forEach((d) => d.classList.remove("open")); });
    }
    bar.dataset.key = key; bar.dir = L === "ar" ? "rtl" : "ltr";
    const t = (ar, en) => (L === "ar" ? ar : en);
    bar.innerHTML = '<div class="row"><a class="brand" data-href="/home"><img src="/__theme/robot_core.png" alt="">' + t("نجديّة", "Najdiyah") + '</a><div class="tabs">' +
      NAV.map((n) => Array.isArray(n[2])
        ? '<span class="dd ' + (n[2].some(([h]) => isOn(h, path)) ? "on" : "") + '">' + t(n[0], n[1]) + ' ▾<div class="menu">' +
          n[2].map(([h, ar, en]) => '<a data-href="' + h + '" class="' + (isOn(h, path) ? "on" : "") + '">' + t(ar, en) + "</a>").join("") + "</div></span>"
        : '<a data-href="' + n[0] + '" class="' + (isOn(n[0], path) || (n[0] === "/home" && false) ? "on" : "") + '">' + t(n[1], n[2]) + "</a>").join("") +
      '</div><button class="lang">' + t("English", "العربية") + "</button></div>";
    if (bar.parentElement !== document.body || bar !== document.body.firstElementChild) document.body.prepend(bar);
  }

  // ── inspection steps bar inside the Inspection group ─────────────
  const STEPS2 = [["/inspect", "التقاط الصورة", "Capture"], ["/analysis", "التحليل", "Analysis"], ["/review", "مراجعة المختص", "Review"], ["/reports", "التقرير", "Report"]];
  function steps2() {
    let bar = document.getElementById("nj-steps2");
    const idx = STEPS2.findIndex(([h]) => location.pathname.startsWith(h));
    if (idx < 0) { if (bar) bar.style.display = "none"; return; }
    const L = lang(), key = idx + L;
    if (!bar) { bar = document.createElement("nav"); bar.id = "nj-steps2"; bar.addEventListener("click", (e) => { const a = e.target.closest("[data-href]"); if (a) go(a.dataset.href); }); }
    bar.style.display = "";
    if (bar.dataset.key !== key) {
      bar.dataset.key = key; bar.dir = L === "ar" ? "rtl" : "ltr";
      bar.innerHTML = '<div class="in">' + STEPS2.map(([h, ar, en], i) => '<a data-href="' + h + '" class="' + (i < idx ? "done" : i === idx ? "now" : "") + '"><b>' + (i < idx ? "✓" : i + 1) + "</b>" + (L === "ar" ? ar : en) + "</a>").join("<i></i>") + "</div>";
    }
    const tabs = document.getElementById("nj-tabs");
    if (tabs && bar.previousElementSibling !== tabs) tabs.insertAdjacentElement("afterend", bar);
  }
  const TITLES = { "/inspect": ["التقاط صورة الجدار", "Capture a wall photo"], "/analysis": ["نتائج التحليل", "Analysis results"], "/review": ["مراجعة المختص واعتماد النتائج", "Specialist review"],
    "/reports": ["التقارير", "Reports"], "/map": ["خريطة الأضرار", "Damage map"], "/network": ["الوكلاء", "The agents"], "/buildings": ["المعالم", "Monuments"],
    "/monitoring": ["تطور الضرر عبر الزمن", "Change over time"], "/sensors": ["المستشعرات", "Sensors"], "/vision": ["النظارة الذكية", "NAJDIYAH VISION"], "/digital-twin": ["التوأم الرقمي", "Digital twin"], "/ndt": ["الفحص غير الإتلافي", "NDT & remote sensing"], "/conservation": ["توصيات الترميم", "Conservation"], "/knowledge": ["مراجع الترميم", "Conservation references"] };
  function titles() {
    const t = TITLES["/" + (location.pathname.split("/")[1] || "")]; const h = document.querySelector("main h1"); if (!t || !h) return;
    const want = t[lang() === "ar" ? 0 : 1];
    if (h.dataset.nj !== want) { [...h.childNodes].forEach((c) => { if (c.nodeType === 3) c.remove(); }); h.querySelectorAll("span").forEach((x) => x.remove()); h.append(want); h.dataset.nj = want; }
  }

  // ── remove duplicated labels (same text shown twice in a row) ─────
  const norm = (t) => t.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[()\s]+/g, " ").trim();
  function dedupe() {
    for (const h of document.querySelectorAll("[data-nj-dup]")) { h.style.display = ""; delete h.dataset.njDup; }
    const leaves = [...document.querySelectorAll("main *")].filter((e) => e.children.length === 0 && e.textContent.trim() && !e.closest("option,script,style,[data-nj-keep]"));
    for (const e of leaves) {
      const t = norm(e.textContent); if (t.length < 2) continue;
      let prev = e.previousElementSibling;
      if (!prev && e.parentElement) { const pp = e.parentElement.previousElementSibling; if (pp && pp.children.length <= 1) prev = pp; }
      if (prev && prev.offsetParent !== null && norm(prev.textContent) === t) { e.style.display = "none"; e.dataset.njDup = "1"; }
    }
  }

  // ── hide the "how the system works" section on the agents page ────
  function hideSections() {
    for (const e of document.querySelectorAll("main h2, main h3, main h4, main span, main div")) {
      if (e.children.length || !/^(آلية عمل المنظومة|System Workflow|How the System Works|Orchestration Workflow)$/i.test(e.textContent.trim())) continue;
      let box = e; while (box.parentElement && !box.parentElement.matches("main") && !/rounded-(xl|2xl)/.test(box.className)) box = box.parentElement;
      if (box && !box.matches("main")) box.style.display = "none";
    }
  }
  function placeholders() { if (lang() !== "ar") return; const dict = window.NJ_AR || {}; for (const i of document.querySelectorAll("input[placeholder],textarea[placeholder]")) { const p = i.getAttribute("placeholder"); if (dict[p] !== undefined && i.dataset.njPh !== p) { i.setAttribute("placeholder", dict[p]); i.dataset.njPh = dict[p]; } } }
  // React must hydrate the server HTML before the theme rewrites any text, otherwise React throws a
  // hydration mismatch (#418/#423/#425) and re-renders the whole page. LanguageProvider sets the flag.
  function apply() { if (!window.__NJ_HYDRATED) return; try { purify(); placeholders(); dedupe(); hideSections(); robots(); rafiq(); topTabs(); steps2(); titles(); } catch (e) { console.warn("nj theme", e); } }
  let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(apply, 120); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["lang"] });
  document.addEventListener("DOMContentLoaded", apply); setTimeout(apply, 700);
  window.addEventListener("nj-hydrated", apply);
})();

// ── map tiles: CARTO now requires an API key, swap tiles to OpenStreetMap ──
(function () {
  const RE = /basemaps\.cartocdn\.com\/[^/]+\/(\d+)\/(\d+)\/(\d+)(?:@2x)?\.png/;
  const fix = (img) => { const m = img.src && img.src.match(RE); if (m) img.src = `https://tile.openstreetmap.org/${m[1]}/${m[2]}/${m[3]}.png`; };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "attributes" && m.target.tagName === "IMG") fix(m.target);
      for (const n of m.addedNodes || []) { if (n.tagName === "IMG") fix(n); else if (n.querySelectorAll) n.querySelectorAll("img.leaflet-tile").forEach(fix); }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  document.querySelectorAll("img.leaflet-tile").forEach(fix);
})();

// ── clean damage-colour legend (one label per colour, two columns) ──
(function () {
  const ITEMS = [["#E03E3E", "تشققات", "Cracks"], ["#1E2A4A", "رطوبة ظاهرة", "Visible moisture"], ["#E0704A", "تآكل", "Erosion"],
    ["#C2410C", "فقدان مادة الطين", "Loss of earthen material"], ["#E3B341", "تدهور الطلاء واللياسة", "Coating deterioration"], ["#14967F", "تمت المعالجة", "Resolved"]];
  function legend() {
    const ar = document.documentElement.lang !== "en";
    const heads = [...document.querySelectorAll("main h2, main h3, main h4, main div, main span, main p")]
      .filter((e) => e.children.length === 0 && /^(دليل ألوان التلف|Standardized Heritage Damage Legend)$/i.test(e.textContent.trim()));
    for (const h of heads) {
      const card = h.closest("[class*='rounded']"); if (!card) continue;
      const key = ar ? "ar" : "en";
      if (card.dataset.njLegend === key) continue;
      card.dataset.njLegend = key;
      for (const ch of card.children) if (!ch.classList.contains("nj-legend")) ch.style.display = "none";
      let box = card.querySelector(":scope > .nj-legend");
      if (!box) { box = document.createElement("div"); box.className = "nj-legend"; card.appendChild(box); }
      box.dir = ar ? "rtl" : "ltr";
      box.innerHTML = `<h4>${ar ? "دليل ألوان التلف" : "Damage colour legend"}</h4><ul>` +
        ITEMS.map(([c, a, e]) => `<li><i style="background:${c}"></i>${ar ? a : e}</li>`).join("") + `</ul>`;
    }
  }
  let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(legend, 150); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["lang"] });
  setTimeout(legend, 900);
})();

// ── live-lab presets: use real Najdi mud-wall photos instead of unrelated stock photos ──
(function () {
  const MAP = { "photo-1590846406792-0adc7f938f1d": "sound", "photo-1518780664697-55e3ad937233": "major_crack", "photo-1579783900882-c0d3dad7b119": "minor_crack",
    "photo-1544620347-c4fd4a3d5957": "erosion", "photo-1600585154340-be6161a56a0c": "delamination", "photo-1513694203232-719a280e022f": "moisture", "photo-1584467735871-8e85353a8413": "multi_hazard" };
  const sub = (u) => { const m = typeof u === "string" && u.match(/images\.unsplash\.com\/(photo-[0-9a-f-]+)/); return m && MAP[m[1]] ? "/__theme/s_" + MAP[m[1]] + ".jpg" : null; };
  const of = window.fetch.bind(window);
  window.fetch = (input, init) => { const u = typeof input === "string" ? input : input && input.url; const r = sub(u); return of(r || input, init); };
  const fix = () => document.querySelectorAll("img").forEach((i) => { const r = sub(i.src); if (r) { i.src = r; i.removeAttribute("srcset"); } });
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  fix();
})();
