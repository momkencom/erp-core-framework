import { ArrayMaxSize, ArrayUnique, IsArray, IsString, MaxLength } from "class-validator";

export class ReplaceMembershipBranchesDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  branchIds!: string[];
}
