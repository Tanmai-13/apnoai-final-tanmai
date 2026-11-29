
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "Gemini API key is not configured" });
    }

    const { resume, jobDescription } = req.body || {};

    if (!resume || !jobDescription) {
      return res.status(400).json({ error: "Resume and job description are required" });
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Analyze this resume for the given job description.
Return clear, structured feedback with ATS score, summary, strengths, missing keywords, and improvements.

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}`
            }]
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed"
      });
    }

    return res.status(200).json({
      result: data.candidates?.[0]?.content?.parts?.[0]?.text || "No analysis returned"
    });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

