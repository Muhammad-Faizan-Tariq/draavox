import { IsEmail, IsNotEmpty, IsArray, IsOptional } from "class-validator";

export class CreateFeedbackDto {
    @IsNotEmpty()
    type: string;

    @IsNotEmpty()
    subject: string;

    @IsNotEmpty()
    description: string;

    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsOptional()
    @IsArray()
    attachments?: any[];
}



