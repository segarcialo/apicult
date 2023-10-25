import { resolve } from "node:path";

export default {
  postgresql: resolve(__dirname, "postgresql.prisma"),
  mysql: resolve(__dirname, "mysql.prisma"),
  mongodb: resolve(__dirname, "mongodb.prisma"),
  sqlite: resolve(__dirname, "sqlite.prisma"),
  sqlserver: resolve(__dirname, "sqlserver.prisma"),
  cockroachdb: resolve(__dirname, "cockroachdb.prisma"),
};
