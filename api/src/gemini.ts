export interface GeminiContext {
  wardrobe: Array<{
    name: string
    category: string
    color: string | null
    status: string
  }>
  profile: {
    bodyType: string | null
    climate: string | null
    budgetRange: string | null
    fitPreference: string | null
    comfortRestrictions: string[]
    preferredStyles: string[]
    dislikedStyles: string[]
    preferredColors: string[]
    dislikedColors: string[]
  } | null
  outfits: Array<{
    planDate: Date
    status: string
    mood: string | null
  }>
}

export async function generateGeminiResponse(
  message: string,
  context: GeminiContext,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || apiKey.startsWith('__')) {
    throw new Error('Gemini API key is not configured')
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: `You are Vestra.ai, a private fashion assistant. Ground every outfit answer in the supplied owned wardrobe. Ask for the occasion and mood before occasion-specific planning when they are missing. Respect body type, fit, comfort, disliked items, colors, and climate. Do not claim that an unowned item is available. Do not recommend donation or alteration without evidence and confirmation. Keep answers concise and practical.`,
          }],
        },
        contents: [{
          role: 'user',
          parts: [{
            text: `USER CONTEXT:\n${JSON.stringify(context)}\n\nUSER REQUEST:\n${message}`,
          }],
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 700,
        },
      }),
    },
  )

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(`Gemini request failed (${response.status}): ${detail.slice(0, 300)}`)
  }

  const result = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = result.candidates?.[0]?.content?.parts
    ?.map((part) => part.text)
    .filter(Boolean)
    .join('\n')
    .trim()

  if (!text) throw new Error('Gemini returned an empty response')
  return text
}
