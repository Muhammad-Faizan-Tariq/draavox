import { Body, Controller, Param, Post, Res, UseGuards } from "@nestjs/common";
import { AuthService, RegisterResponse } from "./services/auth.service";
import { LocalAuthGuard } from "./guards/local.auth.guard";
import { JwtAuthGuard } from "./guards/jwt.auth.guard";
import { CreateUserDto } from "../users/dto/create.user.dto";
import { ApiBody, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "./decorators/current.user.decorator";
import { User } from "../users/user.entity";
import { MailerService } from "../mailer/mailer.service";

@ApiTags("auth")
@Controller({
    path: "auth",
    version: "1",
})
export class AuthController {
    constructor(private authService: AuthService) {}

    /**
     * Logs the user in with email and password
     */
    @UseGuards(LocalAuthGuard)
    @ApiBody({
        schema: {
            properties: {
                email: {
                    type: "string",
                },
                password: {
                    type: "string",
                },
            },
        },
    })
    @Post("login")
    async login(@CurrentUser() user): Promise<LoginResponse> {
        const accessToken = await this.authService.login({
            user,
        });
        return { accessToken };
    }

    @Post("register")
    async register(
        @Body() createUserDto: CreateUserDto,
        @Res({ passthrough: true }) res
    ): Promise<RegisterResponse> {
        const response = await this.authService.register(createUserDto);

        if (response["error"]) {
            res.status(200);
        }

        return response;
    }

    @Post("verify-email")
    async verifyEmail(
        @Body()
        body: {
            email: string;
            code: string;
        },
        @Res({ passthrough: true }) res
    ): Promise<RegisterResponse> {
        try {
            const response = await this.authService.verifyEmail(body);
            return response;
        } catch (e: any) {
            res.status(401);
            return e?.response || { error: "INVALID_VERIFICATION_CODE" };
        }
    }

    @Post("resend-code")
    async resendCode(
        @Body()
        body: {
            email: string;
        }
    ): Promise<{ ok: true }> {
        await this.authService.resendVerificationCode(body);
        return { ok: true };
    }

    @Post("forgot-password")
    async forgotPassword(
        @Body()
        body: {
            email: string;
        },
        @Res({ passthrough: true }) res
    ): Promise<{ ok: true } | { error: string }> {
        try {
            await this.authService.forgotPassword(body);
            return { ok: true };
        } catch (e: any) {
            if (e.message === "USER_NOT_FOUND") {
                res.status(404);
                return { error: "USER_NOT_FOUND" };
            }
            throw e;
        }
    }

    @Post("reset-password")
    async resetPassword(
        @Body()
        body: {
            email: string;
            code: string;
            newPassword: string;
        },
        @Res({ passthrough: true }) res
    ): Promise<{ ok: true }> {
        try {
            await this.authService.resetPassword(body);
            return { ok: true };
        } catch (e: any) {
            res.status(400);
            return e?.response || { error: "INVALID_RESET_CODE" };
        }
    }

    @Post("invite/:inviteCode")
    async registerWithInvite(
        @Body() createUserDto: CreateUserDto,
        @Res({ passthrough: true }) res
    ): Promise<RegisterResponse> {
        const response = await this.authService.registerWithInvite(
            createUserDto
        );

        if (response["error"]) {
            res.status(200);
        }

        return response;
    }

    @UseGuards(JwtAuthGuard)
    @Post("invite/:inviteCode/join")
    async joinInvitation(
        @Param("inviteCode") inviteCode: string,
        @CurrentUser() user: User,
        @Res({ passthrough: true }) res
    ): Promise<RegisterResponse> {
        const response = await this.authService.joinInvitation({
            inviteCode,
            userId: user.id,
        });

        if (response["error"]) {
            res.status(200);
        }

        return response;
    }
}

type LoginResponse = {
    accessToken: string;
};
