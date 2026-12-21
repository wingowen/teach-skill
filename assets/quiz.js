/* quiz.js — 跨课复用测验组件
   用法：在 .quiz 内放 .q 题目，每个选项 <label><input type="radio" data-correct="1|0"
   data-explain="可选解析">…</label>，底部 .feedback 显示反馈与参考答案。 */

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".quiz").forEach((quiz) => {
    const inputs = quiz.querySelectorAll("input[type=radio]");
    const feedback = quiz.querySelector(".feedback");

    inputs.forEach((input) => {
      input.addEventListener("change", () => {
        const chosen = quiz.querySelector("input[type=radio]:checked");
        if (!chosen || !feedback) return;
        const ok = chosen.dataset.correct === "1";

        const correct = quiz.querySelector('input[data-correct="1"]');
        const answerText = correct ? correct.closest("label").textContent.trim() : "";
        const explain = correct && correct.dataset.explain;

        let msg = ok ? "✓ 正确。" : "✗ 正确答案：" + answerText;
        if (explain) msg += "\n解析：" + explain;

        feedback.textContent = msg;
        feedback.className = "feedback " + (ok ? "ok" : "no");

        quiz.querySelectorAll("label").forEach((lab) => {
          const inp = lab.querySelector("input");
          lab.style.borderColor = inp.dataset.correct === "1" ? "#2f855a" : "";
        });
      });
    });
  });
});
