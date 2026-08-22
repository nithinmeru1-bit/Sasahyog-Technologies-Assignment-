import { OpenAI } from 'openai';

const openai = new OpenAI();

export async function generateHealthReport(transcriptHistory) {
  if (!transcriptHistory || transcriptHistory.length === 0) {
    return {
      status: 'INCOMPLETE',
      summary: 'Call ended before intake information could be collected.',
      details: {},
    };
  }

  const prompt = `
  Analyze the following healthcare intake transcript and extract structured information.
  Transcript:
  ${JSON.stringify(transcriptHistory, null, 2)}

  Return a JSON object matching this exact structure:
  {
    "patientName": "Extracted name or \x27Not Provided\x27",
    "chiefComplaint": "Primary symptom or reason for call",
    "duration": "Duration of symptoms",
    "severity": "Severity description or scale",
    "associatedSymptoms": ["List of other symptoms mentioned"],
    "summary": "Brief 2-3 sentence overview of the conversation",
    "flaggedFollowUp": "Any urgent items or red flags noted"
  }
  `;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  return JSON.parse(response.choices[0].message.content);
}
