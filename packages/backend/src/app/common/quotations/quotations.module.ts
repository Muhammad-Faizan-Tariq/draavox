import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Quotation, QuotationItem } from "./quotation.entity";
import { Proforma, ProformaItem } from "./proforma.entity";
import { QuotationsService } from "./quotations.service";
import { QuotationsController } from "./quotations.controller";
import { FilesModule } from "../files/files.module";
import { QuotationPdfService } from "./services/quotation.pdf.service";
import { AuthModule } from "../auth/auth.module";
import { MailerModule } from "../mailer/mailer.module";

@Module({
    imports: [
        TypeOrmModule.forFeature([Quotation, QuotationItem, Proforma, ProformaItem]),
        forwardRef(() => AuthModule),
        FilesModule,
        MailerModule,
    ],
    controllers: [QuotationsController],
    providers: [QuotationsService, QuotationPdfService],
    exports: [QuotationsService],
})
export class QuotationsModule {}
