import { MenubarItem, Plugin } from "@opencode/plugin/gui/main"
import { Style } from "@opencode/plugin/gui"
import { Effect } from "effect"
import { i18n } from "./i18n"
import projectAvatars from "./project-avatars.css?inline"

export default Plugin.define({
  os: ["windows", "macos", "linux"],
  i18n,
  setup(ctx) {
    ctx.add(Style, projectAvatars)
  },
  main(ctx) {
    let active: Promise<void> | undefined
    const show = () => {
      if (ctx.signal.aborted || active) return
      active = import("./pet").then(({ run }) => Effect.runPromise(run(ctx), { signal: ctx.signal }))
        .catch((error: unknown) => {
          if (!ctx.signal.aborted) ctx.log.write("error", "Dafeiyu failed", { error: String(error) })
        })
        .finally(() => { active = undefined })
    }
    ctx.onCleanup(() => active)
    ctx.add(MenubarItem, () => ({ menu: "window" as const, id: "show", label: ctx.t("show"), run: show }))
    show()
  },
})
