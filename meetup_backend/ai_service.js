
const OpenAI = require("openai");
const db = require("./db");

const client = new OpenAI({ apiKey: process.env.AI_API_KEY });

async function recommendUsersFor(user) {
  const candidateRes = await db.query(
    "SELECT id,name,city,interests FROM users WHERE id <> $1 AND LOWER(city)=LOWER($2)",
    [user.id, user.city]
  );

  const candidates = candidateRes.rows;
  if (candidates.length === 0) return [];

  const prompt = `
  User: ${JSON.stringify(user, null, 2)}
  Candidates: ${JSON.stringify(candidates, null, 2)}
  Return ONLY JSON array of user IDs ranked by compatibility.
  `;

  const resp = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "Return only JSON array of user IDs." },
      { role: "user", content: prompt }
    ]
  });

  let ids = [];
  try { ids = JSON.parse(resp.choices[0].message.content); }
  catch (e) {}

  const ranked = ids
    .map(id => candidates.find(c => c.id === id))
    .filter(Boolean);

  return ranked;
}

module.exports = { recommendUsersFor };
