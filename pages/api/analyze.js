// Next.js API Route: /api/analyze
// This replaces the Python FastAPI backend (main.py)

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const ADZUNA_APP_ID = process.env.ADZUNA_APP_ID;
const ADZUNA_APP_KEY = process.env.ADZUNA_APP_KEY;

const MODELS_TO_TRY = [
  "nvidia/nemotron-nano-9b-v2:free",
  "nvidia/nemotron-nano-12b-2-vl:free",
  "google/gemma-4-26b-a4b:free",
];

async function getCareerAdviceWithFallback(degree, area) {
  const prompt =
    `Context: User has a ${degree} and is interested in ${area}. ` +
    "Task: Act as an elite enterprise career advisor. Provide clean, structured, point-wise advice. " +
    "CRITICAL TEXT INSTRUCTION: Do NOT write text in ALL-CAPS or screaming headers. Use standard Title Case text everywhere. " +
    "For 'academic_advice', include headings like '### Recommended Degrees', '### Top Universities', and '### Key Certifications'. " +
    "For 'career_advice', include headings like '### Entry-Level Roles', '### Skill Roadmap', and '### Global Market Outlook'. " +
    "Format: Prefix your main headings with '###'. Do NOT start bullet points with characters like dashes (-), stars (*), or bullets (•). Just return the raw text block lines separated by clean newlines. " +
    "Output: Return ONLY a valid JSON object with exactly these four keys: " +
    "'academic_advice' (string), 'career_advice' (string), 'job_opportunities' (list of strings), " +
    "and 'salary_benchmarks' (an array of 4 sequential numbers representing typical industry salaries for this field).";

  for (const modelId of MODELS_TO_TRY) {
    try {
      console.log(`Attempting model: ${modelId}...`);
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelId,
          messages: [
            {
              role: "system",
              content: "You are a professional career advisor. You respond ONLY with valid JSON.",
            },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const resData = await response.json();
      const content = resData.choices[0].message.content;
      const adviceJson = JSON.parse(content);

      // Fallback for missing salary_benchmarks
      if (
        !adviceJson.salary_benchmarks ||
        !Array.isArray(adviceJson.salary_benchmarks)
      ) {
        adviceJson.salary_benchmarks = [75000, 115000, 145000, 185000];
      }

      if (
        adviceJson.academic_advice &&
        adviceJson.career_advice &&
        adviceJson.job_opportunities
      ) {
        return { advice: adviceJson, modelUsed: modelId };
      }
    } catch (e) {
      console.log(`Model ${modelId} failed: ${e.message}`);
      continue;
    }
  }

  throw new Error("All AI models failed.");
}

async function getLiveJobs(query) {
  try {
    const params = new URLSearchParams({
      app_id: ADZUNA_APP_ID,
      app_key: ADZUNA_APP_KEY,
      what: query,
      results_per_page: "5",
    });
    const res = await fetch(
      `https://api.adzuna.com/v1/api/jobs/us/search/1?${params}`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (data.results || []).map((j) => ({
      title: j.title || "N/A",
      company: j.company?.display_name || "N/A",
      location: j.location?.display_name || "N/A",
      url: j.redirect_url || "#",
    }));
  } catch (e) {
    console.log(`Adzuna Job fetch failed: ${e.message}`);
    return [];
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { degree, area } = req.body;

  if (!degree || !area) {
    return res.status(400).json({ error: "degree and area are required" });
  }

  try {
    const [careerResult, jobs] = await Promise.all([
      getCareerAdviceWithFallback(degree, area),
      getLiveJobs(area),
    ]);

    return res.status(200).json({
      advice: careerResult.advice,
      jobs,
      model_used: careerResult.modelUsed,
    });
  } catch (e) {
    return res.status(503).json({ error: e.message || "Service unavailable" });
  }
}
