declare module 'passport-microsoft' {
  import { Strategy as PassportStrategy } from 'passport';
  
  interface MicrosoftStrategyOptions {
    clientID: string;
    clientSecret: string;
    callbackURL: string;
    scope?: string[];
    tenant?: string;
  }
  
  interface MicrosoftProfile {
    id: string;
    displayName: string;
    emails?: Array<{ value: string; type?: string }>;
    photos?: Array<{ value: string }>;
    provider: string;
    _json: any;
  }
  
  type VerifyCallback = (err: any, user?: any, info?: any) => void;
  
  class Strategy extends PassportStrategy {
    constructor(
      options: MicrosoftStrategyOptions,
      verify: (accessToken: string, refreshToken: string, profile: MicrosoftProfile, done: VerifyCallback) => void
    );
  }
  
  export { Strategy, MicrosoftStrategyOptions, MicrosoftProfile };
}
