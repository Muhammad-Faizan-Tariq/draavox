import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Delete,
    Query,
    UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { QuotationsService } from "./quotations.service";
import { JwtAuthGuard } from "../auth/guards/jwt.auth.guard";
import { CurrentUser } from "../auth/decorators/current.user.decorator";
import { User } from "../users/user.entity";
import { QuotationStatus } from "./quotation.entity";

@ApiTags("quotations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({
    path: "quotations",
    version: "1",
})
export class QuotationsController {
    constructor(private readonly quotationsService: QuotationsService) {}

    @Post()
    createDraft(
        @CurrentUser() user: User,
        @Body()
        body: {
            workspaceId: number;
            data?: any;
        }
    ) {
        return this.quotationsService.createDraft({
            workspaceId: body.workspaceId,
            createdBy: user,
            data: body.data,
        });
    }

    @Patch(":id")
    updateDraft(@Param("id") id: number, @Body() body: { data: any }) {
        return this.quotationsService.updateDraft(id, body.data);
    }

    // Repurpose send endpoint as "generate pdf snapshot" without locking
    @Post(":id/preview")
    preview(@Param("id") id: number, @CurrentUser() user: User) {
        return this.quotationsService.preview(id, user);
    }

    @Post(":id/revise")
    revise(@Param("id") id: number, @CurrentUser() user: User) {
        return this.quotationsService.revise(id, user);
    }

    @Get()
    list(
        @Query("workspaceId") workspaceId: number,
        @Query("q") keyword?: string,
        @Query("limit") limit?: number,
        @Query("offset") offset?: number
    ) {
        return this.quotationsService.list({
            workspaceId,
            keyword,
            limit,
            offset,
        });
    }

    @Get(":id")
    get(@Param("id") id: number) {
        return this.quotationsService.findOne(id);
    }

    @Delete()
    deleteMany(@Body() body: { ids: number[] }) {
        return this.quotationsService.deleteMany(body.ids || []);
    }

    @Post(":id/send-email")
    sendEmail(
        @Param("id") id: number,
        @CurrentUser() user: User,
        @Body() body: { customerEmail: string }
    ) {
        return this.quotationsService.sendEmail(id, user, body.customerEmail);
    }

    @Post(":id/generate-proforma")
    generateProforma(@Param("id") id: number, @CurrentUser() user: User) {
        return this.quotationsService.generateProformaFromQuotation(id, user);
    }

    @Post(":id/preview-proforma")
    previewProforma(@Param("id") id: number, @CurrentUser() user: User) {
        return this.quotationsService.previewProforma(id, user);
    }

    @Post(":id/send-proforma")
    sendProforma(
        @Param("id") id: number,
        @CurrentUser() user: User,
        @Body() body: { customerEmail: string }
    ) {
        return this.quotationsService.sendProforma(id, user, body.customerEmail);
    }

    @Get(":id/proformas")
    getProformasForQuotation(@Param("id") id: number) {
        return this.quotationsService.listProformasForQuotation(id);
    }
}
