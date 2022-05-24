const { writeFileSync } = require("fs");
const { resolve } = require("path");

const content = {
  type: "commonjs",
};

writeFileSync(
  resolve(__dirname, "../dist/package.json"),
  JSON.stringify(content)
);
