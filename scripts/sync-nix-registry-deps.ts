import { resolve } from "node:path";
import { syncRegistryNix } from "./nix-registry-deps";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) {
  throw new Error("Expected only optional --check");
}
const result = syncRegistryNix(
  resolve(import.meta.dirname, ".."),
  args[0] === "--check",
);
console.log(`Nix registry dependency data matches lock ${result.lockSha256}`);
