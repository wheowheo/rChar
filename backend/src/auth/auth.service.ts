import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GuestDto } from './dto/guest.dto';
import { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('이미 등록된 이메일입니다');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        nickname: dto.nickname,
      },
    });

    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      isGuest: false,
    });

    await this.createSession(user.id, user.nickname, false, tokens.accessToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        role: user.role,
      },
      ...tokens,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
    }

    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      isGuest: false,
    });

    await this.createSession(user.id, user.nickname, false, tokens.accessToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        role: user.role,
      },
      ...tokens,
    };
  }

  async guest(dto: GuestDto) {
    const invite = await this.prisma.invite.findUnique({
      where: { code: dto.inviteCode },
    });

    if (!invite) {
      throw new BadRequestException('유효하지 않은 초대 코드입니다');
    }

    if (invite.expiresAt < new Date()) {
      throw new BadRequestException('만료된 초대 코드입니다');
    }

    if (invite.usedAt) {
      throw new BadRequestException('이미 사용된 초대 코드입니다');
    }

    const guestId = uuidv4();

    const tokens = await this.generateTokens({
      sub: guestId,
      nickname: dto.nickname,
      role: 'USER',
      isGuest: true,
    });

    await this.createSession(null, dto.nickname, true, tokens.accessToken);

    await this.prisma.invite.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    });

    return {
      user: {
        id: guestId,
        nickname: dto.nickname,
        isGuest: true,
      },
      ...tokens,
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const storedToken = await this.redis.get(`refresh:${payload.sub}`);

      if (storedToken !== refreshToken) {
        throw new UnauthorizedException('유효하지 않은 리프레시 토큰입니다');
      }

      const tokens = await this.generateTokens({
        sub: payload.sub,
        email: payload.email,
        nickname: payload.nickname,
        role: payload.role,
        isGuest: payload.isGuest,
      });

      return tokens;
    } catch {
      throw new UnauthorizedException('유효하지 않은 리프레시 토큰입니다');
    }
  }

  async logout(userId: string) {
    await this.redis.del(`refresh:${userId}`);
  }

  private async generateTokens(payload: JwtPayload) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: '1h',
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      }),
    ]);

    await this.redis.set(`refresh:${payload.sub}`, refreshToken, 'EX', 7 * 24 * 60 * 60);

    return { accessToken, refreshToken };
  }

  private async createSession(
    userId: string | null,
    nickname: string,
    isGuest: boolean,
    token: string,
  ) {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + (isGuest ? 1 : 24));

    await this.prisma.session.create({
      data: {
        userId,
        nickname,
        isGuest,
        token,
        expiresAt,
      },
    });
  }
}
