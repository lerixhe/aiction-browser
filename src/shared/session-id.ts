/**
 * 对话级会话 ID（官方链路的 `X-AIction-Session-Id`，见私有后端契约 §1.3 / §6.1）。
 *
 * 口径：**一个对话生成一次，该对话的每一轮都复用同一个值**。
 * 上游按这个值复用 prompt cache，每请求换新值等于把缓存彻底关掉（长对话越聊越贵、越慢）。
 * 它不是凭据：不落库、不进埋点、不含用户信息，只要求 1..256 个可打印 ASCII——UUID 正好合规。
 *
 * 只在内容脚本的会话实例里生成（`useChatState`），随消息负载一起交给 background；
 * 服务端在缺省时还有一层按主体的兜底，所以老 content script + 新 background 的滚动升级期也不会失败。
 */
export function newChatSessionId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    // 极老环境没有 randomUUID（与 `auth/billing.ts` 的幂等键同一套兜底）。
    // 这里不是安全凭据，但也不能用 Math.random 拼：两次请求撞上同一个值会把两段对话的缓存混在一起。
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  }
}
