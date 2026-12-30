import {
  type CanActivate,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DevEndpointsGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(): boolean {
    const nodeEnv = this.configService.get<string>('NODE_ENV');
    const allowDevEndpoints =
      this.configService.get<string>('ALLOW_DEV_ENDPOINTS') === 'true';

    if (nodeEnv !== 'development' || !allowDevEndpoints) {
      throw new NotFoundException('Endpoint not found.');
    }

    return true;
  }
}
