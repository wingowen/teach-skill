/* quiz.js — 跨课复用测验组件
   用法：在 .quiz 内放 .q 题目，每个选项 <label><input type="radio" data-correct="1|0">…</label>，
   底部 .feedback 给即时对错反馈；参考答案由下方 .quiz-answer 折叠块静态展示。 */

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".quiz").forEach((quiz) => {
    const inputs = quiz.querySelectorAll("input[type=radio]");
    const feedback = quiz.querySelector(".feedback");

    inputs.forEach((input) => {
      input.addEventListener("change", () => {
        const chosen = quiz.querySelector("input[type=radio]:checked");
        if (!chosen || !feedback) return;
        const ok = chosen.dataset.correct === "1";
        feedback.textContent = ok ? "✓ 正确。" : "✗ 再想想，参考答案见下方折叠。";
        feedback.className = "feedback " + (ok ? "ok" : "no");

        quiz.querySelectorAll("label").forEach((lab) => {
          const inp = lab.querySelector("input");
          lab.style.borderColor = inp.dataset.correct === "1" ? "#2f855a" : "";
        });
      });
    });
  });
});
