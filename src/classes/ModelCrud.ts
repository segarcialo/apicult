import { allow } from "graphql-shield";
import { each, flatten, map, merge, reduce } from "lodash";

import { Model } from "./Model";
import { ModelBlueprint, ModelBlueprintType } from "./ModelBlueprint";
import { Policy, PolicyList, PolicyNamesList } from "./Policy";

import type { Persimon } from "./Persimon";
export type ModelCrudAction = "create" | "read" | "update" | "delete";

const blueprintMap: Record<ModelCrudAction, ModelBlueprintType[]> = {
  create: ["createOne"],
  read: ["findOne", "findMany", "count", "distinct", "findFirst"],
  update: ["updateOne"],
  delete: ["deleteOne"],
};

export interface ModelCrudParams {
  type: ModelCrudAction;
  policies: PolicyNamesList;
}

export class ModelCrud {
  params: ModelCrudParams;
  model: Model;
  type: ModelCrudAction;
  blueprints: ModelBlueprint[] = [];
  policies: PolicyList;

  constructor(params: ModelCrudParams, model: Model) {
    this.params = params;
    this.model = model;
    this.type = params.type;
  }

  hydrate(persimon: Persimon) {
    this.policies = Policy.hydratePolicies(persimon, this.params.policies);

    if (this.policies) {
      this.blueprints = map(
        blueprintMap[this.type],
        (type) =>
          new ModelBlueprint({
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
        [ModelBlueprint.countOutputTypeName]: allow,
      }
    );
  }

  getRestEndpoints() {
    return flatten(map(this.blueprints, (b) => b.getRestEndpoints()));
  }
}
