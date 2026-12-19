import { Injectable } from "@nestjs/common";
import { SequenceService as CoreSequenceService, type SequenceDefinition } from "@momken/sequences";

@Injectable()
export class EnterpriseSequenceService {
  constructor(private readonly sequences: CoreSequenceService) {}

  next(definition: SequenceDefinition): Promise<string> {
    return this.sequences.next(definition);
  }
}
