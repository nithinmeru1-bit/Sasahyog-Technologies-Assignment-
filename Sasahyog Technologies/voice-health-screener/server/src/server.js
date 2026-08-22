import express from 'express';
import cors from 'cors';
import multer from 'multer';
import OpenAI from 'openai';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Create MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'health_screening_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Initialize Database Table on Startup
async function initDB() {
  try {
    const connection = await pool.getConnection();
    await connection.query(`
      CREATE TABLE IF NOT EXISTS screening_sessions (
        session_id VARCHAR(50) PRIMARY KEY,
        history JSON,
        report JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    connection.release();
    console.log('Database connected and sessions table ready.');
  } catch (err) {
    console.error('Database connection failed:', err.message);
  }
}
initDB();

const SYSTEM_PROMPT = `You are a polite, empathetic medical intake assistant conducting a basic health screening call. 
Your goal is to ask the user standard screening questions one by one naturally:
1. Patient's full name
2. Main concern or symptom
3. How long it has been going on (duration)
4. Severity (e.g., mild, moderate, severe on a scale of 1-10)
5. Any other related or accompanying symptoms

Rules:
- Ask only ONE question at a time. Do not overwhelm the user.
- Be adaptive: if the user's answer is vague, ask a helpful clarifying follow-up question.
- Keep your spoken responses concise (1-3 sentences max) so it sounds natural when converted to audio.
- Do not repeat questions that have already been answered.`;

// Start or reset session
app.post('/api/call/start', async (req, res) => {
  try {
    const sessionId = Date.now().toString();
    const initialHistory = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'assistant', content: "Hello! Thank you for calling health screening services. To get started, could you please tell me your full name?" }
    ];
    
    // Save session to MySQL
    await pool.query(
      'INSERT INTO screening_sessions (session_id, history) VALUES (?, ?)',
      [sessionId, JSON.stringify(initialHistory)]
    );

    res.json({
      sessionId,
      replyText: "Hello! Thank you for calling health screening services. To get started, could you please tell me your full name?"
    });
  } catch (error) {
    console.error('Error starting call:', error);
    res.status(500).json({ error: 'Failed to start call session.' });
  }
});

// Process user audio turn
app.post('/api/call/turn', upload.single('audio'), async (req, res) => {
  try {
    const { sessionId } = req.body;
    const audioFile = req.file;

    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID required.' });
    }

    // Retrieve session from MySQL
    const [rows] = await pool.query('SELECT history FROM screening_sessions WHERE session_id = ?', [sessionId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    let history = rows[0].history;

    if (!audioFile) {
      return res.status(400).json({ error: 'No audio file provided.' });
    }

    // 1. Speech-to-Text using OpenAI Whisper
    const file = await OpenAI.toFile(audioFile.buffer, 'audio.webm', { type: audioFile.mimetype });
    const transcription = await openai.audio.transcriptions.create({
      file: file,
      model: 'whisper-1',
    });

    const userText = transcription.text ? transcription.text.trim() : '';
    
    if (!userText || userText.length < 2) {
      return res.json({
        userText: "(No audible speech detected)",
        replyText: "I'm sorry, I didn't catch that. Could you please repeat your answer?"
      });
    }

    // Append user input to history
    history.push({ role: 'user', content: userText });

    // 2. LLM response generation
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: history,
      temperature: 0.7,
    });

    const replyText = completion.choices[0].message.content;
    history.push({ role: 'assistant', content: replyText });

    // Update history in MySQL
    await pool.query('UPDATE screening_sessions SET history = ? WHERE session_id = ?', [JSON.stringify(history), sessionId]);

    // 3. Text-to-Speech using OpenAI TTS
    const mp3Response = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: replyText,
    });

    const buffer = Buffer.from(await mp3Response.arrayBuffer());
    const audioBase64 = buffer.toString('base64');

    res.json({
      userText,
      replyText,
      audioBase64
    });

  } catch (error) {
    console.error('Error processing turn:', error);
    res.status(500).json({ error: 'Failed to process conversation turn.' });
  }
});

// End call and generate structured report
app.post('/api/call/end', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID required.' });
    }

    const [rows] = await pool.query('SELECT history FROM screening_sessions WHERE session_id = ?', [sessionId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const history = rows[0].history;
    const transcript = history
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => `${m.role === 'user' ? 'Patient' : 'AI'}: ${m.content}`)
      .join('\n');

    // Generate Structured Report via LLM
    const reportPrompt = `Analyze the following health screening conversation transcript and generate a structured medical intake summary report in JSON format with these exact keys:
- patientName (string or "Not Provided")
- mainConcern (string or "Not Provided")
- duration (string or "Not Provided")
- severity (string or "Not Provided")
- otherSymptoms (array of strings)
- followUpRecommendations (array of strings)
- callCompleteness (string: "Complete", "Partial", or "Incomplete")

Transcript:
${transcript}`;

    const reportCompletion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: "You are a clinical documentation assistant. Output valid JSON only." }, { role: 'user', content: reportPrompt }],
      response_format: { type: "json_object" }
    });

    const report = JSON.parse(reportCompletion.choices[0].message.content);
    
    // Save final report to MySQL
    await pool.query('UPDATE screening_sessions SET report = ? WHERE session_id = ?', [JSON.stringify(report), sessionId]);

    res.json({ report, transcript });
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json({ error: 'Failed to generate health report.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));