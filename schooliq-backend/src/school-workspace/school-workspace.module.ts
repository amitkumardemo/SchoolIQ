import { Module } from '@nestjs/common';
import { SchoolWorkspaceController } from './school-workspace.controller.js';
import { SchoolWorkspaceService } from './school-workspace.service.js';

@Module({
  controllers: [SchoolWorkspaceController],
  providers: [SchoolWorkspaceService],
})
export class SchoolWorkspaceModule {}
