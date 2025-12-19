
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const getScriptExplanation = async (script: string, userQuery?: string) => {
  const model = 'gemini-3-flash-preview';
  const prompt = userQuery 
    ? `Regarding this Blender Python script:\n\n\`\`\`python\n${script}\n\`\`\`\n\nUser asks: ${userQuery}`
    : `Explain how to use this Blender Python script and what it does in detail:\n\n\`\`\`python\n${script}\n\`\`\``;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: "You are an expert Blender Python developer. Provide clear, concise explanations or code modifications in Chinese if the user asks in Chinese."
    }
  });

  return response.text;
};
