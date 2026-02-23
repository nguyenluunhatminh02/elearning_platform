import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-microsoft';

@Injectable()
export class MicrosoftStrategy extends PassportStrategy(Strategy, 'microsoft') {
  private readonly logger = new Logger(MicrosoftStrategy.name);

  constructor(private readonly configService: ConfigService) {
    super({
      clientID: configService.get<string>('MS_CLIENT_ID', ''),
      clientSecret: configService.get<string>('MS_CLIENT_SECRET', ''),
      callbackURL: configService.get<string>('MS_CALLBACK_URL', ''),
      scope: ['user.read'],
      tenant: 'common',
      authorizationURL:
        'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      tokenURL:
        'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: (err: any, user: any) => void,
  ): Promise<void> {
    this.logger.debug(`Microsoft OAuth callback for profile: ${profile.id}`);

    const email =
      profile.emails && profile.emails.length > 0
        ? profile.emails[0].value
        : null;

    const user = {
      provider: 'microsoft',
      providerId: profile.id,
      email,
      name: profile.displayName,
      avatar: null,
      accessToken,
    };

    done(null, user);
  }
}
