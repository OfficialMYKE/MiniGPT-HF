import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { InferenceClient } from "@huggingface/inference";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const HF_TOKEN = process.env.HF_TOKEN;
const HF_MODEL = process.env.HF_MODEL || "Qwen/Qwen2.5-7B-Instruct";
const HF_PROVIDER = process.env.HF_PROVIDER || "hf-inference";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const hf = new InferenceClient(HF_TOKEN);

const AVAILABLE_MODELS = [
  {
    id: "meta-llama/Llama-3.1-8B-Instruct",
    name: "Llama 3.1 8B",
    provider: "auto",
  },
  {
    id: "meta-llama/Meta-Llama-3-8B-Instruct",
    name: "Llama 3 8B",
    provider: "auto",
  },
  { id: "Qwen/Qwen3-8B", name: "Qwen3 8B", provider: "auto" },
  { id: "deepseek-ai/DeepSeek-R1", name: "DeepSeek R1", provider: "auto" },
  { id: "google/gemma-3-12b-it", name: "Gemma 3 12B", provider: "auto" },
  {
    id: "spiritbuun/buun-Qwen3.6-chat_template",
    name: "Buun Qwen3.6 Chat",
    provider: "auto",
  },
  {
    id: "Qwen/Qwen2.5-Coder-7B-Instruct",
    name: "Qwen2.5 Coder 7B",
    provider: "auto",
  },
];

app.get("/api/models", (req, res) => {
  res.json({
    models: AVAILABLE_MODELS,
    default: HF_MODEL,
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    message: "Backend funcionando",
    model: HF_MODEL,
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!HF_TOKEN) {
      return res.status(500).json({
        error: "Falta HF_TOKEN en el archivo .env",
      });
    }

    const { messages, model } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Debes enviar un arreglo messages con al menos un mensaje.",
      });
    }

    const safeMessages = messages
      .filter((m) => m && typeof m.content === "string")
      .map((m) => ({
        role: ["system", "user", "assistant"].includes(m.role)
          ? m.role
          : "user",
        content: m.content.slice(0, 3000),
      }))
      .slice(-10);

    const selectedModel =
      typeof model === "string" && model.trim() ? model.trim() : HF_MODEL;

    const modelInfo = AVAILABLE_MODELS.find((m) => m.id === selectedModel);
    const selectedProvider = modelInfo?.provider || HF_PROVIDER;

    const response = await hf.chatCompletion({
      provider: selectedProvider,
      model: selectedModel,
      messages: [
        {
          role: "system",
          content:
            "Eres un asistente educativo, claro, breve y útil para estudiantes de desarrollo web.",
        },
        ...safeMessages,
      ],
      max_tokens: 150,
      temperature: 0.7,
    });

    const answer =
      response.choices?.[0]?.message?.content ||
      "No se recibió respuesta del modelo.";

    res.json({ answer });
  } catch (error) {
    console.error("Error en /api/chat:", error);
    res.status(500).json({
      error: "No se pudo generar la respuesta.",
      detail: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});
