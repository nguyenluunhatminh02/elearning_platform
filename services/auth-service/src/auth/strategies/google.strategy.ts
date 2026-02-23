import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback, Profile } from 'passport-google-oauth20';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  private readonly logger = new Logger(GoogleStrategy.name);

  constructor(private readonly configService: ConfigService) {
    super({
      clientID: configService.get<string>('GOOGLE_CLIENT_ID', ''),
      clientSecret: configService.get<string>('GOOGLE_CLIENT_SECRET', ''),
      callbackURL: configService.get<string>('GOOGLE_CALLBACK_URL', ''),
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    this.logger.debug(`Google OAuth callback for profile: ${profile.id}`);

    const email =
      profile.emails && profile.emails.length > 0
        ? profile.emails[0].value
        : null;

    const user = {
      provider: 'google',
      providerId: profile.id,
      email,
      name: profile.displayName,
      avatar:
        profile.photos && profile.photos.length > 0
          ? profile.photos[0].value
          : null,
      accessToken,
    };

    done(null, user);
  }
}
