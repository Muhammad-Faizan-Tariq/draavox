import { IsOptional, IsString } from "class-validator";

export class UpdateListDto {
    @IsOptional()
    @IsString()
    icon?: string;

    @IsOptional()
    @IsString()
    iconColor?: string;

    @IsOptional()
    @IsString()
    name?: string;
}
