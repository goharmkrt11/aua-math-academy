// v2 backups acquire only an optional, isolated Functions namespace.
function progress() {
  return (s.functionsV3 ??= { practice: {}, tests: [] });
}
const levels = {
  E: "Easy",
  M: "Medium",
  H: "Hard",
  V: "Very hard",
  X: "Mixed",
  T: "AUA-style",
};
let current = 0,
  filter = "all",
  review = -1;
const get = (id) => document.getElementById(id);
const timed = questions.filter((q) => q.level === "T");

// Parse expressions as [slope, intercept]. No code execution or sampling.
function affine(raw) {
  const source = raw.trim().replaceAll("−", "-");
  if (!source || source.length > 100 || /[\d.]\s+[\d.]/.test(source))
    return null;
  const tokens = source.replace(/\s/g, "").match(/\d+(?:\.\d*)?|\.\d+|./g);
  let i = 0;
  function atom() {
    const t = tokens[i++];
    if (t === "x") return [1, 0];
    if (t === "(") {
      const pair = sum();
      if (tokens[i++] !== ")") throw Error();
      return pair;
    }
    if (t === "-" || t === "+") return atom().map((v) => (t === "-" ? -v : v));
    if (!Number.isFinite(Number(t))) throw Error();
    return [0, Number(t)];
  }
  function product() {
    let [a, b] = atom();
    while (["*", "/", "x", "("].includes(tokens[i])) {
      const op = tokens[i];
      if (op === "*" || op === "/") i++;
      const [c, d] = atom();
      if (op === "/") {
        if (c || !d) throw Error();
        a /= d;
        b /= d;
      } else {
        if (a && c) throw Error();
        a = a * d + b * c;
        b *= d;
      }
    }
    return [a, b];
  }
  function sum() {
    let [a, b] = product();
    while (["+", "-"].includes(tokens[i])) {
      const sign = tokens[i++] === "+" ? 1 : -1;
      const [c, d] = product();
      a += sign * c;
      b += sign * d;
    }
    return [a, b];
  }
  try {
    const result = sum();
    return i === tokens.length && result.every(Number.isFinite) ? result : null;
  } catch {
    return null;
  }
}
function matches(q, v) {
  if (q.options) return v === q.key;
  if (!q.key.includes("x") && v.includes("x")) return false;
  const expected = affine(q.key);
  return !!affine(v)?.every((n, i) => Math.abs(n - expected[i]) < 1e-9);
}
function record(q, value, ok) {
  const p = progress().practice,
    old = p[q.id];
  p[q.id] = {
    value,
    ok,
    first: old?.first ?? ok,
    tries: (old?.tries || 0) + 1,
    due: ok ? null : Date.now() + 86400000,
  };
}
function feedback(q, value) {
  return matches(q, value)
    ? "✓ Ճիշտ է"
    : "✗ " + (value ? "Սխալ է" : "Պատասխան չկա") + " · " + esc(q.key);
}
function card(q, mode, index) {
  const run = progress().active,
    test = mode === "test",
    done = mode === "review";
  const saved = progress().practice[q.id];
  const v =
    (done
      ? progress().tests[review].answers[q.id]
      : test
        ? run.answers[q.id]
        : saved?.value) ?? "";
  const multi = q.options && q.key.length > 1;
  const field = q.options
    ? q.options
        .map((option, i) => {
          const letter = "ABCDE"[i];
          return `<label><input type="${multi ? "checkbox" : "radio"}" name="q${q.id}" value="${letter}" ${v.includes(letter) ? "checked" : ""} ${done ? "disabled" : ""}> ${letter}. ${esc(option)}</label>`;
        })
        .join("")
    : `<input aria-label="Answer ${index + 1}" maxlength="100" value="${esc(v)}" placeholder="${q.key.includes("x") ? "e.g. (x+1)/2" : "e.g. −2 or 1/3"}" ${done ? "readonly" : ""}>`;
  return `<section id="item${q.id}" ${test ? 'oninput="draft(' + q.id + ')"' : ""}>
 <small>${index + 1} · ${levels[q.level]} · ${q.options ? (multi ? "Select all that apply" : "Select one") : q.key.includes("x") ? "Linear expression in x" : "Number or fraction"}</small>
 <p lang="en">${esc(q.prompt)}</p>${field}
 ${
   test
     ? ""
     : `${done ? "" : '<button class="primary" onclick="grade(' + q.id + ')">Ստուգել</button>'}
 <output id="result${q.id}">${done ? feedback(q, v) : saved ? (saved.ok ? "✓ Ճիշտ է" : "✗ Փորձիր կրկին") : ""}</output>
 <details><summary>Հուշում</summary>${q.hint}</details>
 <details><summary>Լուծում</summary><p>${q.solution}</p><b>${q.key}</b></details>`
 }</section>`;
}
function readValue(id) {
  const box = get("item" + id);
  return questions[id].options
    ? Array.from(box.querySelectorAll(":checked"), (x) => x.value).join("")
    : box.querySelector("input").value.trim();
}
function grade(id) {
  const q = questions[id],
    v = readValue(id),
    output = get("result" + id);
  if (!v) {
    output.textContent = "Մուտքագրիր պատասխան";
    return;
  }
  const ok = matches(q, v);
  record(q, v, ok);
  save();
  output.textContent = ok ? "✓ Ճիշտ է" : "✗ Փորձիր կրկին կամ բացիր հուշումը։";
  get("summary").innerHTML = summary();
}
function summary() {
  const p = progress().practice,
    all = Object.values(p);
  const local = questions.filter(
    (q) => q.topic === current && p[q.id]?.ok,
  ).length;
  const correct = all.filter((r) => r.ok).length;
  return `<progress value="${correct}" max="60"></progress>Ճիշտ՝ ${correct}/60 · Առաջին փորձ՝ ${all.filter((r) => r.first).length}/60 · Այս դասում՝ ${local}/6 · Կրկնել այսօր՝ ${all.filter((r) => r.due && r.due <= Date.now()).length}`;
}
function startTest() {
  progress().active = { end: Date.now() + 1200000, answers: {} };
  save();
  showLesson();
}
function draft(id) {
  const run = progress().active;
  if (Date.now() >= run.end) return finish();
  run.answers[id] = readValue(id);
  save();
}
function finish() {
  const p = progress(),
    run = p.active;
  if (!run) return;
  const score = timed.filter((q) => matches(q, run.answers[q.id] ?? "")).length;
  review =
    p.tests.push({ ...run, score, finished: Math.min(run.end, Date.now()) }) -
    1;
  delete p.active;
  save();
  if (tab === 6) showLesson();
}
function countdown() {
  return Math.max(0, Math.ceil((progress().active.end - Date.now()) / 1000));
}
setInterval(() => {
  if (!s.functionsV3?.active) return;
  if (!countdown()) return finish();
  if (get("clock")) get("clock").textContent = timeLabel();
}, 250);
function timeLabel() {
  const t = countdown();
  return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
}
function showLesson() {
  render();
  get("view").scrollIntoView();
}
function graph() {
  const kind = Number(get("family").value),
    h = Number(get("shift").value),
    a = Number(get("scale").value);
  const f = [(x) => x * x, Math.abs, Math.sin, (x) => x][kind];
  const pts = Array.from({ length: 321 }, (_, i) => {
    const x = i / 20 - 8;
    return i + "," + (160 - 20 * a * f(x - h));
  });
  get("plot").setAttribute("points", pts.join(" "));
  get("formula").textContent =
    "y = " + a + " · f(x − (" + h + "))   ·   f(0) = 0   ·   (" + h + ", 0)";
  get("dot").setAttribute("cx", 160 + 20 * h);
}
function lab() {
  return `<details ontoggle="if(this.open)graph()"><summary>Գրաֆիկի լաբորատորիա</summary>
 <div oninput="graph()"><label>f(x) <select id="family"><option value="0">x²</option><option value="1">|x|</option><option value="2">sin x</option><option value="3">x</option></select></label>
 <label>Տեղաշարժ h <input id="shift" type="range" min="-5" max="5" value="0"></label>
 <label>Գործակից a <input id="scale" type="range" min="-3" max="3" value="1"></label></div>
 <output id="formula"></output>
 <svg viewBox="0 0 320 320" role="img" aria-label="y=a f(x−h)">
 <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" fill="none" stroke="#cbd5e1"/></pattern></defs>
 <rect width="320" height="320" fill="url(#grid)"/><path d="M160 0V320M0 160H320" stroke="#182941"/>
 <text x="305" y="150">x</text><text x="170" y="15">y</text>
 <polyline id="plot" fill="none" stroke="#245b99" stroke-width="3"/><circle id="dot" cy="160" r="5" fill="#be4516"/></svg>
 Մեկ վանդակ՝ 1 միավոր։ Կարմիր կետը սկզբնակետի նոր դիրքն է։ Փոխիր a-ի նշանը և հետևիր արտացոլմանը։</details>`;
}
function functionsPage() {
  const p = progress();
  if (p.active)
    return `<div class="fx"><div class="timer line"><b id="clock">${timeLabel()}</b> · 10 խնդիր <button onclick="if(confirm('Ավարտե՞լ թեստը։'))finish()">Ավարտել</button></div>${timed.map((q, i) => card(q, "test", i)).join("")}</div>`;
  const past = p.tests[review];
  if (past)
    return `<div class="fx"><section><h2>Արդյունք՝ ${past.score}/10</h2><button onclick="review=-1;showLesson()">Վերադառնալ դասերին</button></section>${timed.map((q, i) => card(q, "review", i)).join("")}</div>`;
  const [title, body, tip] = lessons[current];
  const list = questions.filter(
    (q) =>
      q.level !== "T" &&
      (filter === "errors"
        ? p.practice[q.id]?.ok === false
        : q.topic === current && (filter === "all" || filter === q.level)),
  );
  return `<div class="fx"><section><small>01 · FUNCTIONS / V3</small><h2>Ֆունկցիաներ</h2>
 <div id="summary">${summary()}</div>
 <p>Սխալները կրկնիր հաջորդ օրը։ Թեստը առանձին է՝ 10 հեղինակային խնդիր, 20 րոպե։ Ժամանակը շարունակվում է նաև էջը փակելուց հետո։ Կրկնելիս հարցերը նույնն են։</p>
 <button class="primary" onclick="startTest()">Սկսել թեստը</button>
 ${p.tests.map((r, i) => `<button onclick="review=${i};showLesson()">#${i + 1} · ${Number(r.score)}/10</button>`).join(" ")}
 </section><section>
 <select aria-label="Դաս" onchange="current=+this.value; filter='all';render()">${lessons.map(([t], i) => `<option value="${i}" ${i === current ? "selected" : ""}>${i + 1}. ${t}</option>`).join("")}</select>
 <h2>${current + 1}. ${title}</h2><p>${body}</p><h3>Կարճ ճանապարհ</h3><p>${tip}</p>
 <h3>Լուծված օրինակ</h3><p>${examples[current]}</p>
 ${current === 7 ? '<a href="https://admissions.aua.am/wp-content/uploads/2026/10/AUA-Internal-Math-Assessment-Sample-2-April-2026.pdf">AUA Sample 2 · Q8</a>' : '<a href="https://tutorial.math.lamar.edu/Classes/Alg/FunctionDefn.aspx">Paul’s Notes · Functions</a>'}
 ${lab()}
 <select aria-label="Մակարդակ" onchange="filter=this.value;render()">${Object.entries(
   { all: "Բոլոր մակարդակները", ...levels, errors: "Բոլոր դասերի սխալները" },
 )
   .filter(([k]) => k !== "T")
   .map(
     ([k, t]) =>
       `<option value="${k}" ${filter === k ? "selected" : ""}>${t}</option>`,
   )
   .join("")}</select>
 </section>${list.map((q, i) => card(q, "practice", i)).join("") || "<section>Այս ընտրությամբ խնդիր չկա։</section>"}
 <button onclick="current=(current+1)%10;filter='all';showLesson()">Հաջորդ դասը →</button>
 <details><summary>V2 · Նախկին 60 խնդիրները</summary>${lesson()}</details></div>`;
}
render();
