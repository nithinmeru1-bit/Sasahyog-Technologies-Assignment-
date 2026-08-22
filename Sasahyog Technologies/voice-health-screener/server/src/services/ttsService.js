import { OpenAI } from 'openai';

const openai = new OpenAI();

export async function textToSpeech(text) {
  const mp3Response = await openai.audio.speech.create({
    model: 'tts-1',
    voice: 'alloy',
    input: text,
  });

  const buffer = Buffer.from(await mp3Response.arrayBuffer());
  return buffer.toString('base64');
}
