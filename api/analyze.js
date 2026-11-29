
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Vercel Environment Variables."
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
        error: "Please provide a resume and job description with at least 50 characters each."
      });
    }

    const prompt = `
You are an expert career coach and ATS specialist.

Analyze the following resume against the job description.

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}

Return ONLY valid JSON. Do not use markdown or code fences.

Use exactly this JSON structure:
{
  "ats_score": 0,
  "summary": "A short summary of the resume match",
  "strengths": ["strength 1", "strength 2"],
  "missing_keywords": ["keyword 1", "keyword 2"],
  "improvements": ["improvement 1", "improvement 2"]
}

The ats_score must be a number between 0 and 100.
All other fields must follow the specified format.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          model: "gemini-3.8-flash",
          input: prompt
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed."
      });
    }

    const steps = data.steps || [];
    const outputStep = [...steps]
      .reverse()
      .find(step => step.type === "model_output");

    const generatedText = outputStep?.content
      ?.filter(item => item.type === "text")
      .map(item => item.text)
      .join("");

    if (!generatedText) {
      return res.status(500).json({
        error: "Gemini returned an empty response."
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

    return res.status(500).json({
      error: error.message || "Internal server error."
    });
  }
}
