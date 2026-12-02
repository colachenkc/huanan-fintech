// LLM 供應商切換：開發時用 OpenAI，比賽時換成 AWS Bedrock，只要改環境變數
//   LLM_PROVIDER=openai   OPENAI_API_KEY=…  OPENAI_MODEL=gpt-5-mini
//   LLM_PROVIDER=bedrock  AWS_REGION=…  (AWS_BEARER_TOKEN_BEDROCK 或 AWS_ACCESS_KEY_ID/SECRET)  BEDROCK_MODEL=…
import { bedrock } from "@ai-sdk/amazon-bedrock";
import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export type ProviderName = "openai" | "bedrock";

export function providerName(): ProviderName {
  return process.env.LLM_PROVIDER === "bedrock" ? "bedrock" : "openai";
}

/** 有設定金鑰才會呼叫 LLM，否則走規則式的備援判斷 */
export function llmAvailable(): boolean {
  if (process.env.FRAUD_FORCE_HEURISTIC === "1") return false;
  if (providerName() === "bedrock")
    return Boolean(process.env.AWS_BEARER_TOKEN_BEDROCK || process.env.AWS_ACCESS_KEY_ID || process.env.AWS_PROFILE);
  return Boolean(process.env.OPENAI_API_KEY);
}

export function chatModel(): { model: LanguageModel; id: string } {
  if (providerName() === "bedrock") {
    const id = process.env.BEDROCK_MODEL ?? "us.anthropic.claude-sonnet-4-5-20250929-v1:0";
    return { model: bedrock(id), id: `bedrock:${id}` };
  }
  const id = process.env.OPENAI_MODEL || "gpt-5-mini";
  return { model: openai(id), id: `openai:${id}` };
}
