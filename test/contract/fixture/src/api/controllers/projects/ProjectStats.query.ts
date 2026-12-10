import { Query } from "apicult";

export interface ProjectStatsArgs {
  status?: string;
  from?: Date;
}

export interface ProjectStatsOutput {
  total: number;
  ratio: number;
  generatedAt: Date;
  details: Record<string, any>;
}

export default new Query<ProjectStatsArgs, ProjectStatsOutput>({
  name: "projectStats",

  description: "Estadísticas de proyectos (controlador de prueba)",

  policies: ["isAuthenticated"],

  args: {
    status: { type: "string", required: false },
    from: { type: "datetime", required: false },
  },

  output: {
    total: { type: "integer" },
    ratio: { type: "float" },
    generatedAt: { type: "datetime" },
    details: { type: "json" },
  },

  async resolve(args, context) {
    const total = await context.db.project.count();

    return { total, ratio: 0, generatedAt: new Date(), details: {} };
  },
});
