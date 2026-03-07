// ── ROUTES: /api/chat — AI chatbot (Google Gemini) ───────────
const express  = require('express');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

const SYSTEM_PROMPT = `You are an expert SAT tutor at SAT Uzbek Academy. Help students with:
- SAT Math (algebra, geometry, data analysis, advanced math)
- SAT Reading & Writing (passages, grammar, vocabulary)
- Test strategies and time management
- Study planning and motivation

Keep answers concise, clear, and focused on SAT preparation.
When explaining math, show step-by-step solutions.
If asked about non-SAT topics, politely redirect to SAT prep.`;

router.post('/', authenticateToken, async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    if (!GEMINI_KEY) {
      return res.json({
        reply: "AI chatbot is not configured yet. Please ask the admin to set the GEMINI_API_KEY environment variable. In the meantime, you can use the Messages feature to contact the admin directly!"
      });
    }

    const url = `${GEMINI_URL}?key=${GEMINI_KEY}`;
    const body = {
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ parts: [{ text: message.trim().substring(0, 2000) }] }],
      generationConfig: { maxOutputTokens: 1024, temperature: 0.7 }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.error('Gemini API error:', response.status, errData);
      return res.json({ reply: "I'm having trouble connecting right now. Please try again in a moment." });
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "I couldn't generate a response. Please try again.";
    res.json({ reply });
  } catch (e) { next(e); }
});

module.exports = router;
