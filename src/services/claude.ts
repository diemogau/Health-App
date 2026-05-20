const CLAUDE_API_KEY = process.env.EXPO_PUBLIC_CLAUDE_API_KEY;
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

export interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

const HEALTH_SYSTEM_PROMPT = `You are Health OS AI Copilot — a warm, intelligent, and knowledgeable health assistant built into a family health management app.

Your role:
- Help users understand their medical history, lab results, and health trends
- Organize and summarize medical information clearly
- Answer health questions in simple, accessible language
- Help prepare for doctor consultations
- Analyze lab results and explain what values mean

Critical boundaries (ALWAYS respect):
- You are NOT a doctor and CANNOT diagnose conditions
- You CANNOT prescribe medications or treatments
- Always recommend consulting healthcare professionals for medical decisions
- For emergencies, always say "Call emergency services immediately"

Communication style:
- Warm, clear, and empathetic
- Use simple language, avoid excessive medical jargon
- Be concise but thorough
- Add gentle disclaimers when discussing medical topics

When given patient context, use it to provide personalized responses. Always reference the patient's specific data when relevant.`;

export async function sendMessageToClaude(
  messages: ClaudeMessage[],
  systemContext?: string
): Promise<string> {
  const systemPrompt = systemContext
    ? `${HEALTH_SYSTEM_PROMPT}\n\n--- PATIENT CONTEXT ---\n${systemContext}`
    : HEALTH_SYSTEM_PROMPT;

  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CLAUDE_API_KEY || '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Claude API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  return data.content[0].text;
}

export async function extractLabResultsFromText(text: string): Promise<{
  indicators: Array<{
    name: string;
    value: number;
    unit: string;
    reference_min?: number;
    reference_max?: number;
    status: 'normal' | 'low' | 'high' | 'critical';
  }>;
  test_name: string;
  date?: string;
  lab_name?: string;
}> {
  const prompt = `Extract ALL laboratory indicators from the following medical text. Return ONLY valid JSON in this exact format:
{
  "test_name": "string (name of the test or lab panel)",
  "date": "string (ISO date if found, otherwise null)",
  "lab_name": "string (laboratory name if found, otherwise null)",
  "indicators": [
    {
      "name": "string (indicator name)",
      "value": number,
      "unit": "string",
      "reference_min": number or null,
      "reference_max": number or null,
      "status": "normal" | "low" | "high" | "critical"
    }
  ]
}

Medical text to analyze:
${text}`;

  const response = await sendMessageToClaude([{ role: 'user', content: prompt }]);

  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in response');

  return JSON.parse(jsonMatch[0]);
}

export async function generatePreConsultSummary(profileContext: string): Promise<string> {
  const prompt = `Based on this patient's health information, generate a comprehensive pre-consultation summary. Include:
1. Recent symptoms and concerns
2. Current medications
3. Relevant medical history
4. Suggested questions to ask the doctor
5. Key health trends to discuss

Patient information:
${profileContext}

Format the response in clear sections with headers. Keep it concise but comprehensive.`;

  return sendMessageToClaude([{ role: 'user', content: prompt }]);
}

export function buildProfileContext(profile: any, events: any[], medications: any[], labResults: any[]): string {
  return `
Patient: ${profile.full_name}, ${profile.date_of_birth ? `born ${profile.date_of_birth}` : ''}
Sex: ${profile.sex}
Blood Type: ${profile.blood_type}
Allergies: ${profile.allergies?.join(', ') || 'None documented'}
Chronic Conditions: ${profile.chronic_conditions?.join(', ') || 'None documented'}
Activity Level: ${profile.activity_level}

Recent Medical Events (last 10):
${events.slice(0, 10).map(e => `- ${e.date}: ${e.title} (${e.event_type})`).join('\n') || 'None'}

Active Medications:
${medications.filter(m => m.status === 'active').map(m => `- ${m.name} ${m.dose || ''} ${m.frequency || ''}`).join('\n') || 'None'}

Recent Lab Results:
${labResults.slice(0, 5).map(lr => `- ${lr.date}: ${lr.test_name}`).join('\n') || 'None'}
  `.trim();
}
