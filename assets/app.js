/* 重力探勘計算題 — interactions */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const MINUS = "\u2212";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const fmt = (v, d = 1) => {
    const n = Math.abs(v).toFixed(d);
    return (v < 0 ? MINUS : "") + n;
  };
  const fmtSigned = (v, d = 1) => {
    if (Math.abs(v) < 0.05) return "0";
    return (v < 0 ? MINUS : "+") + Math.abs(v).toFixed(d);
  };
  const fmtGroup = (v, d = 1) =>
    v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------------- range fill ---------------- */
  function paintRange(input) {
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const val = parseFloat(input.value);
    const pct = ((val - min) / (max - min)) * 100;
    input.style.setProperty("--fill", pct + "%");
    input.setAttribute("aria-valuetext", input.value);
  }
  function bindRange(input, onInput) {
    if (!input) return;
    paintRange(input);
    input.addEventListener("input", () => {
      paintRange(input);
      if (onInput) onInput(parseFloat(input.value));
    });
  }

  /* ---------------- 01 free air ---------------- */
  const h1 = $("#h1");
  const h1Out = $("#h1Out");
  const fac1 = $("#fac1");
  const terrainPath = $("#terrainPath");
  const terrainTop = $("#terrainTop");
  const stationGroup = $("#stationGroup");
  const hGuide = $("#hGuide");
  const hArrow = $("#hArrow");
  const hLabel = $("#hLabel");

  const BASE_Y = 250;
  const PEAK_BASE = 222;
  const MAX_H = 3000;

  function drawTerrain(h) {
    const peakY = BASE_Y - 155 * Math.pow(clamp(h / MAX_H, 0, 1), 0.55);
    const cp = Math.min(BASE_Y, peakY + 36);
    const top = `M36 250 C 100 250, 150 ${cp}, 200 ${peakY} C 250 ${cp}, 300 250, 384 250`;
    terrainTop.setAttribute("d", top);
    terrainPath.setAttribute("d", top + " L384 250 L36 250 Z");

    const dy = peakY - PEAK_BASE;
    stationGroup.setAttribute("transform", `translate(0 ${dy})`);

    hGuide.setAttribute("y1", peakY);
    hGuide.setAttribute("y2", peakY);
    hArrow.setAttribute("y2", peakY);
    hLabel.setAttribute("y", (BASE_Y + peakY) / 2 + 5);

    const show = h > 2;
    hArrow.style.opacity = show ? "1" : "0";
    hLabel.style.opacity = show ? "1" : "0";
    hGuide.style.opacity = show ? "0.75" : "0";
  }

  function updateFreeAir(h) {
    h1Out.textContent = h.toFixed(1) + " m";
    const fac = 0.3086 * h;
    fac1.textContent = fmtSigned(fac);
    drawTerrain(h);
  }
  bindRange(h1, updateFreeAir);
  updateFreeAir(parseFloat(h1.value));

  /* ---------------- 03 bouguer plate ---------------- */
  const rhoPlate = $("#rhoPlate");
  const hPlate = $("#hPlate");
  const rhoPlateOut = $("#rhoPlateOut");
  const hPlateOut = $("#hPlateOut");
  const bcPlate = $("#bcPlate");
  const plateFigure = $("#plateFigure");
  const liftBtn = $("#liftPlate");
  const plateSlab = $("#plateSlab");
  const plateLabel = $("#plateLabel");

  function updatePlate() {
    const rho = parseFloat(rhoPlate.value);
    const h = parseFloat(hPlate.value);
    rhoPlateOut.textContent = rho.toFixed(2) + " g/cm³";
    hPlateOut.textContent = h.toFixed(1) + " m";
    bcPlate.textContent = MINUS + (0.04193 * rho * h).toFixed(1);
    paintRange(rhoPlate);
    paintRange(hPlate);

    const height = 18 + (h / 2000) * 92;
    const y = 236 - height;
    const rects = $$("rect", plateSlab);
    rects.forEach((r) => {
      r.setAttribute("y", y);
      r.setAttribute("height", height);
    });
    $("line", plateSlab).setAttribute("y1", y);
    $("line", plateSlab).setAttribute("y2", y);
    const pLabel = $("text", plateSlab);
    pLabel.setAttribute("y", y + height / 2 + 6);
    $("#plateDims line").setAttribute("y1", y);
    $("#plateDims text").setAttribute("y", y + height / 2 + 4);
    $("#plateGhost").setAttribute("y", y);
    $("#plateGhost").setAttribute("height", height);
    $("#plateP line").setAttribute("y2", y - 8);
    $("#plateGLabel").setAttribute("y", (112 + y - 8) / 2 + 5);
    plateLabel.textContent = `無限大平板：厚度 ${Math.round(h)} m、密度 ${rho.toFixed(2)} g/cm³`;
  }
  rhoPlate.addEventListener("input", updatePlate);
  hPlate.addEventListener("input", updatePlate);
  updatePlate();

  liftBtn.addEventListener("click", () => {
    const lifted = plateFigure.classList.toggle("is-lifted");
    liftBtn.setAttribute("aria-pressed", String(lifted));
    liftBtn.textContent = lifted ? "放回平板" : "搬走平板";
  });

  /* ---------------- 02 term chips ---------------- */
  const termText = {
    gm: "重力儀在測站讀到的值。它同時包含高度、地形、腳下岩板、潮汐，以及真正想找的地下密度差。",
    fa: "自由空間修正：把測站高度歸零，+0.3086h mGal。它只補高度，不動質量。",
    t: "地形修正：把周圍的山丘與谷地整平。山丘往上拉、谷地少了下拉，兩者都讓觀測值偏小，所以恆為正。",
    tide: "潮汐修正：日月引力讓重力隨時間小幅變化。通常以觀測或模型扣除，本題沒有給資料。",
    gn: "正常重力：同樣緯度、海平面、標準橢球（GRS80）上應該有的重力值。它是比較的基準。",
  };
  const termNote = $("#termNote");
  const termBtns = $$(".term");
  termBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key;
      const wasOn = btn.getAttribute("aria-pressed") === "true";
      termBtns.forEach((b) => b.setAttribute("aria-pressed", "false"));
      if (wasOn) {
        termNote.textContent = "點一個名詞，看看它在這一串裡面做什麼。";
        return;
      }
      btn.setAttribute("aria-pressed", "true");
      termNote.textContent = termText[key] || "";
    });
  });

  /* ---------------- 05 stepper ---------------- */
  const steps = $$("#steps .step");
  const stepDots = $("#stepDots");
  const stepNow = $("#stepNow");
  const stepTotal = $("#stepTotal");
  const prevBtn = $("#prevStep");
  const nextBtn = $("#nextStep");
  const allBtn = $("#allSteps");
  const deriveFigure = $("#deriveFigure");
  const deriveCaption = $("#deriveCaption");
  const captions = [
    "先切成小方塊，再換成圓柱座標。",
    "薄薄的扇形柱體：dV = r dr dφ dz。",
    "P 到微元的距離 s，垂直投影是 z。",
    "只留垂直分量，水平分量互相抵消。",
    "轉一圈，方位角貢獻 2π。",
    "半徑從 0 積到盤緣 R。",
    "薄圓盤的貢獻只剩厚度 dz。",
    "R 趨近無限大，深度 z 的影響消失。",
    "全部薄片疊起來，就是 2πGρh。",
  ];
  let current = 0;
  let beforeAll = 0;
  let allOpen = false;
  const total = steps.length;
  stepTotal.textContent = String(total);

  steps.forEach((_, i) => {
    const dot = document.createElement("i");
    if (i === 0) dot.className = "on";
    stepDots.appendChild(dot);
  });
  const dots = $$("#stepDots i");

  function setStage(stage) {
    deriveFigure.dataset.stage = stage;
  }

  function renderStepper(scroll) {
    steps.forEach((step, i) => {
      step.classList.toggle("is-on", allOpen || i <= current);
    });
    stepNow.textContent = String(current + 1);
    dots.forEach((d, i) => d.classList.toggle("on", i <= current));
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current >= total - 1;
    nextBtn.textContent = current >= total - 1 ? "完成 ✓" : "下一步 →";
    setStage(steps[current].dataset.stage);
    deriveCaption.textContent = captions[current] || "";

    if (scroll && !allOpen) {
      const step = steps[current];
      const rect = step.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 24 || rect.top < 90) {
        step.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function closeAll(restore) {
    if (!allOpen) return;
    allOpen = false;
    $("#steps").classList.remove("show-all");
    allBtn.setAttribute("aria-pressed", "false");
    allBtn.textContent = "全部展開";
    if (restore !== false) current = beforeAll;
  }

  function go(delta) {
    closeAll(false);
    if (delta > 0 && current < total - 1) {
      current = Math.min(current + delta, total - 1);
      renderStepper(true);
    } else if (delta < 0 && current > 0) {
      current = Math.max(current + delta, 0);
      renderStepper(true);
    }
  }

  prevBtn.addEventListener("click", () => go(-1));
  nextBtn.addEventListener("click", () => go(1));

  function toggleAll() {
    if (allOpen) {
      closeAll(true);
      renderStepper(false);
      return;
    }
    beforeAll = current;
    allOpen = true;
    current = total - 1;
    steps.forEach((s) => s.classList.add("is-on"));
    setStage(steps[current].dataset.stage);
    deriveCaption.textContent = captions[current];
    dots.forEach((d) => d.classList.add("on"));
    stepNow.textContent = String(total);
    $("#steps").classList.add("show-all");
    allBtn.setAttribute("aria-pressed", "true");
    allBtn.textContent = "收合步驟";
    renderStepper(false);
  }

  allBtn.addEventListener("click", toggleAll);

  renderStepper(false);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const target = e.target;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
    if (target && target.isContentEditable) return;
    const section = $("#derive");
    const r = section.getBoundingClientRect();
    if (!(r.top < window.innerHeight * 0.8 && r.bottom > window.innerHeight * 0.2)) return;
    e.preventDefault();
    go(e.key === "ArrowRight" ? 1 : -1);
  });

  /* ---------------- 06 example calculator ---------------- */
  const GE = 978032.67715;
  const K = 0.001931851353;
  const E2 = 0.0066943800229;
  const TWO_PI_G = 0.04193;

  const els = {
    lat: $("#lat"),
    latOut: $("#latOut"),
    elev: $("#elev"),
    elevOut: $("#elevOut"),
    depth: $("#depth"),
    depthOut: $("#depthOut"),
    gobs: $("#gobs"),
    gobsOut: $("#gobsOut"),
    rho: $("#rho"),
    rhoOut: $("#rhoOut"),
    rhow: $("#rhow"),
    rhowOut: $("#rhowOut"),
    outGn: $("#outGn"),
    outFac: $("#outFac"),
    outBc: $("#outBc"),
    outDfa: $("#outDfa"),
    outDb: $("#outDb"),
    bcName: $("#bcName"),
    bcFormula: $("#bcFormula"),
    paperSin: $("#paperSin"),
    paperNum: $("#paperNum"),
    paperDen: $("#paperDen"),
    paperGn: $("#paperGn"),
    paperFac: $("#paperFac"),
    paperBc: $("#paperBc"),
    barFa: $("#barFa"),
    barB: $("#barB"),
    panel: $("#calcPanel"),
  };

  let mode = "land";

  function theoretical(latDeg) {
    const s2 = Math.sin((latDeg * Math.PI) / 180) ** 2;
    const num = 1 + K * s2;
    const den = Math.sqrt(1 - E2 * s2);
    return { s2, num, den, gn: (GE * num) / den };
  }

  function gaugeBar(el, value) {
    const ratio = clamp(Math.abs(value) / 250, 0, 1);
    const width = ratio * 48;
    el.style.width = width + "%";
    el.style.left = (value < 0 ? 50 - width : 50) + "%";
  }

  function updateCalc() {
    const lat = parseFloat(els.lat.value);
    const gobs = parseFloat(els.gobs.value);
    const rho = parseFloat(els.rho.value);
    const elev = parseFloat(els.elev.value);
    const depth = parseFloat(els.depth.value);
    const rhow = parseFloat(els.rhow.value);

    const th = theoretical(lat);
    const fac = mode === "land" ? 0.3086 * elev : 0;
    const bc = mode === "land" ? TWO_PI_G * rho * elev : TWO_PI_G * rhow * depth;
    const dfa = gobs + fac - th.gn;
    const db = dfa - bc;

    els.latOut.textContent = lat.toFixed(4) + "° N";
    els.elevOut.textContent = elev.toFixed(1) + " m";
    els.depthOut.textContent = depth.toFixed(1) + " m";
    els.gobsOut.textContent = fmtGroup(gobs, 2);
    els.rhoOut.textContent = rho.toFixed(2) + " g/cm³";
    els.rhowOut.textContent = rhow.toFixed(2) + " g/cm³";

    els.outGn.textContent = fmtGroup(th.gn, 1);
    els.outFac.textContent = mode === "land" ? fmtSigned(fac) : "0";
    els.outFac.classList.toggle("plus", fac > 0);
    els.outBc.textContent = bc.toFixed(1);
    els.outDfa.textContent = fmt(dfa, 1);
    els.outDb.textContent = fmt(db, 1);

    if (mode === "land") {
      els.bcName.textContent = "布蓋修正";
      els.bcFormula.textContent = "0.04193 ρh";
      els.paperFac.textContent = fac.toFixed(1) + " mGal";
    } else {
      els.bcName.textContent = "水層布蓋修正";
      els.bcFormula.textContent = "0.04193 ρw d";
      els.paperFac.textContent = "0（h = 0）";
    }
    els.paperBc.textContent = bc.toFixed(1) + " mGal";

    els.paperSin.textContent = th.s2.toFixed(6);
    els.paperNum.textContent = th.num.toFixed(8);
    els.paperDen.textContent = th.den.toFixed(8);
    els.paperGn.textContent = fmtGroup(th.gn, 1) + " mGal";

    gaugeBar(els.barFa, dfa);
    gaugeBar(els.barB, db);
  }

  [
    els.lat,
    els.elev,
    els.depth,
    els.gobs,
    els.rho,
    els.rhow,
  ].forEach((input) => {
    input.addEventListener("input", () => {
      paintRange(input);
      updateCalc();
    });
  });

  function setMode(next) {
    mode = next;
    $$(".tab").forEach((tab) => {
      const on = tab.dataset.mode === mode;
      tab.setAttribute("aria-selected", String(on));
    });
    $$(".land-only").forEach((el) => { el.hidden = mode !== "land"; });
    $$(".sea-only").forEach((el) => { el.hidden = mode !== "sea"; });
    els.panel.setAttribute("aria-labelledby", mode === "land" ? "tabLand" : "tabSea");
    updateCalc();
  }
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => setMode(tab.dataset.mode));
  });

  // initial paint for all ranges
  [els.lat, els.elev, els.depth, els.gobs, els.rho, els.rhow].forEach(paintRange);
  updateCalc();

  /* ---------------- compare table ---------------- */
  $$(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.table;
      $$(".seg-btn").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", String(on));
      });
      $$(".ledger td[data-exact]").forEach((td) => {
        td.textContent = td.dataset[key];
      });
    });
  });

  /* ---------------- 07 gallery / lightbox ---------------- */
  const pages = [
    { src: "assets/notes/page1.webp", cap: "p.1 — 自由空間修正與自由空間重力異常" },
    { src: "assets/notes/page2.webp", cap: "p.2 — 地形修正、布蓋平板修正與布蓋重力異常" },
    { src: "assets/notes/page3.webp", cap: "p.3 — 2πGρh 的圓柱座標推導" },
    { src: "assets/notes/page4.webp", cap: "p.4 — 例題 8-2（a）陸地測站" },
    { src: "assets/notes/page5.webp", cap: "p.5 — 例題 8-2（b）海面測站與比較表" },
  ];
  const dialog = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCap = $("#lbCap");
  let pageIndex = 0;

  function openPage(i) {
    pageIndex = (i + pages.length) % pages.length;
    const page = pages[pageIndex];
    lbImg.src = page.src;
    lbImg.alt = "手寫筆記放大圖：" + page.cap;
    lbCap.textContent = page.cap;
    if (!dialog.open) {
      dialog.showModal();
      document.body.classList.add("lb-open");
    }
  }
  $$(".note-card").forEach((card) => {
    card.addEventListener("click", () => openPage(parseInt(card.dataset.page, 10) - 1));
  });
  $(".lb-close").addEventListener("click", () => dialog.close());
  $(".lb-prev").addEventListener("click", () => openPage(pageIndex - 1));
  $(".lb-next").addEventListener("click", () => openPage(pageIndex + 1));
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => document.body.classList.remove("lb-open"));
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") openPage(pageIndex - 1);
    if (e.key === "ArrowRight") openPage(pageIndex + 1);
  });

  /* ---------------- nav active / progress / top ---------------- */
  const sections = $$("main .chapter");
  const navLinks = $$(".toc a");
  const linkById = {};
  navLinks.forEach((a) => { linkById[a.getAttribute("href").slice(1)] = a; });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navLinks.forEach((a) => a.classList.remove("is-active"));
            const link = linkById[entry.target.id];
            if (link) link.classList.add("is-active");
          }
        });
      },
      { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
    );
    sections.forEach((s) => io.observe(s));
  }

  const bar = $("#scrollBar");
  const toTop = $("#toTop");
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      bar.style.width = pct + "%";
      toTop.classList.toggle("is-visible", window.scrollY > 700);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  toTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* ---------------- KaTeX ---------------- */
  function renderMath() {
    if (typeof renderMathInElement !== "function") return;
    renderMathInElement(document.body, {
      delimiters: [
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
      ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option"],
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderMath);
  } else {
    renderMath();
  }
})();
