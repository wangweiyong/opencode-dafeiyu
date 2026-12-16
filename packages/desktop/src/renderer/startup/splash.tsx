import { Wordmark } from "@opencode/ui/wordmark"
import type { Platform } from "@opencode/app/desktop"
import { createSignal, onCleanup, onMount, Show } from "solid-js"
import whale from "../../../../plugins/ember-whale/src/whale.svg?url"
import appIcon from "../../../icons/dafeiyu.png"
import "./splash.css"

export function LoadingSplash(props: {
  allowArt: boolean
  onArtStart: () => void
  deep: boolean
  firstLaunch: boolean
  platform: Platform
  drawingPaused: boolean
  onDrawStart: () => void
  onDrawEnd: () => void
}) {
  const [art, setArt] = createSignal<string>()

  onMount(() => {
    if (!props.allowArt) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")

    if (motion.matches) return

    const key = "opencode.desktop.startup-art"
    let timer: number | undefined
    const finish = () => props.onDrawEnd()

    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !art()) return

      event.preventDefault()
      event.stopPropagation()
      finish()
    }

    const play = () => {
      const cached = localStorage.getItem(key)

      // The local desktop can finish startup before the plugin has supplied its first image.
      const image = cached?.startsWith("data:image/svg+xml;charset=utf-8,")
        ? cached
        : import.meta.env.VITE_OPENCODE_CHANNEL === "local"
          ? whale
          : undefined

      if (!image) return

      window.removeEventListener(key, play)
      props.onArtStart()
      setArt(image)
      timer = window.setTimeout(finish, 21000)
      window.addEventListener("keydown", escape, true)
      motion.addEventListener("change", finish)
    }

    // Consume the previous launch's image once. An installed plugin refreshes it on activation.
    play()

    if (art()) localStorage.removeItem(key)

    if (!art()) window.addEventListener(key, play)

    onCleanup(() => {
      clearTimeout(timer)
      window.removeEventListener(key, play)
      window.removeEventListener("keydown", escape, true)
      motion.removeEventListener("change", finish)
    })
  })
  onMount(() => {
    if (!props.drawingPaused) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")

    const start = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return
      props.onDrawStart()

      if (motion.matches) props.onDrawEnd()
    }

    window.addEventListener("focus", start)
    document.addEventListener("visibilitychange", start)
    motion.addEventListener("change", start)
    start()
    onCleanup(() => {
      window.removeEventListener("focus", start)
      document.removeEventListener("visibilitychange", start)
      motion.removeEventListener("change", start)
    })
  })

  const titlebarHeight = () => {
    const zoom = props.platform.webviewZoom?.() ?? 1

    if (props.platform.os === "macos") return `max(36px, ${36 / zoom}px)`

    if (props.platform.os === "windows")
      return `max(36px, env(titlebar-area-height, ${44 / Math.min(Math.max(zoom, 0.25), 1)}px))`

    return "36px"
  }

  return (
    <Show
      when={props.firstLaunch}
      fallback={
        <div
          data-component="startup-splash"
          class="h-dvh w-screen flex flex-col items-center justify-center"
          classList={{
            "bg-v2-background-bg-deep": props.deep,
            "bg-v2-background-bg-base": !props.deep,
          }}
        >
          <Show when={art()} fallback={<img src={appIcon} alt="" class="size-16 object-contain" />}>
            {(image) => (
              <img
                src={image()}
                alt=""
                class="size-full object-contain"
                draggable={false}
                data-component="startup-art"
                onPointerDown={props.onDrawEnd}
                onError={() => {
                  setArt(undefined)
                  props.onDrawEnd()
                }}
              />
            )}
          </Show>
        </div>
      }
    >
      <div
        data-component="first-launch-splash"
        data-drawing={props.drawingPaused ? "pending" : "running"}
        aria-hidden="true"
        class="h-dvh w-screen bg-v2-background-bg-base"
        style={{
          // Match the default session's titlebar, panel insets, and wordmark position.
          "padding-block-start": `calc(${titlebarHeight()} + ${props.platform.os === "windows" ? 1 : 8}px)`,
          "padding-block-end": "8px",
          "padding-inline": "32px",
        }}
        onAnimationEnd={(event) => {
          if (event.animationName === "first-launch-wordmark-draw") props.onDrawEnd()
        }}
      >
        <div class="relative size-full">
          <div class="absolute inset-x-0 top-[25.375%]">
            <div class="mx-auto w-full max-w-[720px]">
              <Wordmark
                outline
                fade={false}
                muted={false}
                class="mx-auto block h-auto w-4/5 text-v2-icon-icon-faint opacity-50"
              />
            </div>
          </div>
        </div>
      </div>
    </Show>
  )
}
