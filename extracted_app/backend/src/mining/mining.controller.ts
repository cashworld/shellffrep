

import { Controller, Get, UseGuards } from '@nestjs/common';
import { MiningService } from './mining.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Mining')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('mining')
export class MiningController {
    constructor(private readonly miningService: MiningService) {}

    @Get('stats')
    @UseGuards(RolesGuard)
    @Roles('admin')
    @ApiOperation({ summary: 'Get real-time mining stats' })
    async getStats() {
        return this.miningService.getLiveStats();
    }
}