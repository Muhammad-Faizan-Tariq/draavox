import { IsArray, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { CreateCardDto } from "./create.card.dto";

export class CreateBulkCardsDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateCardDto)
    cards: CreateCardDto[];
}
