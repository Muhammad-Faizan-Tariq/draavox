import { Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { UsersService } from "../../users/users.service";
import { JwtService } from "@nestjs/jwt";
import { User } from "../../users/user.entity";
import bcrypt from "bcrypt";
import { CreateUserDto } from "../../users/dto/create.user.dto";
import { ProjectsService } from "../../projects/projects.service";
import { CreateProjectDto } from "../../projects/dto/create.project.dto";
import { Project } from "../../projects/project.entity";
import { ProjectUsersService } from "../../projects/project-users/project.users.service";
import { ClsService } from "nestjs-cls";
import { NotificationPreferenceService } from "../../notifications/notification-preference/notification.preference.service";
import { NotificationChannel } from "@tillywork/shared";
import { MailerService } from "../../mailer/mailer.service";
import { In } from "typeorm";

export type RegisterResponse =
    | (User & {
          accessToken: string;
      })
    | {
          error: "EMAIL_EXISTS" | "INVALID_INVITE_CODE";
      }
    | {
          verificationRequired: true;
          email: string;
      };

@Injectable()
export class AuthService {
    private readonly logger = new Logger("AuthService");

    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
        private projectsService: ProjectsService,
        private projectUsersService: ProjectUsersService,
        private clsService: ClsService,
        private notificationPreferenceService: NotificationPreferenceService,
        private mailerService: MailerService
    ) {}

    async login({ user }: { user: User }): Promise<string> {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password, ...userWithoutPassword } = user;

        const payload = {
            ...userWithoutPassword,
            sub: user.id,
        };
        return this.jwtService.sign(payload);
    }

    async validatePassword(
        password: string,
        savedPassword: string
    ): Promise<boolean> {
        return bcrypt.compare(password, savedPassword);
    }

    async validateUser(
        email: string,
        password: string
    ): Promise<{ user: Omit<User, "password">; project: Project } | null> {
        try {
            const user = await this.usersService.findOneByEmailWithPassword(
                email
            );

            if (!user) {
                return null;
            }

            const isPasswordValid = await this.validatePassword(
                password,
                user.password
            );

            if (!isPasswordValid) {
                return null;
            }

            // Block login if user email is not verified
            if (!user.isEmailVerified) {
                throw new UnauthorizedException("EMAIL_NOT_VERIFIED");
            }

            this.clsService.setIfUndefined("user", user);
            const project = await this.projectsService.findOneBy({
                where: {
                    users: {
                        user: {
                            id: user.id,
                        },
                    },
                },
            });

            return { user, project };
        } catch (error) {
            this.logger.error(error);
            return null;
        }
    }

    async register(createUserDto: CreateUserDto): Promise<RegisterResponse> {
        const emailCheck = await this.usersService.findOneByEmail(
            createUserDto.email
        );

        if (emailCheck) {
            return {
                error: "EMAIL_EXISTS",
            };
        }

        const createdUser = await this.usersService.create(createUserDto);
        await this.generateAndSendVerificationCode(createdUser);

        return { verificationRequired: true, email: createdUser.email };
    }

    async registerWithInvite(
        createUserDto: CreateUserDto
    ): Promise<RegisterResponse> {
        const project = await this.projectsService.findOneByInviteCode(
            createUserDto.inviteCode
        );

        if (!project) {
            return {
                error: "INVALID_INVITE_CODE",
            };
        }

        const emailCheck = await this.usersService.findOneByEmail(
            createUserDto.email
        );

        if (emailCheck) {
            return {
                error: "EMAIL_EXISTS",
            };
        }

        const createdUser = await this.usersService.create({
            ...createUserDto,
        });
        // store pending invite in onboarding to process after verification
        await this.usersService.update(createdUser.id, {
            onboarding: {
                ...(createdUser.onboarding || {}),
                pendingInviteCode: createUserDto.inviteCode,
            } as any,
        } as any);

        await this.generateAndSendVerificationCode(createdUser);

        return { verificationRequired: true, email: createdUser.email };
    }

    async joinInvitation({
        inviteCode,
        userId,
    }: {
        inviteCode: string;
        userId: number;
    }): Promise<RegisterResponse> {
        const project = await this.projectsService.findOneBy({
            where: { inviteCode },
        });

        if (!project) {
            return {
                error: "INVALID_INVITE_CODE",
            };
        }

        // Prevent the project owner from joining their own project via invite link
        if (project.ownerId === userId) {
            return {
                error: "INVALID_INVITE_CODE",
            };
        }

        const user = await this.usersService.findOne(userId);

        await this.projectUsersService.create({
            user,
            project,
            role: "admin",
        });

        const accessToken = await this.login({
            user: { ...user, project },
        });

        return { ...user, accessToken };
    }

    private async generateAndSendVerificationCode(user: User) {
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 1000 * 60 * 10); // 10 minutes

        await this.usersService.update(user.id, {
            emailVerificationCode: code,
            emailVerificationCodeExpiresAt: expiresAt,
        } as any);

        await this.mailerService.sendEmail({
            to: user.email,
            subject: "Verify your email",
            html: `
                <p>Hello ${user.firstName},</p>
                <p>Your verification code is <b>${code}</b>. It expires in 10 minutes.</p>
            `,
        });
    }

    async verifyEmail({
        email,
        code,
    }: {
        email: string;
        code: string;
    }): Promise<RegisterResponse> {
        const user = await this.usersService.findOneByEmail(email);
        if (!user) {
            return { error: "INVALID_INVITE_CODE" } as any; // reuse type, generic error
        }

        if (
            !user.emailVerificationCode ||
            !user.emailVerificationCodeExpiresAt ||
            user.emailVerificationCode !== code ||
            new Date(user.emailVerificationCodeExpiresAt) < new Date()
        ) {
            throw new UnauthorizedException("INVALID_VERIFICATION_CODE");
        }

        // Mark verified and clear code
        await this.usersService.update(user.id, {
            isEmailVerified: true,
            emailVerificationCode: null,
            emailVerificationCodeExpiresAt: null,
        } as any);

        // Setup defaults previously done at register time
        await this.notificationPreferenceService.upsert(user.id, {
            channel: NotificationChannel.IN_APP,
            enabled: true,
            config: {},
        });

        let project: Project | null = null;

        // If there is a pending invite, join that project; otherwise create default project
        const freshUser = await this.usersService.findOne(user.id);
        const pendingInviteCode = (freshUser.onboarding as any)
            ?.pendingInviteCode;
        if (pendingInviteCode) {
            project = await this.projectsService.findOneByInviteCode(
                pendingInviteCode
            );
            if (project) {
                await this.projectUsersService.create({
                    user: freshUser,
                    project,
                    role: "admin",
                });
            }
            // clear pending invite
            await this.usersService.update(user.id, {
                onboarding: {
                    ...(freshUser.onboarding || {}),
                    pendingInviteCode: undefined,
                } as any,
            } as any);
        }

        if (!project) {
            const projectDto: CreateProjectDto = {
                name: `${freshUser.firstName}'s Project`,
                ownerId: freshUser.id,
            };
            project = await this.projectsService.create({
                ...projectDto,
                users: [
                    {
                        user: freshUser,
                        role: "owner",
                        project: projectDto as Project,
                    },
                ],
            });
        }

        const accessToken = await this.login({
            user: { ...(freshUser as any), project },
        });

        return { ...(freshUser as any), accessToken };
    }

    async resendVerificationCode({ email }: { email: string }) {
        const user = await this.usersService.findOneByEmail(email);
        if (!user) {
            return; // silently ignore
        }
        if (user.isEmailVerified) {
            return;
        }
        await this.generateAndSendVerificationCode(user);
    }

    async forgotPassword({ email }: { email: string }) {
        const user = await this.usersService.findOneByEmail(email);
        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 1000 * 60 * 10); // 10 minutes

        await this.usersService.update(user.id, {
            passwordResetCode: code,
            passwordResetCodeExpiresAt: expiresAt,
        } as any);

        await this.mailerService.sendEmail({
            to: user.email,
            subject: "Reset your password",
            html: `
                <p>Hello ${user.firstName},</p>
                <p>Your password reset code is <b>${code}</b>. It expires in 10 minutes.</p>
                <p>If you didn't request a password reset, please ignore this email.</p>
            `,
        });
    }

    async resetPassword({
        email,
        code,
        newPassword,
    }: {
        email: string;
        code: string;
        newPassword: string;
    }) {
        const user = await this.usersService.findOneByEmail(email);
        if (!user) {
            throw new Error("User not found");
        }

        if (
            !user.passwordResetCode ||
            !user.passwordResetCodeExpiresAt ||
            user.passwordResetCode !== code ||
            new Date(user.passwordResetCodeExpiresAt) < new Date()
        ) {
            throw new Error("INVALID_RESET_CODE");
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Clear the reset code and update password
        await this.usersService.update(user.id, {
            password: hashedPassword,
            passwordResetCode: null,
            passwordResetCodeExpiresAt: null,
        } as any);
    }
}
