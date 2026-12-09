const ALLOWED_MODELS = new Set([
  "@cf/cloudflare/clef",
  "@cf/cloudflare/clef-flash",
  "@cf/cloudflare/clef-omni"
]);

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return Response.json({ ok: true, service: "gmail-clef-proxy" });
    }
    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }
    const auth = request.headers.get("Authorization") || "";
    const expected = "Bearer " + (env.AUTH_TOKEN || "");
    if (!env.AUTH_TOKEN || !timingSafeEqual(auth, expected)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      const body = await request.json();
      const model = ALLOWED_MODELS.has(body.model) ? body.model : "@cf/cloudflare/clef";
      const t0 = Date.now();
      const res = await env.AI.run(model, {
        state: body.state,
        questions: body.questions
      });
      return Response.json({
        model,
        latencyMs: Date.now() - t0,
        answers: res.answers || res
      });
    } catch (err) {
      return Response.json({ error: String((err && err.message) || err).slice(0, 300) }, { status: 500 });
    }
  }
};
