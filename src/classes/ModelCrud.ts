import { allow } from "graphql-shield";

import { Model } from "@/classes/Model";
import { ModelBlueprint, ModelBlueprintType } from "@/classes/ModelBlueprint";
import { Policy, PolicyList, PolicyNamesList } from "@/classes/Policy";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { flatten, merge } from "@/lib/utils/lodash";

import type { Apicult } from "@/classes/Apicult";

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

export type ModelCrudPolicies =
  | Record<ModelCrudAction, PolicyNamesList>
  | PolicyNamesList;

export class ModelCrud {
  params: ModelCrudParams;
  model: Model<any>;
  type: ModelCrudAction;
  blueprints: ModelBlueprint[] = [];
  policies: PolicyList;

  constructor(params: ModelCrudParams, model: Model<any>) {
    this.params = params;
    this.model = model;
    this.type = params.type;
  }

  hydrate(apicult: Apicult) {
    this.policies = Policy.hydratePolicies(apicult, this.params.policies);

    if (this.policies) {
      this.blueprints = blueprintMap[this.type].map(
        (type) =>
          new ModelBlueprint({
            model: this.model,
            policies: this.policies,
            type,
          })
      );
    }

    this.blueprints.forEach((blueprint) => {
      blueprint.hydrate(apicult);
    });
  }

  getNexusTypeDefs() {
    return flatten(this.blueprints.map((b) => b.getNexusTypeDefs()));
  }

  getShieldRules() {
    return this.blueprints.reduce(
      (memo, b) => merge(memo, b.getShieldRules()),
      {
        [ModelBlueprint.countOutputTypeName]: allow,
      }
    );
  }

  getRestEndpoints() {
    return flatten<RestEndpoint<any, any>>(
      this.blueprints.map((b) => b.getRestEndpoints())
    );
  }
}
