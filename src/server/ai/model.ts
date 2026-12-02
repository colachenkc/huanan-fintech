// LLM 供應商切換：開發時用 OpenAI，比賽時換成 AWS Bedrock，只要改環境變數
//   LLM_PROVIDER=openai   OPENAI_API_KEY=…  OPENAI_MODEL=gpt-5-mini
//   LLM_PROVIDER=bedrock  BEDROCK_MODEL=us.anthropic.claude-sonnet-5-5  AWS_REGION=us-east-1
//     本機：AWS_PROFILE=hackathon（aws configure 設定的 profile）
//     EC2：不用設定金鑰，自動使用主機的 IAM 角色
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { openai } from "@ai-sdk/openai";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import type { LanguageModel } from "ai";

export type ProviderName = "openai" | "bedrock";

export function providerName(): ProviderName {
  return process.env.LLM_PROVIDER === "bedrock" ? "bedrock" : "openai";
}

/** 有設定才會呼叫 LLM，否則走規則式的備援判斷 */
export function llmAvailable(): boolean {
  if (process.env.FRAUD_FORCE_HEURISTIC === "1") return false;
  // Bedrock 的認證由 AWS credential chain 決定（profile、環境變數或 EC2 角色），呼叫失敗時會自動改用備援
  if (providerName() === "bedrock") return true;
  return Boolean(process.env.OPENAI_API_KEY);
}

let bedrockProvider: ReturnType<typeof createAmazonBedrock> | null = null;
function bedrock() {
  // credential chain 會依序找：環境變數 → AWS_PROFILE → EC2/ECS 角色；臨時金鑰的 session token 也會正確帶入
  bedrockProvider ??= createAmazonBedrock({
    region: process.env.AWS_REGION ?? "us-east-1",
    credentialProvider: fromNodeProviderChain(),
  });
  return bedrockProvider;
}

export function chatModel(): { model: LanguageModel; id: string } {
  if (providerName() === "bedrock") {
    const id = process.env.BEDROCK_MODEL || "us.anthropic.claude-sonnet-5-5";
    return { model: bedrock()(id), id: `bedrock:${id}` };
  }
  const id = process.env.OPENAI_MODEL || "gpt-5-mini";
  return { model: openai(id), id: `openai:${id}` };
}
