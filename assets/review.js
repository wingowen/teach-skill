/* review.js — 课程反馈与复习记录（Supabase 写入层）
   依赖：assets/config.js 里的 window.TEACH_SB，以及 scripts/supabase-schema.sql 建好的表。
   页面里需要：
     <section class="review" data-lesson="<subject>/lessons/xxx.html" data-subject="雅思百句" data-title="…">
     <section data-due data-subject="ielts-100-sentences">（学科首页）
   没有配置或没有学习码时，一律降级为只读提示，不报错。 */

(() => {
  const CFG = window.TEACH_SB || {};
  const LADDER = [1, 3, 7, 15, 30];
  const PROFILE_KEY = "teach.profile";
  const LABEL = { good: "会了", fuzzy: "有点糊", forgot: "忘了" };
  // 该 Supabase 项目放了多个站点，表名带本项目前缀
  const TABLE = "teach_skill_review_logs";

  const sbReady = () => Boolean(CFG.url && CFG.anonKey);
  const api = (path) => `${CFG.url.replace(/\/$/, "")}/rest/v1/${path}`;
  const headers = (extra = {}) => ({
    apikey: CFG.anonKey,
    Authorization: `Bearer ${CFG.anonKey}`,
    "Content-Type": "application/json",
    ...extra,
  });

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const addDays = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const md = (iso) => (iso || "").slice(5).replace("-", "/");

  const getProfile = () => localStorage.getItem(PROFILE_KEY) || "";

  function quizScore() {
    const quizzes = [...document.querySelectorAll(".quiz")];
    let total = 0;
    let correct = 0;
    quizzes.forEach((q) => {
      const chosen = q.querySelector("input[type=radio]:checked");
      if (!chosen) return;
      total += 1;
      if (chosen.dataset.correct === "1") correct += 1;
    });
    return { correct, total };
  }

  async function fetchRow(profile, lessonId) {
    const q = `${TABLE}?select=*&profile=eq.${encodeURIComponent(profile)}&lesson_id=eq.${encodeURIComponent(lessonId)}`;
    const res = await fetch(api(q), { headers: headers() });
    if (!res.ok) throw new Error(`读取失败 ${res.status}`);
    const rows = await res.json();
    return rows[0] || null;
  }

  async function saveRow(row) {
    const res = await fetch(api(`${TABLE}?on_conflict=profile,lesson_id`), {
      method: "POST",
      headers: headers({ Prefer: "resolution=merge-duplicates,return=representation" }),
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error(`写入失败 ${res.status}：${await res.text()}`);
    return (await res.json())[0];
  }

  function profilePrompt(host, onDone) {
    host.innerHTML = "";
    const p = document.createElement("p");
    p.className = "ipa";
    p.textContent = "先定一个学习码（自定义，多端输入同一个就能同步）：";
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "例如 wingo";
    input.className = "profile-input";
    const btn = document.createElement("button");
    btn.textContent = "开始记录";
    btn.className = "review-btn";
    btn.addEventListener("click", () => {
      const v = input.value.trim();
      if (!v) return;
      localStorage.setItem(PROFILE_KEY, v);
      onDone(v);
    });
    const wrap = document.createElement("div");
    wrap.className = "profile-row";
    wrap.append(input, btn);
    host.append(p, wrap);
  }

  function renderStatus(host, profile, row) {
    const line = document.createElement("p");
    line.className = "review-status";
    if (row && row.next_review) {
      line.textContent = `学习码 ${profile} · 上次「${LABEL[row.rating] || "未评"}」· 下次复习 ${row.next_review}`
        + (row.quiz_total ? ` · 测验 ${row.quiz_correct}/${row.quiz_total}` : "");
    } else {
      line.textContent = `学习码 ${profile} · 还没记录`;
    }
    const change = document.createElement("button");
    change.textContent = "换学习码";
    change.className = "review-link";
    change.addEventListener("click", () => {
      localStorage.removeItem(PROFILE_KEY);
      location.reload();
    });
    host.append(line, change);
  }

  async function initLesson(section) {
    if (!sbReady()) {
      section.innerHTML = '<p class="ipa">写入层未配置：在 assets/config.js 填 Supabase URL 与 anon key 后可用。</p>';
      return;
    }
    const lessonId = section.dataset.lesson;
    const title = section.dataset.title || document.title;
    const subject = section.dataset.subject || "";

    const status = document.createElement("div");
    status.className = "review-status-box";
    const buttons = document.createElement("div");
    buttons.className = "review-buttons";
    Object.entries(LABEL).forEach(([key, label]) => {
      const b = document.createElement("button");
      b.className = "review-btn";
      b.dataset.rating = key;
      b.textContent = label;
      buttons.append(b);
    });
    const feedback = document.createElement("p");
    feedback.className = "review-feedback";

    section.append(buttons, status, feedback);
    buttons.style.display = "none";

    const start = async (profile) => {
      status.innerHTML = "";
      let row = null;
      try {
        row = await fetchRow(profile, lessonId);
      } catch (err) {
        feedback.textContent = err.message;
        return;
      }
      buttons.style.display = "flex";
      renderStatus(status, profile, row);

      buttons.querySelectorAll("button").forEach((btn) => {
        btn.onclick = async () => {
          const rating = btn.dataset.rating;
          const prev = row ? row.level : 0;
          const level = rating === "good" ? Math.min(prev + 1, LADDER.length - 1)
            : rating === "fuzzy" ? Math.max(prev - 1, 0) : 0;
          const days = LADDER[level];
          const { correct, total } = quizScore();
          const payload = {
            profile,
            lesson_id: lessonId,
            subject,
            title,
            rating,
            level,
            next_review: addDays(days),
            quiz_correct: correct,
            quiz_total: total,
            updated_at: new Date().toISOString(),
          };
          feedback.textContent = "保存中…";
          try {
            row = await saveRow(payload);
            feedback.textContent = `已记录「${LABEL[rating]}」· ${days} 天后（${md(row.next_review)}）再复习`
              + (total ? ` · 本次测验 ${correct}/${total}` : "");
            buttons.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
            status.innerHTML = "";
            renderStatus(status, profile, row);
          } catch (err) {
            feedback.textContent = err.message;
          }
        };
      });
    };

    const profile = getProfile();
    if (profile) {
      await start(profile);
    } else {
      profilePrompt(status, start);
    }
  }

  async function initDue(section) {
    if (!sbReady()) {
      section.innerHTML = '<p class="ipa">写入层未配置。</p>';
      return;
    }
    const profile = getProfile();
    if (!profile) {
      profilePrompt(section, () => location.reload());
      return;
    }
    const prefix = section.dataset.subject ? `${section.dataset.subject}/` : "";
    try {
      const res = await fetch(
        api(`${TABLE}?select=*&profile=eq.${encodeURIComponent(profile)}&next_review=lte.${today()}&order=next_review.asc&limit=50`),
        { headers: headers() },
      );
      if (!res.ok) throw new Error(`读取失败 ${res.status}`);
      const rows = (await res.json()).filter((r) => !prefix || r.lesson_id.startsWith(prefix));
      if (!rows.length) {
        section.innerHTML = `<p class="ipa">学习码 ${profile}：今天没有到期的课。</p>`;
        return;
      }
      const ul = document.createElement("ul");
      rows.forEach((r) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = prefix ? r.lesson_id.slice(prefix.length) : r.lesson_id;
        a.textContent = r.title || r.lesson_id;
        li.append(a, document.createTextNode(` · 到期 ${r.next_review} · 上次「${LABEL[r.rating] || "未评"}」`));
        ul.append(li);
      });
      section.innerHTML = `<p class="ipa">学习码 ${profile} · 共 ${rows.length} 节到期</p>`;
      section.append(ul);
    } catch (err) {
      section.innerHTML = `<p class="ipa">${err.message}</p>`;
    }
  }

  function boot() {
    document.querySelectorAll(".review[data-lesson]").forEach(initLesson);
    document.querySelectorAll("[data-due]").forEach(initDue);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
