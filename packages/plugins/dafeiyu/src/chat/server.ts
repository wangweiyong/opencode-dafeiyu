import { spawn } from "node:child_process"
import { createInterface } from "node:readline"

export function startServer(executable: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(executable, [...args, "serve", "--stdio", "--hostname", "127.0.0.1", "--port", "0"], {
    cwd,
    env,
    windowsHide: true,
    stdio: ["pipe", "pipe", "ignore"],
  })
  const exited = new Promise<void>((resolve) => child.once("close", () => resolve()))
  const ready = new Promise<string>((resolve, reject) => {
    const output = createInterface({ input: child.stdout })
    const timer = setTimeout(() => reject(new Error("Pet server startup timed out")), 30000)
    output.once("line", () => clearTimeout(timer))
    output.once("close", () => clearTimeout(timer))
    child.once("error", reject)
    output.once("line", resolve)
    output.once("close", () => reject(new Error("Pet server closed before startup")))
  })
  return {
    ready,
    exited,
    async close() {
      // The CLI's stdio lease ends on EOF. Give it time to release its files before removing the workspace.
      child.stdin.end()
      const timer = setTimeout(() => child.kill("SIGKILL"), 1500)
      await exited
      clearTimeout(timer)
    },
  }
}
