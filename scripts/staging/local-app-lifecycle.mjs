// Keep a failed build from starting a server with stale output.
export async function runLocalApp({ production, launch, setChild }) {
  async function run(command) {
    const child = launch(command);
    setChild(child);
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code) => resolve(code ?? 1));
    });
  }
  if (production) {
    const code = await run('build');
    if (code !== 0) return code;
  }
  return run(production ? 'start' : 'dev');
}
