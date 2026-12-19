import { IsBoolean, IsOptional, IsString, Length, MaxLength } from "class-validator";

export class CreateGroupDto {
  @IsString() @Length(1, 64) code!: string;
  @IsString() @Length(1, 128) name!: string;
  @IsOptional() @IsString() @MaxLength(512) description?: string;
}
export class UpdateGroupDto {
  @IsOptional() @IsString() @Length(1, 128) name?: string;
  @IsOptional() @IsString() @MaxLength(512) description?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class CreateRoleDto {
  @IsString() @Length(1, 64) code!: string;
  @IsString() @Length(1, 128) name!: string;
  @IsOptional() @IsString() @MaxLength(512) description?: string;
}
export class UpdateRoleDto {
  @IsOptional() @IsString() @Length(1, 128) name?: string;
  @IsOptional() @IsString() @MaxLength(512) description?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
