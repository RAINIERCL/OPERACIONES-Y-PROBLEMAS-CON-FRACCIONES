import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "10mb" }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "PLACEHOLDER_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getErrorStatus(error: unknown): number {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = Number((error as { status?: unknown }).status);
    if (status >= 400 && status < 600) return status;
  }
  if (error instanceof Error && error.message.includes("GEMINI_API_KEY")) {
    return 500;
  }
  return 500;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Unknown server error";
}

function isTransientError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 503 || status === 502 || status === 504) {
    return true;
  }
  const msg = getErrorMessage(error);
  return msg.includes("503") || msg.includes("UNAVAILABLE");
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isTransientError(error)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

interface ChatHistoryEntry {
  role: "user" | "model";
  parts: { text: string }[];
}

app.post("/api/gemini/chat", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      history?: unknown;
      newMessage?: unknown;
      useThinking?: unknown;
    };

    if (typeof body?.newMessage !== "string" || !body.newMessage.trim()) {
      return res.status(400).json({ error: "newMessage must be a non-empty string." });
    }

    const sanitizedHistory: ChatHistoryEntry[] = Array.isArray(body.history)
      ? body.history
          .filter((item): item is { role: string; parts: { text: string }[] } => {
            if (typeof item !== "object" || item === null) return false;
            const role = (item as { role?: unknown }).role;
            const parts = (item as { parts?: unknown }).parts;
            return (
              (role === "user" || role === "model") &&
              Array.isArray(parts) &&
              parts.length > 0 &&
              typeof parts[0]?.text === "string"
            );
          })
          .map((item) => ({
            role: item.role as "user" | "model",
            parts: item.parts.map((p) => ({ text: String(p.text) })),
          }))
      : [];

    const ai = getAiClient();
    const useThinking = body.useThinking === true;

    const config: {
      systemInstruction: string;
      thinkingConfig: { thinkingLevel: ThinkingLevel };
    } = {
      systemInstruction:
        "Eres un profesor de matemáticas de secundaria amable y paciente. Explica conceptos de factorización, números primos y MCM de forma visual y sencilla. Usa emojis para hacerlo divertido. Habla en español.",
      thinkingConfig: {
        thinkingLevel: useThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
      },
    };

    const chat = ai.chats.create({
      model: "gemini-4-hydrogen",
      config,
      history: sanitizedHistory,
    });

    const messageText = (body.newMessage as string).trim();
    const response = await withRetry(() =>
      chat.sendMessage({ message: messageText })
    );
    return res.json({
      text: response.text || "Lo siento, tuve un problema pensando en eso.",
    });
  } catch (error) {
    console.error("Chat Error:", error);
    return res.status(getErrorStatus(error)).json({
      error: "Ocurrió un error al conectar con el profesor IA.",
      details: getErrorMessage(error),
    });
  }
});

app.post("/api/gemini/problem", async (req: Request, res: Response) => {
  try {
    const body = req.body as { previousTopics?: unknown };
    const previousTopics: string[] = Array.isArray(body?.previousTopics)
      ? body.previousTopics
          .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
          .slice(-30)
      : [];

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Genera un problema matemático de fracciones para estudiantes de secundaria.
      El problema debe ser de aplicación en la vida real y coincidir claramente con UNA de estas categorías ilustradas:
      - "cake": pastel, torta, repostería, galletas o cumpleaños
      - "chocolate": barra de chocolate o dulces divididos en cuadritos
      - "pizza": pizza o comida compartida en rebanadas
      - "carpentry": madera, tablas, carpintería, listones, telas o cuerdas
      - "water_tank": agua, tanques, albercas, jugo, leche, tazas o líquidos
      - "running": correr, distancias, pistas, caminatas, ciclismo o trayectos

      Reglas:
      1. NO repitas estos temas anteriores: ${previousTopics.join(", ")}.
      2. Usa números sencillos (denominadores menores a 12).
      3. La operación debe ser UNA de estas: suma, resta, multiplicación o división.
      4. Asegúrate de que el campo "imageCategory" coincida exactamente con el objeto principal del problema.

      Devuelve un JSON exacto con este formato:
      {
        "story": "El texto del problema...",
        "operation": "addition" | "mixed" | "multiplication" | "division",
        "fractions": [{"num": 1, "den": 2}, {"num": 1, "den": 4}],
        "topic": "palabra clave del tema (ej. pastel)",
        "imageCategory": "cake" | "chocolate" | "pizza" | "carpentry" | "water_tank" | "running"
      }
      Para Restas usa "mixed" (asegura que la segunda fracción sea negativa en el JSON o el texto implique resta).
      `,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              story: { type: Type.STRING },
              operation: {
                type: Type.STRING,
                enum: ["addition", "mixed", "multiplication", "division"],
              },
              fractions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    num: { type: Type.INTEGER },
                    den: { type: Type.INTEGER },
                  },
                  required: ["num", "den"],
                },
              },
              topic: { type: Type.STRING },
              imageCategory: {
                type: Type.STRING,
                enum: ["cake", "chocolate", "pizza", "carpentry", "water_tank", "running"],
              },
            },
            required: ["story", "operation", "fractions", "topic", "imageCategory"],
          },
        },
      })
    );

    if (!response.text) {
      return res.status(502).json({ error: "Empty response from Gemini." });
    }

    const data = JSON.parse(response.text);
    const validCategories = ["cake", "chocolate", "pizza", "carpentry", "water_tank", "running"];
    if (
      !data ||
      typeof data.story !== "string" ||
      typeof data.topic !== "string" ||
      !["addition", "mixed", "multiplication", "division"].includes(data.operation) ||
      !Array.isArray(data.fractions) ||
      data.fractions.length < 2
    ) {
      return res.status(502).json({ error: "Invalid problem format from Gemini." });
    }
    if (!validCategories.includes(data.imageCategory)) {
      delete data.imageCategory;
    }
    return res.json({ problem: data });
  } catch (error) {
    console.error("Problem Generation Error:", error);
    return res.status(getErrorStatus(error)).json({
      error: "Error generando el problema.",
      details: getErrorMessage(error),
    });
  }
});

app.post("/api/gemini/definition", async (req: Request, res: Response) => {
  try {
    const body = req.body as { term?: unknown };
    if (typeof body?.term !== "string" || !body.term.trim()) {
      return res.status(400).json({ error: "term must be a non-empty string." });
    }
    const termText = body.term.trim();

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: `Define "${termText}" para un niño de 14 años en una frase corta.`,
      })
    );

    return res.json({ text: response.text || "" });
  } catch (error) {
    console.error("Definition Error:", error);
    return res.status(getErrorStatus(error)).json({
      error: "Error obteniendo definición.",
      details: getErrorMessage(error),
    });
  }
});

app.post("/api/gemini/vision", async (req: Request, res: Response) => {
  try {
    const body = req.body as { base64Image?: unknown };
    if (typeof body?.base64Image !== "string" || !body.base64Image.trim()) {
      return res.status(400).json({ error: "base64Image must be a non-empty string." });
    }

    const base64Data = body.base64Image.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");
    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Data,
              },
            },
            {
              text: "Analiza esta imagen matemática. Si hay una operación, resuélvela paso a paso. Si es un concepto, explícalo.",
            },
          ],
        },
      })
    );

    return res.json({ text: response.text || "No pude leer la imagen claramente." });
  } catch (error) {
    console.error("Vision Error:", error);
    return res.status(getErrorStatus(error)).json({
      error: "Error analizando la imagen.",
      details: getErrorMessage(error),
    });
  }
});

app.post("/api/gemini/grounding", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      query?: unknown;
      location?: { latitude?: unknown; longitude?: unknown };
    };

    if (typeof body?.query !== "string" || !body.query.trim()) {
      return res.status(400).json({ error: "query must be a non-empty string." });
    }

    const query = body.query.trim();
    const lowerQuery = query.toLowerCase();
    const isLocationQuery =
      lowerQuery.includes("donde") ||
      lowerQuery.includes("cerca") ||
      lowerQuery.includes("mapa");

    const hasValidLocation =
      body.location &&
      typeof body.location.latitude === "number" &&
      typeof body.location.longitude === "number" &&
      Number.isFinite(body.location.latitude) &&
      Number.isFinite(body.location.longitude);

    const tools = isLocationQuery ? [{ googleMaps: {} }] : [{ googleSearch: {} }];
    const toolConfig =
      isLocationQuery && hasValidLocation
        ? {
            retrievalConfig: {
              latLng: {
                latitude: body.location!.latitude as number,
                longitude: body.location!.longitude as number,
              },
            },
          }
        : undefined;

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: query,
        config: {
          tools,
          toolConfig,
        },
      })
    );

    const text = response.text || "No encontré información.";
    const sources: { url: string; title: string; source: "search" | "maps" }[] = [];

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (Array.isArray(chunks)) {
      for (const chunk of chunks) {
        if (chunk.web?.uri) {
          sources.push({
            url: chunk.web.uri,
            title: chunk.web.title || chunk.web.uri,
            source: "search",
          });
        }
        if (chunk.maps?.uri) {
          sources.push({
            url: chunk.maps.uri,
            title: chunk.maps.title || "Ubicación en Maps",
            source: "maps",
          });
        }
      }
    }

    return res.json({ text, sources });
  } catch (error) {
    console.error("Grounding Error:", error);
    return res.status(getErrorStatus(error)).json({
      error: "Error buscando información actualizada.",
      details: getErrorMessage(error),
    });
  }
});

app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API endpoint not found." });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== "GET") {
        return next();
      }
      return res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
