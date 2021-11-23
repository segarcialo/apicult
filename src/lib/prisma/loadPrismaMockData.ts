import { basename } from "path";
import { first, isEmpty, every, includes, isFunction, uniq } from "lodash";
import getFilesOfType from "../utils/getFilesOfType";

import type { Persimon, PersimonContext } from "../../classes/Persimon";

interface PendingMock {
  name: string;
  after?: string[];
  mockFn(context: PersimonContext): void;
}

let visited: string[] = [];
const pending: PendingMock[] = [];
const MAX_ITERATIONS = 20;

const iterateMockFunctions = async (persimon: Persimon, files: string[]) => {
  for (let i = 0; i < files.length; i++) {
    const path = files[i];

    const filename = basename(path);
    const name = first(filename.split("."));

    if (includes(visited, name)) {
      continue;
    }

    try {
      const mock = require(path);
      const mockFn = mock?.default;
      const after = mock?.after || [];

      if (!isFunction(mockFn)) {
        continue;
      }

      const allVisited =
        isEmpty(after) || every(after, (item) => includes(visited, item));

      if (!allVisited) {
        pending.push({
          name,
          mockFn,
          after,
        });

        continue;
      }

      await mockFn(persimon.context).catch(console.error);

      visited = uniq([...visited, name]);
    } catch (e) {
      // TODO Error
      console.error(`ERROR EN ${filename}`);
      console.error(e);
    }
  }
};

export default async (persimon: Persimon) => {
  const files: string[] = getFilesOfType([persimon.src], "mock", false);

  let iteration = 0;

  if (isEmpty(files)) {
    return;
  }

  while ((!isEmpty(pending) && iteration < MAX_ITERATIONS) || iteration === 0) {
    await iterateMockFunctions(persimon, files);
    iteration++;
  }
};
