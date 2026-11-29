
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Vercel."
      });
    }

    const { resume, jobDescription } = req.body || {};

    if (
      typeof resume !== "string" ||
      typeof jobDescription !== "string" ||
      resume.trim().length < 50 ||
      jobDescription.trim().length < 50
    ) {
      return res.status(400).json({
        error: "Resume and job description must each contain at least 50 characters."
      });
    }

    const prompt = `
You are an expert career coach and ATS specialist.

Analyze this resume against this job description.

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}

Return only valid JSON in this exact format:
{
  "ats_score": 75,
  "summary": "Short resume match summary",
  "strengths": ["strength 1", "strength 2"],
  "missing_keywords": ["keyword 1", "keyword 2"],
  "improvements": ["improvement 1", "improvement 2"]
}

The ats_score must be between 0 and 100.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1/interactions",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          store: false
        })
      }
    );

    const responseText = await response.text();

    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      return res.status(502).json({
        error: "Gemini returned an invalid response: " +
          responseText.slice(0, 300)
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed."
      });
    }

    const outputStep = (data.steps || [])
      .slice()
      .reverse()
      .find(step => step.type === "model_output");

    const generatedText = outputStep?.content
      ?.filter(item => item.type === "text")
      .map(item => item.text)
      .join("");

    if (!generatedText) {
      return res.status(502).json({
        error: "Gemini returned no text. Status: " + data.status
      });
    }

    const cleanText = generatedText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const result = JSON.parse(cleanText);

    return res.status(200).json({ result });

  } catch (error) {
    console.error("Analysis error:", error);

    if (error.name === "AbortError") {
      return res.status(504).json({
        error: "Gemini request timed out after 25 seconds. Please try again."
      });
    }

    return res.status(500).json({
      error: error.message || "Internal server error."
    });

  } finally {
    clearTimeout(timeout);
  }
}
