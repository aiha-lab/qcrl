(() => {
  "use strict";

  // Tables A10 (the first three views) and II. Each row is [FP, PTQ, QAT].
  const models = ["π₀", "π₀.₅", "π₀-FAST", "SmolVLA", "GR00T N1.5"];
  const study = {
    visual: {
      metric: "Task score",
      measure: "Mean across 11 task–condition pairs. Sweeping counts full success. Pick-and-place and stacking count progress through the steps.",
      finding: "All five models fall below FP under visual shifts. The widest gap is on π₀.₅, where the score drops from 76.4% to 57.3%.",
      rows: [[58.6, 45, 51.4], [76.4, 44.1, 57.3], [27.3, 16.4, 20.9], [40.5, 25.5, 32.3], [43.6, 32.3, 34.1]]
    },
    short: {
      metric: "Full success",
      measure: "Mean success rate for sweeping, pick-and-place and cup stacking in familiar settings. Each task has 30 trials per model and method.",
      finding: "On familiar short tasks, QAT matches FP on π₀.₅ and exceeds it on π₀. The other three models still fall short.",
      rows: [[81.1, 71.1, 83.3], [86.7, 70, 86.7], [50, 38.9, 47.8], [48.9, 30, 40], [56.7, 44.4, 50]]
    },
    long: {
      metric: "Task progress",
      measure: "Mean fraction of milestones reached in cloth folding and desk cleaning. Each fold or correctly sorted item earns partial credit.",
      finding: "All five models make less progress on long tasks with QAT. For π₀.₅, mean progress falls from 65.0% to 46.3%, a gap of 18.7 percentage points.",
      rows: [[73.8, 31.3, 71.3], [65, 27.5, 46.3], [13.8, 1.3, 5], [7.5, 0, 0], [40, 26.3, 30]]
    },
    appearance: {
      metric: "Task score",
      measure: "Mean of sweeping success with a new cloth color and progress on pick-and-place and stacking with a new background.",
      finding: "With a new cloth color or background, QAT trails FP by 1.6 to 6.7 percentage points across the five models.",
      rows: [[85, 68.3, 78.3], [86.7, 73.3, 83.3], [40, 26.7, 33.3], [38.3, 30, 36.7], [51.7, 41.7, 50]]
    },
    light: {
      metric: "Task score",
      measure: "Mean of sweeping success and progress on pick-and-place and stacking with reduced image brightness and contrast.",
      finding: "Under dimmer lighting, π₀.₅ scores 20 percentage points below full precision after QAT.",
      rows: [[71.7, 63.3, 65], [73.3, 46.7, 53.3], [33.3, 23.3, 28.3], [66.7, 46.7, 56.7], [63.3, 55, 55]]
    },
    blur: {
      metric: "Task score",
      measure: "Mean of sweeping success and progress on pick-and-place and stacking with blurred camera images.",
      finding: "Blurred images leave a double-digit gap on every model. On π₀.₅, the score drops from 70.0% to 41.7%.",
      rows: [[55, 33.3, 41.7], [70, 13.3, 41.7], [26.7, 10, 15], [43.3, 16.7, 25], [45, 21.7, 20]]
    },
    distract: {
      metric: "Task progress",
      measure: "Mean progress on pick-and-place and stacking with extra objects in view. Sweeping was excluded.",
      finding: "With distractors, π₀.₅ loses 27.5 percentage points. Three models show no gap because they make no progress even at full precision.",
      rows: [[5, 0, 5], [75, 42.5, 47.5], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
    },
    unseen: {
      metric: "Action progress",
      measure: "Mean completion of the pick and place stages when a carrot replaces the corn or a pot replaces the plate.",
      finding: "Replacing the object or container leaves a gap on every model. On π₀.₅, progress falls from 87.5% to 67.5%.",
      rows: [[72.5, 55, 67.5], [87.5, 45, 67.5], [7.5, 2.5, 5], [40, 10, 25], [52.5, 42.5, 45]]
    },
    role: {
      metric: "Action progress",
      measure: "The instruction swaps the cups’ roles. Scores count reaching, picking and placing, even if the robot moves the wrong cup.",
      finding: "When the cups switch roles, the largest gap appears on SmolVLA. It completes 43.3% of the action stages at full precision and 20.0% with QAT.",
      rows: [[20, 30, 26.7], [43.3, 43.3, 40], [10, 6.7, 6.7], [43.3, 6.7, 20], [33.3, 33.3, 30]]
    },
    added: {
      metric: "Action progress",
      measure: "Mean progress on the main manipulation when a prompt adds a preliminary action or directs attention to the cups. Extra instructions are not scored separately.",
      finding: "With extra context in the instructions, four models fall below FP. The largest drop is 17.5 percentage points on π₀.₅.",
      rows: [[45, 40, 37.5], [70, 37.5, 52.5], [5, 0, 5], [30, 15, 25], [42.5, 37.5, 37.5]]
    }
  };

  // Table VI, full success only. Each row is [FP, PTQ, QAT, QCRL].
  const tasks = ["Sweeping", "Pick-and-place", "Cup stacking", "Cloth folding", "Clean desk"];
  const success = {
    pi: [[100, 100, 100, 100], [76.7, 63.3, 76.7, 80], [83.3, 46.7, 83.3, 83.3], [40, 0, 0, 30], [50, 20, 30, 50]],
    groot: [[100, 93.3, 96.7, 100], [50, 30, 40, 40], [20, 10, 13.3, 23.3], [40, 30, 30, 40], [0, 0, 0, 0]]
  };

  const byId = id => document.getElementById(id);

  function renderRows(body, labels, data, renderScores) {
    body.replaceChildren(...data.map((scores, index) => {
      const row = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = labels[index];
      row.append(heading);
      renderScores(row, scores);
      return row;
    }));
  }

  function renderStudyScores(row, scores) {
    for (const value of scores) row.insertCell().textContent = value.toFixed(1) + "%";
    const [fp, , qat] = scores;
    const gap = Math.round(qat * 10) - Math.round(fp * 10);
    const cell = row.insertCell();
    const magnitude = (Math.abs(gap) / 10).toFixed(1);
    cell.textContent = (gap < 0 ? "−" : gap > 0 ? "+" : "") + magnitude;
    cell.classList.toggle("shortfall", gap < 0);
    cell.setAttribute("aria-label", gap === 0 ? "QAT matches FP" :
      "QAT is " + magnitude + " percentage points " + (gap < 0 ? "below" : "above") + " FP");
  }

  function renderSuccessScores(row, scores) {
    const quantized = scores.slice(1);
    const best = Math.max(...quantized);
    const tied = quantized.filter(x => x === best).length > 1;
    for (const [column, value] of scores.entries()) {
      const cell = row.insertCell();
      cell.style.setProperty("--size", value + "%");
      const text = value.toFixed(1) + "%";
      if (column > 0 && best > 0 && value === best) {
        const strong = document.createElement("strong");
        strong.textContent = text;
        cell.append(strong);
        cell.classList.add("best");
        cell.setAttribute("aria-label", text + ", best among 4-bit methods" + (tied ? " (tie)" : ""));
      } else cell.textContent = text;
    }
  }

  function init() {
    const figure = byId("taskFigure");
    function enlargeFigure() {
      figure.showModal();
      figure.querySelector(".panFigure").scrollLeft = 0;
    }
    byId("zoomTasks").onclick = byId("zoomLabel").onclick = enlargeFigure;
    byId("closeTasks").onclick = () => figure.close();
    figure.addEventListener("click", event => {
      const r = figure.getBoundingClientRect();
      if (event.target === figure && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) figure.close();
    });
    const choice = byId("studyChoice");
    function updateStudy() {
      const view = study[choice.value];
      renderRows(byId("profileRows"), models, view.rows, renderStudyScores);
      byId("metric").textContent = view.metric;
      byId("measure").textContent = view.measure;
      byId("studyFinding").textContent = view.finding;
    }
    choice.addEventListener("change", updateStudy);
    updateStudy();

    const buttons = [...document.querySelectorAll("button[data-model]")];
    function showModel(selected) {
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button === selected)));
      renderRows(byId("taskRows"), tasks, success[selected.dataset.model], renderSuccessScores);
    }
    buttons.forEach(button => button.addEventListener("click", () => showModel(button)));
    showModel(buttons.find(button => button.getAttribute("aria-pressed") === "true") || buttons[0]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
