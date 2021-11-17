import { execSync } from "child_process";

export default function (command: string, verbose: boolean = false) {
  return execSync(command, verbose ? { stdio: "inherit" } : {});
}
