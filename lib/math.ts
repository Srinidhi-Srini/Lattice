const allowedCommands = new Set(["frac", "langle", "lvert", "operatorname", "rangle", "rvert", "left", "right", "mathrm", "rho", "sigma", "phi", "theta", "circ"]);

export function validMath(value: string): boolean {
  if (!value.trim() || value.length > 500 || /[$<>%]/.test(value)) return false;
  const commands = value.matchAll(/\\([a-zA-Z]+|.)/g);
  return [...commands].every(([, name]) => name === "!" || allowedCommands.has(name));
}
