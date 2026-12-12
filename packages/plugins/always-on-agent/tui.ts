import type { Plugin } from "@opencode/plugin/tui"

export default {
  id: "always-on-agent",
  setup(ctx) {
    return ctx.data.on("form.created", ({ data: { form } }) => {
      if (form.metadata?.source !== "always-on-agent") return
      const route = ctx.ui.router.current()
      // The active session already shows the native question card. Elsewhere a toast links back to it.
      if (route.type === "session" && ctx.data.session.root(route.sessionID) === ctx.data.session.root(form.sessionID))
        return
      ctx.ui.toast.show({
        sessionID: form.sessionID,
        title: form.title,
        message: form.fields[0]?.description ?? "",
        variant: "info",
      })
    })
  },
} satisfies Plugin.Definition
