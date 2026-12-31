import commands from "../shared/katex-commands.json";

const allowedCommands = new Set(commands);

export function validMath(value: string): boolean {
  if (!value.trim() || value.length > 500 || value.endsWith("\\") || /[$<>%]/.test(value)) return false;
  return [...value.matchAll(/\\([a-zA-Z]+|.)/g)].every(([, name]) => allowedCommands.has(name));
}
