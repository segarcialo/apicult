import { existsSync, readFileSync } from "fs";
import { createHash } from "node:crypto";

export function hashMd5(plain: string) {
  return createHash("md5").update(plain).digest("hex");
}

export function hashFile(file: string) {
  if (!existsSync(file)) {
    return "";
  }

  const content = readFileSync(file);

  return hashMd5(content.toString());
}
