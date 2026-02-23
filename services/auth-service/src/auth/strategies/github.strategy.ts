import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  private readonly logger = new Logger(GitHubStrategy.name);

  constructor(private readonly configService: ConfigService) {
    super({
      clientID: configService.get<string>('GITHUB_CLIENT_ID', ''),
      clientSecret: configService.get<string>('GITHUB_CLIENT_SECRET', ''),
      callbackURL: configService.get<string>('GITHUB_CALLBACK_URL', ''),
      scope: ['user:email'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: (err: any, user: any) => void,
  ): Promise<void> {
    this.logger.debug(`GitHub OAuth callback for profile: ${profile.id}`);

    const email =
      profile.emails && profile.emails.length > 0
        ? profile.emails[0].value
        : null;

    const user = {
      provider: 'github',
      providerId: profile.id,
      email,
      name: profile.displayName || profile.username,
      avatar:
        profile.photos && profile.photos.length > 0
          ? profile.photos[0].value
          : null,
      accessToken,
    };

    done(null, user);
  }
}
