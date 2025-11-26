import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | null = null;

const getClient = () => {
  if (!client && process.env.API_KEY) {
    client = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return client;
};

export const generateNewYearWish = async (): Promise<string> => {
  const ai = getClient();
  if (!ai) {
    console.warn("Gemini API Key not found. Returning default wish.");
    return "Wishing you a year filled with innovation, joy, and coding adventures! Happy 2026!";
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: "Write a short, creative, and futuristic 1-sentence New Year wish for a creative developer entering 2026. Don't use quotes.",
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error generating wish:", error);
    return "May your code run bug-free and your creative spirit soar in 2026!";
  }
};