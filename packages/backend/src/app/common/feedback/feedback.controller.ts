import {
    Controller,
    Post,
    Body,
    UseGuards,
    UseInterceptors,
    UploadedFiles,
    Request,
    Get,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt.auth.guard";
import { FileFieldsInterceptor } from "@nest-lab/fastify-multer";
import { FeedbackService } from "./feedback.service";
import { CreateFeedbackDto } from "./dto/create.feedback.dto";
import { FilesService } from "../files/files.service";

@ApiTags("feedback")
@Controller({ path: "feedback", version: "1" })
export class FeedbackController {
    constructor(
        private readonly feedbackService: FeedbackService,
        private readonly filesService: FilesService
    ) {}

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @UseInterceptors(FileFieldsInterceptor([{ name: "attachments", maxCount: 5 }]))
    @Post()
    async create(@Body() body: CreateFeedbackDto, @Request() req, @UploadedFiles() files) {
        // If attachments provided, upload them and collect file ids
        const user = req.user;

        const uploaded = [];
        if (files && files.attachments) {
            for (const f of files.attachments) {
                const file = await this.filesService.uploadFile({ file: f, createdBy: user });
                // store useful metadata for email attachments
                uploaded.push({ id: file.id, url: file.url, name: file.name });
            }
        }

        body.attachments = uploaded;

        return this.feedbackService.create(body, user);
    }

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Get()
    async list() {
        return this.feedbackService.findAll();
    }
}



