import { RestEndpoint } from "apicult";

export default new RestEndpoint({
  name: "Greeting",

  // openApiTag: "Greeting",

  description: "Saluda",

  method: "post",

  // policies: ["isAuthenticated"],

  policies: true,

  url: "/greeting/{name}",

  args: {
    name: {
      type: "string",
    },
  },

  output: {
    greeting: {
      type: "string",
      example: "Hey, yo!",
    },
  },

  async resolve(args, context) {
    console.log(process.env.NODE_ENV);
    return { greeting: `Hello, ${args?.name}!` };
  },
});
