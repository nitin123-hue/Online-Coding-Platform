import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";
import { readFileSync } from "node:fs";
const { code, inputs } = JSON.parse(readFileSync(0, "utf8"));
const engine = await getQuickJS();
function run(input) {
  const vm = engine.newContext();
  vm.runtime.setMemoryLimit(16 * 1024 * 1024);
  vm.runtime.setMaxStackSize(512 * 1024);
  vm.runtime.setInterruptHandler(
    shouldInterruptAfterDeadline(Date.now() + 700),
  );
  try {
    const result = vm.evalCode(
      code + "\n;solve(" + JSON.stringify(input) + ")",
    );
    if (result.error) {
      const error = vm.dump(result.error);
      result.error.dispose();
      return {
        error: String(error?.message || error || "Execution failed").slice(
          0,
          400,
        ),
      };
    }
    const value = result.value;
    const type = vm.typeof(value);
    const output =
      type === "string"
        ? vm.getString(value)
        : type === "number"
          ? String(vm.getNumber(value))
          : null;
    value.dispose();
    if (output === null)
      return { error: "Return a string or number from solve(input)." };
    if (output.length > 2000000) return { error: "Output limit exceeded." };
    return { output };
  } finally {
    vm.dispose();
  }
}
process.stdout.write(JSON.stringify(inputs.map(run)));
