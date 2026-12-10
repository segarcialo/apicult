import { User } from "@/api/models/User.model";
import { SessionObject } from "@/api/structs/SessionObject.struct";

export default function getSessionObject(user: User) {
  return {
    user: {
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      zones: user.zones,
    },
    metadata: {
      version: "0.0.0",
      environment: process.env.NODE_ENV,
    },
  } as SessionObject;
}
