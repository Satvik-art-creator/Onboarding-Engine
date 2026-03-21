
const Groq = require('groq-sdk');
require('dotenv').config();

async function testGroq() {
  console.log('Testing Groq connection...');
  console.log('Provider:', process.env.LLM_PROVIDER);
  console.log('Model:', process.env.GROQ_MODEL);
  console.log('API Key exists:', !!process.env.GROQ_API_KEY);

  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  try {
    const response = await client.chat.completions.create({
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: 'Return a JSON object with a "test" field set to true. No other text.' }],
      temperature: 0,
      max_tokens: 1024,
      response_format: { type: 'json_object' }
    });
    console.log('Success:', response.choices[0]?.message?.content);
  } catch (err) {
    console.error('Groq Error:', err.name, err.message);
    if (err.cause) console.error('Cause:', err.cause);
  }
}

testGroq();
