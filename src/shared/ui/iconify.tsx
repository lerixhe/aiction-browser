import { memo } from "react"
import { Icon, addCollection } from "@iconify/react"
import type { CSSProperties } from "react"
import { BUNDLED_TABLER_ICONS } from "./bundled-icons"
import { loadAndRegisterUserIcons } from "@/shared/storage"

// Load built-in icons at module init (instant, no network)
addCollection(BUNDLED_TABLER_ICONS)

// Lazy load user icons on first render
let userIconsLoaded = false
let userIconsPromise: Promise<void> | null = null

async function ensureUserIcons() {
  if (userIconsLoaded) return
  if (userIconsPromise) {
    await userIconsPromise
    return
  }
  userIconsPromise = loadAndRegisterUserIcons().then(() => {
    userIconsLoaded = true
  })
  await userIconsPromise
}

const IconifyIcon = Icon as React.ComponentType<{
  icon: string
  width?: number | string
  height?: number | string
  style?: CSSProperties
  color?: string
  className?: string
}>

export function NavIcon({ icon, size, color }: { icon: string; size: number; color: string }) {
  // Trigger lazy load on first render
  if (!userIconsLoaded) {
    ensureUserIcons()
  }
  return <IconifyIcon icon={icon} width={size} height={size} style={{ color }} />
}

/**
 * memo 很重要：@iconify/react 每次重渲染都会替换内部的 <path> 节点。
 * 工具条按钮在 mousedown 时会切「按下态」触发重渲染；如果图标跟着重渲染，
 * mousedown 落点指向的旧 <path> 被移除 → mouseup 落在新节点上 → 浏览器不派发 click，
 * 表现就是「点图标没反应，得点好几次」。按钮颜色改由父级 CSS color + currentColor 传递，
 * 图标 props 保持稳定，mousedown 重渲染时跳过图标子树。
 */
export const ActionIcon = memo(function ActionIcon({
  icon,
  size,
  color
}: {
  icon: string
  size: number
  color: string
}) {
  // Trigger lazy load on first render
  if (!userIconsLoaded) {
    ensureUserIcons()
  }
  return <IconifyIcon icon={icon} width={size} height={size} style={{ color }} />
})
