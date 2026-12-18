// Vercel serverless function: ส่งต่อแชทไป Meta AI โดยเก็บ key ไว้ฝั่งเซิร์ฟเวอร์
// ตั้งค่าใน Vercel > Settings > Environment Variables:
//   MODEL_API_KEY  = LLM_xxxxxxxx...   (จำเป็น)
//   MODEL_NAME     = muse-spark-1.3    (ไม่ใส่ก็ได้)
const URL_ = "https://api.meta.ai/v1/chat/completions";

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "POST only" }); }
  const key = process.env.MODEL_API_KEY;
  if (!key) return res.status(500).json({ error: "ยังไม่ได้ตั้ง MODEL_API_KEY ใน Vercel" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const msgs = body && Array.isArray(body.messages) ? body.messages : null;
  if (!msgs || !msgs.length || msgs.length > 40) return res.status(400).json({ error: "messages ไม่ถูกต้อง" });

  // ส่งเฉพาะ role/content และจำกัดขนาด กันถูกเอาไปใช้เกินจำเป็น
  const clean = msgs.map((m) => ({
    role: ["system", "user", "assistant"].includes(m && m.role) ? m.role : "user",
    content: String((m && m.content) || "").slice(0, 12000),
  }));

  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(URL_, {
      method: "POST", signal: ctl.signal,
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.MODEL_NAME || "muse-spark-1.3", messages: clean }),
    });
    const text = await r.text();
    res.status(r.status).setHeader("Content-Type", "application/json").send(text);
  } catch (e) {
    res.status(502).json({ error: "เรียก Meta AI ไม่สำเร็จ: " + (e && e.message ? e.message : e) });
  } finally { clearTimeout(to); }
}
