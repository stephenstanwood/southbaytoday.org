import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// Included Claude CLI usage must not inherit Console/cloud API authentication.
// The explicit API fallback retains the parent's credentials in its own process.
export function claudeSubscriptionEnvironment(source = process.env) {
  const { SBT_NEWSLETTER_CLAUDE_SUBSCRIPTION_FILE: subscriptionFile, ...env } = source;
  for (const key of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL",
    "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) delete env[key];

  // The Mini can point at its existing unattended login. Pass only its OAuth
  // token to Claude, leaving the parent and other processes' credentials alone.
  if (subscriptionFile && !env.CLAUDE_CODE_OAUTH_TOKEN) {
    try {
      const { CLAUDE_CODE_OAUTH_TOKEN: token } = parseEnv(readFileSync(subscriptionFile, "utf8"));
      if (token) env.CLAUDE_CODE_OAUTH_TOKEN = token;
    } catch {
      console.warn("newsletter: could not read the configured Claude subscription file");
    }
  }

  return env;
}

// The CLI prints auth and usage-limit errors on stdout, while stderr can hold
// only settings warnings. Lead with stdout so the real cause reaches the log.
export function claudeCliFailureDetail(stdout, stderr, limit = 500) {
  return [stdout, stderr]
    .map((text) => String(text || "").trim())
    .filter(Boolean)
    .join(" | ")
    .slice(0, limit);
}
