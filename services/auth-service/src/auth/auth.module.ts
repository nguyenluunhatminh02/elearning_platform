import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { GitHubStrategy } from './strategies/github.strategy';
import { MicrosoftStrategy } from './strategies/microsoft.strategy';
import { PrismaModule } from '../prisma/prisma.module';
import { KafkaModule } from '../kafka/kafka.module';

@Module({
  imports: [
    PrismaModule,
    KafkaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const privateKeyBase64 = configService.get<string>('JWT_PRIVATE_KEY', '');
        const publicKeyBase64 = configService.get<string>('JWT_PUBLIC_KEY', '');
        const privateKey = Buffer.from(privateKeyBase64, 'base64').toString('utf8');
        const publicKey = Buffer.from(publicKeyBase64, 'base64').toString('utf8');

        return {
          privateKey,
          publicKey,
          signOptions: {
            algorithm: 'RS256',
            issuer: configService.get<string>('JWT_ISSUER', 'Elearning-platform'),
            expiresIn: configService.get<string>('JWT_ACCESS_EXPIRY', '15m'),
          },
          verifyOptions: {
            algorithms: ['RS256'],
            issuer: configService.get<string>('JWT_ISSUER', 'Elearning-platform'),
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    GoogleStrategy,
    GitHubStrategy,
    MicrosoftStrategy,
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
