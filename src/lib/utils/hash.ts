import { existsSync, readFileSync } from "fs";
import md5 from "md5";

export function hashFile(file: string) {
  if (!existsSync(file)) {
    return "";
  }

  const content = readFileSync(file);

  return md5(content);
}
