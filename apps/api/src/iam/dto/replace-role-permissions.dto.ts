import { ArrayMaxSize, ArrayUnique, IsArray, IsString, Length } from "class-validator";

export class ReplaceRolePermissionsDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @Length(1, 128, { each: true })
  permissionKeys!: string[];
}
