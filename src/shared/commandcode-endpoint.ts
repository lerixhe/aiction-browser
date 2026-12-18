import type { ModelsDevData } from "./models-dev"
import type { ProviderConfig } from "./types"

/**
 * 识别「BYOK 但端点其实是 CommandCode 的 Provider API」。
 *
 * 为什么需要它：CommandCode 的 Provider API 自 2026-12-23 起要求每个对话请求带
 * `CommandCode-Session-Id`（私有协议头，不是行业标准）。官方链路经过我们自己的网关，
 * 那层已经处理；但用户自己填 CommandCode key 走 BYOK 时，请求由扩展直连上游，
 * 服务端兜底帮不上，只能由我们在这一层补。
 *
 * 判定口径只认**主机名**（`commandcode.ai` 及其子域），与 `resolveLanguageModel` 解析
 * base URL 的优先级保持一致（用户手填优先，其次 models.dev 的 `api`）：
 * - 不按 models.dev 的 provider id 判定，避免「用户手填了别的地址却被当成 CommandCode」；
 * - 已知边界：用户填的是自建反代（不是 `*.commandcode.ai`）时认不出来，仍会被上游 400。
 */
const COMMANDCODE_HOST = "commandcode.ai"

export function isCommandCodeEndpoint(provider: ProviderConfig, modelsDevData?: ModelsDevData): boolean {
  const baseURL =
    provider.apiBaseUrl?.trim() || (provider.modelsDevId ? modelsDevData?.[provider.modelsDevId]?.api : undefined)
  if (!baseURL) {
    return false
  }

  let host: string
  try {
    host = new URL(baseURL).hostname.toLowerCase()
  } catch {
    return false
  }

  return host === COMMANDCODE_HOST || host.endsWith(`.${COMMANDCODE_HOST}`)
}
