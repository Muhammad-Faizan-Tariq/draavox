import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FieldsController } from "./fields.controller";
import { FieldsService } from "./fields.service";
import { Field } from "./field.entity";
import { AuthModule } from "../auth/auth.module";
import { Workspace } from "../workspaces/workspace.entity";

@Module({
    imports: [TypeOrmModule.forFeature([Field, Workspace]), AuthModule],
    controllers: [FieldsController],
    providers: [FieldsService],
    exports: [FieldsService],
})
export class FieldsModule {}
