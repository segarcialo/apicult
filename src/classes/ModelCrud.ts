import { each, map, flatten, merge, reduce } from "lodash";
import { allow } from "graphql-shield";
import type { Persimon } from "./Persimon";
import { PersimonModel } from "./Model";
import {
  PersimonModelBlueprint,
  PersimonModelBlueprintType,
} from "./ModelBlueprint";
import {
  PersimonPolicy,
  PersimonPolicyList,
  PersimonPolicyNamesList,
} from "./Policy";

export type PersimonModelCrudAction = "create" | "read" | "update" | "delete";

const blueprintMap: Record<
  PersimonModelCrudAction,
  PersimonModelBlueprintType[]
> = {
  create: ["createOne", "createMany"],
  read: ["findOne", "findMany", "count", "distinct"],
  update: ["updateOne"],
  delete: ["deleteOne"],
};

export interface PersimonModelCrudParams {
  model: PersimonModel;
  type: PersimonModelCrudAction;
  policies: PersimonPolicyNamesList;
}

export class PersimonModelCrud {
  params: PersimonModelCrudParams;
  model: PersimonModel;
  type: PersimonModelCrudAction;
  blueprints: PersimonModelBlueprint[] = [];
  policies: PersimonPolicyList;

  constructor(params: PersimonModelCrudParams) {
    this.params = params;
    this.model = params.model;
    this.type = params.type;
  }

  hydrate(persimon: Persimon) {
    this.policies = PersimonPolicy.hydratePolicies(
      persimon,
      this.params.policies
    );

    if (this.policies) {
      this.blueprints = map(
        blueprintMap[this.type],
        (type) =>
          new PersimonModelBlueprint({
            model: this.model,
            policies: this.policies,
            type,
          })
      );
    }

    each(this.blueprints, (blueprint) => {
      blueprint.hydrate(persimon);
    });
  }

  getNexusTypeDefs() {
    return flatten(map(this.blueprints, (b) => b.getNexusTypeDefs()));
  }

  getShieldRules() {
    return reduce(
      this.blueprints,
      (memo, b) => merge(memo, b.getShieldRules()),
      {
        [PersimonModelBlueprint.countOutputTypeName]: allow,
      }
    );
  }
}
