import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { Roles } from 'src/decorator/roles.decorator';
import { SystemDataService } from './system-data.service';

@Controller('system-data')
@Roles('SUPER_ADMIN', 'ADMIN')
export class SystemDataController {
  constructor(private readonly service: SystemDataService) {}

  @Get('export')
  async export(@Res() res: Response) {
    const payload = await this.service.exportData();
    const fileName = `system-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(JSON.stringify(payload, null, 2));
  }

  @Post('backup')
  async backup() {
    return this.service.backupToFile();
  }

  @Post('import')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  async import(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Bạn chưa chọn file import');
    }

    return this.service.importFromJson(file.buffer.toString('utf-8'));
  }
}
