
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showError(message) {
  const resultsDiv = document.getElementById("results");

  resultsDiv.innerHTML = `
    <div class="error-box">
      <span style="font-size:20px;">❌</span>
      <div>
        <strong>Analysis Failed</strong><br>
        <span style="font-size:13px;">
          ${escapeHTML(message)}
        </span>
      </div>
    </div>
  `;
}

async function analyzeResume() {
  const resume = document.getElementById("resume").value.trim();
  const jobDesc = document.getElementById("jobDesc").value.trim();
  const resultsDiv = document.getElementById("results");
  const analyzeBtn = document.getElementById("analyzeBtn");

  if (!resume || !jobDesc) {
    showError("Please fill in both Resume and Job Description fields.");
    return;
  }

  if (resume.length < 50 || jobDesc.length < 50) {
    showError("Please enter at least 50 characters in both fields.");
    return;
  }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "AI is analyzing...";

  resultsDiv.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>Analyzing your resume...</p>
    </div>
  `;

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        resume: resume,
        jobDescription: jobDesc
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "API request failed.");
    }

    if (!data.result) {
      throw new Error("No analysis received from AI.");
    }

    const analysis = typeof data.result === "string"
      ? JSON.parse(data.result)
      : data.result;

    if (
      typeof analysis.ats_score !== "number" ||
      analysis.ats_score < 0 ||
      analysis.ats_score > 100 ||
      typeof analysis.summary !== "string" ||
      !Array.isArray(analysis.strengths) ||
      !Array.isArray(analysis.missing_keywords) ||
      !Array.isArray(analysis.improvements)
    ) {
      throw new Error("AI returned an invalid response format.");
    }

    displayResults(analysis);

  } catch (error) {
    console.error(error);
    showError(error.message || "Something went wrong.");

  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.innerHTML = "<span>🚀</span> Analyze Resume";
  }
}

function displayResults(analysis) {
  const resultsDiv = document.getElementById("results");

  const strengths = analysis.strengths
    .map(item => `<li>${escapeHTML(item)}</li>`)
    .join("");

  const improvements = analysis.improvements
    .map(item => `<li>${escapeHTML(item)}</li>`)
    .join("");

  const keywords = analysis.missing_keywords
    .map(item => `<span class="keyword">${escapeHTML(item)}</span>`)
    .join("");

  const score = Math.round(analysis.ats_score);

  resultsDiv.innerHTML = `
    <div class="result-card score-card">
      <h4>📊 ATS Compatibility Score</h4>
      <div class="score-circle"
        style="--score-deg:${score * 3.6}deg">
        <div class="score-number">${score}</div>
        <div class="score-label">OUT OF 100</div>
      </div>
      <p class="score-message">
        ${score >= 80 ? "Excellent match!" :
          score >= 60 ? "Good match. Some improvements needed." :
          "Your resume needs improvement."}
      </p>
    </div>

    <div class="result-card">
      <h4>📝 Overall Summary</h4>
      <p>${escapeHTML(analysis.summary)}</p>
    </div>

    <div class="result-card">
      <h4>✅ Your Strengths</h4>
      <ul class="insight-list">${strengths}</ul>
    </div>

    <div class="result-card">
      <h4>🔍 Missing Keywords</h4>
      <div class="keyword-list">
        ${keywords || "No missing keywords found."}
      </div>
    </div>

    <div class="result-card">
      <h4>💡 Suggested Improvements</h4>
      <ul class="insight-list improvement-list">
        ${improvements}
      </ul>
    </div>
  `;

  resultsDiv.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}
