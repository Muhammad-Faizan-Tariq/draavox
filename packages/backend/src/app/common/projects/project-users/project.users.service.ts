import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, Repository } from "typeorm";
import { ProjectUser } from "./project.user.entity";
import { CreateProjectUserDto } from "./dto/create.project.user.dto";
import { UpdateProjectUserDto } from "./dto/update.project.user.dto";
import { AccessControlService } from "../../auth/services/access.control.service";
import { ClsService } from "nestjs-cls";
import { PermissionLevel } from "@tillywork/shared";

export type ProjectUserFindAllResult = {
    total: number;
    projects: ProjectUser[];
};

export type FindAllOptions = {
    projectId: number;
};

@Injectable()
export class ProjectUsersService {
    constructor(
        @InjectRepository(ProjectUser)
        private projectUsersRepository: Repository<ProjectUser>,
        private accessControlService: AccessControlService,
        private clsService: ClsService
    ) {}

    async findAll({ projectId }: FindAllOptions): Promise<ProjectUser[]> {
        const user = this.clsService.get("user");

        await this.accessControlService.authorize(
            user,
            "project",
            projectId,
            PermissionLevel.VIEWER
        );

        return this.projectUsersRepository.find({
            where: {
                project: {
                    id: projectId,
                },
            },
        });
    }

    async findOne(id: number): Promise<ProjectUser> {
        const projectUser = await this.projectUsersRepository.findOne({
            where: { id },
        });
        const user = this.clsService.get("user");

        if (!projectUser) {
            throw new NotFoundException(`ProjectUser with ID ${id} not found`);
        }

        await this.accessControlService.authorize(
            user,
            "project",
            projectUser.project.id,
            PermissionLevel.VIEWER
        );

        return projectUser;
    }

    async findOneBy({
        where,
    }: {
        where: FindOptionsWhere<ProjectUser>;
    }): Promise<ProjectUser> {
        return this.projectUsersRepository.findOne({ where });
    }

    async create(
        createProjectUserDto: CreateProjectUserDto
    ): Promise<ProjectUser> {
        // Prevent duplicate project membership records. If the user is already
        // a member of this project (any role), return the existing record.
        const existing = await this.projectUsersRepository.findOne({
            where: {
                project: {
                    id:
                        (createProjectUserDto.project as any)?.id ??
                        (createProjectUserDto.project as any),
                },
                user: {
                    id:
                        (createProjectUserDto.user as any)?.id ??
                        (createProjectUserDto.user as any),
                },
            },
        });

        if (existing) {
            return existing;
        }

        const projectUser =
            this.projectUsersRepository.create(createProjectUserDto);
        await this.projectUsersRepository.save(projectUser);

        await this.accessControlService.grantPermission(
            projectUser.user,
            "project",
            projectUser.project.id,
            projectUser.role === "owner"
                ? PermissionLevel.OWNER
                : PermissionLevel.EDITOR
        );

        return projectUser;
    }

    async update(
        id: number,
        updateProjectUserDto: UpdateProjectUserDto
    ): Promise<ProjectUser> {
        const projectUser = await this.findOne(id);
        const previousRole = projectUser.role;

        this.projectUsersRepository.merge(projectUser, updateProjectUserDto);
        const updated = await this.projectUsersRepository.save(projectUser);

        // If role changed, sync access_control: revoke old permissions and grant new level
        if (
            updateProjectUserDto.role &&
            updateProjectUserDto.role !== previousRole
        ) {
            // remove any existing access control entries for this user/project
            await this.accessControlService.revokePermissions(
                projectUser.user,
                "project",
                projectUser.project.id
            );

            const level =
                updated.role === "owner"
                    ? PermissionLevel.OWNER
                    : updated.role === "viewer"
                    ? PermissionLevel.VIEWER
                    : PermissionLevel.EDITOR;

            await this.accessControlService.grantPermission(
                projectUser.user,
                "project",
                projectUser.project.id,
                level
            );
        }

        return updated;
    }

    async remove(id: number): Promise<void> {
        const projectUser = await this.findOne(id);
        await this.projectUsersRepository.remove(projectUser);
    }
}
