function hw2Detail(view) {
  const { title, summary, edition, scope, figures, zones, timeline, budget, team, records } = hw2;
  const money = value => `¥${new Intl.NumberFormat("en-US").format(value)}`;
  const remaining = budget.limit - budget.planned;
  const share = budget.planned / budget.limit * 100;
  const percent = value => `${value.toFixed(1)}%`;
  const definitionList = (rows, className) => `<dl class="${className}">${rows.map(([label, value]) =>
    `<div>${phrase(label, "dt")}${phrase(value, "dd")}</div>`).join("")}</dl>`;
  const metrics = [
    [["Planned spending", "计划总支出"], money(budget.planned)],
    [["Remaining budget", "剩余预算"], money(remaining)],
    [["Budget ceiling", "总预算上限"], money(budget.limit)],
    [["Budget usage", "预算使用率"], percent(share)]
  ];
  return `<article class="lab-case">
    ${heading(title, summary, projectReturn(hw2, { ...view, course: true }), {
      meta: ["HW2 · Four-person team · Concept proposal", "HW2 · 四人小组 · 概念规划"]
    })}
    <div class="case-hero illustrated">
      ${figure(figures[0], "lab-plate", "eager")}
      <section class="case-aim" aria-labelledby="lab-layout">
        <h2 id="lab-layout" ${localized(["A Lab for Making and Testing Games", "一间能开发也能测试游戏的教室"])}></h2>
        ${phrase(scope, "p")}
      </section>
    </div>

    <section class="case-section lab-budget" aria-labelledby="lab-budget">
      <div class="lab-section-lead">
        <h2 id="lab-budget" ${localized(["Excel Budget & Dashboard", "Excel 预算与看板"])}></h2>
        ${phrase(edition, "p")}
      </div>
      <div class="lab-dashboard">
        ${definitionList(metrics, "lab-metrics")}
        <div class="lab-cap">
          <meter min="0" max="${budget.limit}" value="${budget.planned}" ${localized(["Share of budget ceiling used", "占总预算上限的比例"], "-label")}>${percent(share)}</meter>
          <p>${phrase([
            `Renovation is planned at ${money(budget.renovation)}, exactly at its ceiling of ${money(budget.renovationLimit)}.`,
            `装修计划金额为 ${money(budget.renovation)}，正好达到 ${money(budget.renovationLimit)} 的上限。`
          ])}</p>
        </div>
        <h3>${phrase(["Planned cost by procurement category", "按采购类别查看计划金额"])}</h3>
        <ul class="lab-bars">${budget.categories.map(([label, value]) => `<li>
          ${phrase(label)} <span class="lab-amount">${money(value)} <small>${percent(value / budget.planned * 100)}</small></span>
          <span class="lab-bar" aria-hidden="true" style="--share:${value / budget.planned * 100}%"></span>
        </li>`).join("")}</ul>
        ${phrase([
          "Web rendering of the Dashboard and Category_Summary values. The breakdown reconciles to the 54 line items. The source Dashboard’s overall status depends on a circular formula in Category_Summary!B29.",
          "根据 Dashboard 与 Category_Summary 数值绘制。各类别合计与 54 行明细相符。原看板的总体状态引用了 Category_Summary!B29 中的循环公式。"
        ], "small")}
      </div>
    </section>

    <section class="case-section lab-workbook" aria-labelledby="lab-workbook">
      <h2 id="lab-workbook" ${localized(["From Assumptions to Line Items", "从工位假设到采购明细"])}></h2>
      ${phrase([
        "The workbook groups planned quantities and reference prices by procurement category and checks the overall and renovation budgets. It marks 8 entries as verified or free according to official sources, and 46 as reference entries.",
        "工作簿按采购类别汇总规划数量和参考单价，并检查总预算与装修预算。表中有 8 项已核价或有官方免费依据的条目，以及 46 项参考条目。"
      ], "p")}
      <dl class="lab-sheets">${budget.sheets.map(([sheet, description, cell, formula]) => `<div>
        <dt lang="en">${sheet}</dt><dd>${phrase(description)} <code>${cell} ${escapeHTML(formula)}</code></dd>
      </div>`).join("")}</dl>
      <table class="lab-table">
        <caption>${phrase(["Four entries from Budget_Detail · CNY", "Budget_Detail 四项明细摘录 · 人民币"])}</caption>
        <thead><tr>${[["Item", "项目"], ["Qty", "数量"], ["Unit price", "单价"], ["Subtotal", "小计"]].map(label => `<th scope="col">${phrase(label)}</th>`).join("")}</tr></thead>
        <tbody>${budget.examples.map(([item, model, quantity, price, subtotal]) =>
          `<tr><th scope="row">${phrase(item)} ${phrase(model, "small")}</th><td>${quantity}</td><td>${money(price)}</td><td>${money(subtotal)}</td></tr>`).join("")}</tbody>
      </table>
    </section>

    <section class="case-section" aria-labelledby="lab-zones">
      <h2 id="lab-zones" ${localized(["Lab Zones and Resources", "实验室分区与资源"])}></h2>
      ${definitionList(zones, "lab-zones")}
      <div class="case-gallery lab-gallery">${figures.slice(1).map(item => figure(item, "lab-plate")).join("")}</div>
      <div class="lab-timeline">
        ${phrase(["Proposed 12-week implementation", "拟定的 12 周实施计划"], "h3")}
        <ol>${timeline.map(step => `<li>${phrase(step)}</li>`).join("")}</ol>
      </div>
    </section>

    <section class="case-section lab-archive" aria-labelledby="lab-team">
      <div>
        <h2 id="lab-team" ${localized(["Project Team", "小组分工"])}></h2>
        ${definitionList(team, "lab-team")}
        <p><strong>WorkBuddy</strong> ${phrase([
          "was an AI tool I used for this assignment.",
          "是我做这项作业时用到的 AI 工具。"
        ])}</p>
      </div>
      <div>
        ${phrase(["Course Archive", "课程成果档案"], "h2")}
        <ul>${records.map(record => `<li>${phrase(record)}</li>`).join("")}</ul>
        ${phrase([
          "The course archive preserves the Chinese and English originals. This public edition shows my budget analysis and a newly drawn summary, while team renderings remain in the private archive.",
          "课程档案保留中英文原件。公开版展示本人预算分析与新绘摘要，团队效果图留在本地档案。"
        ], "p")}
      </div>
    </section>
  </article>`;
}
