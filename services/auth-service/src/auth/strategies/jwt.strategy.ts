import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
  iss?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const publicKeyBase64 = configService.get<string>('JWT_PUBLIC_KEY', '');
    const publicKey = Buffer.from(publicKeyBase64, 'base64').toString('utf8');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: publicKey,
      algorithms: ['RS256'],
      issuer: configService.get<string>('JWT_ISSUER', 'Elearning-platform'),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    const account = await this.prisma.account.findUnique({
      where: { id: payload.sub },
    });

    if (!account) {
      this.logger.warn(`JWT validation failed: account ${payload.sub} not found`);
      throw new UnauthorizedException('Account not found');
    }

    if (!account.isActive) {
      this.logger.warn(`JWT validation failed: account ${payload.sub} is deactivated`);
      throw new UnauthorizedException('Account is deactivated');
    }

    return payload;
  }
}
