import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  Request,
  Delete,
} from '@nestjs/common';
import { RoomService } from './room.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('rooms')
@UseGuards(JwtAuthGuard)
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Post()
  create(@Body() dto: CreateRoomDto) {
    return this.roomService.createRoom(dto);
  }

  @Post(':id/join')
  join(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    return this.roomService.joinRoom(id, req.user.userId, req.user.nickname);
  }

  @Delete(':id/leave')
  leave(@Param('id') id: string, @Request() req: any) {
    return this.roomService.leaveRoom(id, req.user.userId);
  }

  @Get()
  findActive() {
    return this.roomService.findActiveRooms();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.roomService.findById(id);
  }

  @Post('match/random')
  matchRandom(@Request() req: any) {
    return this.roomService.joinRandomMatch(
      req.user.userId,
      req.user.nickname,
    );
  }

  @Post('match/voice')
  matchVoice(@Request() req: any) {
    return this.roomService.joinVoiceMatch(
      req.user.userId,
      req.user.nickname,
    );
  }

  @Delete('match/cancel')
  cancelMatch(@Request() req: any) {
    return this.roomService.cancelRandomMatch(req.user.userId);
  }
}
