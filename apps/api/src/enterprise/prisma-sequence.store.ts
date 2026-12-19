import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { SequenceAllocation, SequenceDefinition, SequenceStore } from "@momken/sequences";
import { PrismaService } from "../infrastructure/prisma.service";

@Injectable()
export class PrismaSequenceStore implements SequenceStore {
  constructor(private readonly prisma: PrismaService) {}

  async allocate(definition: Required<SequenceDefinition>): Promise<SequenceAllocation> {
    const rows = await this.prisma.$queryRaw<Array<{
      value: bigint;
      prefix: string;
      suffix: string;
      padding: number;
    }>>`
      INSERT INTO "CoreSequence"
        ("id", "scopeType", "scopeId", "code", "nextValue", "step", "prefix", "suffix", "padding", "createdAt", "updatedAt")
      VALUES
        (${randomUUID()}, ${definition.scopeType}::"CoreSequenceScope", ${definition.scopeId}, ${definition.code},
         ${definition.initialValue + definition.step}, ${definition.step}, ${definition.prefix}, ${definition.suffix},
         ${definition.padding}, NOW(), NOW())
      ON CONFLICT ("scopeType", "scopeId", "code")
      DO UPDATE SET
        "nextValue" = "CoreSequence"."nextValue" + "CoreSequence"."step",
        "updatedAt" = NOW()
      RETURNING
        ("nextValue" - "step") AS "value",
        "prefix",
        "suffix",
        "padding"
    `;
    const allocation = rows[0];
    if (!allocation) throw new Error("Atomic sequence allocation returned no row");
    return allocation;
  }
}
