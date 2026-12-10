const hits = new Map();
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "x";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 20) return res.status(429).json({ error: "slow down" });
  recent.push(now); hits.set(ip, recent);
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const prompt = String(body.prompt || "").slice(0, 3000);
  if (!prompt) return res.status(400).json({ error: "no prompt" });
  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY || "" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } })
    });
    const j = await r.json();
    const t = j.candidates && j.candidates[0] && j.candidates[0].content.parts[0].text;
    if (!t) return res.status(502).json({ error: "no answer" });
    res.status(200).json(JSON.parse(t));
  } catch (e) { res.status(502).json({ error: "ai failed" }); }
};
