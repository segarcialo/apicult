import type { PrismaClient } from "@prisma/client";

interface MockDataParams {
  model: string;
  prisma: PrismaClient;
}

export class MockData {
  model: string;
  prisma: PrismaClient;

  constructor(params: MockDataParams) {
    this.prisma = params.prisma;
    this.model = params.model;
  }

  save() {}
}
