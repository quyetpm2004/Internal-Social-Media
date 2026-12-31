import { z } from "zod";
import {
  ChunkError,
  ExtractionError,
  type ExtractionInput,
  type TaskExtractor,
} from "./extraction.types";
import { modelOutputSchema, type ModelTask } from "./model-output";
import { buildPrompt } from "./model-prompt";
import { offsetDueDate } from "./offset-due-date";
import { splitInHalf, splitText } from "./split-text";

const MAX_OUTPUT_TOKENS = 2048;
const REQUEST_TIMEOUT_MS = 10 * 60 * 1000;
const MIN_SPLIT_LENGTH = 400;

const UNAVAILABLE_MESSAGE = "Mô hình AI chưa sẵn sàng, vui lòng thử lại sau";
const TIMEOUT_MESSAGE = "Mô hình AI xử lý quá lâu, vui lòng thử lại";
const INVALID_MESSAGE = "Mô hình AI trả về kết quả không hợp lệ, vui lòng thử lại";
const TOO_MANY_MESSAGE =
  "Biên bản có đoạn quá nhiều công việc, hãy chia nhỏ rồi thử lại";

const nullable = (type: string) => ({ anyOf: [{ type }, { type: "null" }] });

const TASK_PROPERTIES = {
  title: { type: "string", maxLength: 200 },
  description: nullable("string"),
  task_type: nullable("string"),
  priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH", "URGENT"] },
  assignee: nullable("string"),
  reviewers: { type: "array", items: { type: "string" } },
  start_date: nullable("string"),
  due_date: nullable("string"),
  estimated_minutes: {
    anyOf: [{ type: "integer", minimum: 0, maximum: 1_000_000 }, { type: "null" }],
  },
  evidence: { type: "string" },
};

const OUTPUT_JSON_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: TASK_PROPERTIES,
        required: Object.keys(TASK_PROPERTIES),
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
};

const chatEventSchema = z.object({
  choices: z.array(
    z.object({
      finish_reason: z.string().nullable(),
      delta: z.object({ content: z.string().nullish() }),
    }),
  ),
});

async function readCompletion(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let finishReason: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const data = line.startsWith("data:") ? line.slice(5).trim() : "";
      if (!data || data === "[DONE]") continue;
      const [choice] = chatEventSchema.parse(JSON.parse(data)).choices;
      content += choice?.delta.content ?? "";
      finishReason = choice?.finish_reason ?? finishReason;
    }
  }
  return { content, finishReason };
}

async function requestCompletion(
  baseUrl: string,
  prompt: string,
  signal: AbortSignal,
) {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        stream: true,
        max_tokens: MAX_OUTPUT_TOKENS,
        chat_template_kwargs: { enable_thinking: false },
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "meeting_tasks",
            strict: true,
            schema: OUTPUT_JSON_SCHEMA,
          },
        },
      }),
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok || !response.body) {
      console.error(`Extraction model returned HTTP ${response.status}`);
      throw new ExtractionError(UNAVAILABLE_MESSAGE);
    }
    return await readCompletion(response.body);
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (timeout.aborted) throw new ExtractionError(TIMEOUT_MESSAGE);
    if (error instanceof ExtractionError) throw error;
    if (error instanceof SyntaxError || error instanceof z.ZodError) {
      throw new ChunkError(INVALID_MESSAGE);
    }
    throw new ExtractionError(UNAVAILABLE_MESSAGE);
  }
}

const rawOutputSchema = z.object({
  tasks: z.array(z.looseObject({ title: z.string() })),
});

function parseTasks(content: string): ModelTask[] {
  try {
    const { tasks } = rawOutputSchema.parse(JSON.parse(content));
    return modelOutputSchema.parse({
      tasks: tasks.filter((task) => task.title.trim()),
    }).tasks;
  } catch {
    throw new ChunkError(INVALID_MESSAGE);
  }
}

async function extractTasks(
  baseUrl: string,
  input: ExtractionInput,
  signal: AbortSignal,
) {
  const pending = splitText(input.text);
  const tasks: ModelTask[] = [];
  let failure: ExtractionError | null = null;

  while (pending.length > 0) {
    const text = pending.shift()!;
    try {
      const prompt = buildPrompt({ ...input, text });
      const completion = await requestCompletion(baseUrl, prompt, signal);
      if (completion.finishReason !== "length") {
        tasks.push(...parseTasks(completion.content));
      } else if (text.length >= MIN_SPLIT_LENGTH) {
        pending.unshift(...splitInHalf(text));
      } else {
        throw new ChunkError(TOO_MANY_MESSAGE);
      }
    } catch (error) {
      if (!(error instanceof ExtractionError)) throw error;
      failure = error;
      if (!(error instanceof ChunkError)) break;
    }
  }

  if (failure && tasks.length === 0) throw failure;
  return { tasks, incomplete: failure !== null };
}

export function createLlamaExtractor(url: string): TaskExtractor {
  const baseUrl = url.replace(/\/+$/, "");
  return {
    async extract(input, signal) {
      const { tasks, incomplete } = await extractTasks(baseUrl, input, signal);
      return {
        incomplete,
        tasks: tasks.map((task) => ({
          ...task,
          due_date:
            task.due_date &&
            (offsetDueDate(task.evidence, input.meetingDate) ?? task.due_date),
        })),
      };
    },
  };
}
