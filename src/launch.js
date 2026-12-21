import { spawn } from 'node:child_process'

/** Runs Claude Code in this terminal and resolves with its exit code. */
export function launch(args, { cwd, env }) {
  const isWindows = process.platform === 'win32'
  // On Windows `claude` may be a .cmd, which only a shell runs, and a shell reads these characters its own way.
  const unsafe = isWindows && args.find(arg => /["%\r\n]/.test(arg))
  if (unsafe) throw new Error(`Argument refusé, un guillemet ou un % ne passe pas ici : ${unsafe}`)
  const options = { cwd, env: { ...process.env, ...env }, stdio: 'inherit' }
  const child = isWindows ? spawn(`claude ${args.map(arg => `"${arg}"`).join(' ')}`, { ...options, shell: true }) : spawn('claude', args, options)
  // Ctrl+C is for Claude Code, which stops itself.
  const ignore = () => {}
  process.on('SIGINT', ignore)

  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('exit', code => {
      process.off('SIGINT', ignore)
      resolve(code ?? 1)
    })
  })
}
