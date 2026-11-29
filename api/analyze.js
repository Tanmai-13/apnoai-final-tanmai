
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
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

Analyze the resume against the job description.

Return ONLY valid JSON with these fields:
{
  "ats_score": 75,
  "summary": "Short resume analysis",
  "strengths": ["Strength 1", "Strength 2"],
  "missing_keywords": ["Keyword 1", "Keyword 2"],
  "improvements": ["Improvement 1", "Improvement 2"]
}

Rules:
- ats_score must be a number between 0 and 100.
- strengths, missing_keywords and improvements must be arrays of strings.
- Give honest and useful feedback.
- Do not invent qualifications or experience.

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed."
      });
    }

    const generatedText =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!generatedText) {
      return res.status(500).json({
        error: "Gemini returned an empty response."
      });
    }

    const result = JSON.parse(generatedText);

    return res.status(200).json({ result });

  } catch (error) {
    console.error("Analysis error:", error);

    return res.status(500).json({
      error: error.message || "Internal server error."
    });
  }
}
