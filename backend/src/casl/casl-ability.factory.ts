import { AbilityBuilder, createMongoAbility, MongoAbility, ExtractSubjectType, InferSubjects } from '@casl/ability';
import { Injectable } from '@nestjs/common';
import { User, Album, Playlist, Track } from '@prisma/client';

export enum Action {
  Manage = 'manage',
  Create = 'create',
  Read = 'read',
  Update = 'update',
  Delete = 'delete',
}

// Define the subjects that CASL can check against
export type Subjects = 'Album' | 'Playlist' | 'Track' | 'User' | 'all';

export type AppAbility = MongoAbility<[Action, Subjects]>;

@Injectable()
export class CaslAbilityFactory {
  createForUser(user: User) {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    if (user.role === 'admin') {
      can(Action.Manage, 'all'); // Admin can do anything
    }

    if (user.role === 'creator') {
        can(Action.Create, 'Album');
        can(Action.Read, 'Album', { creatorId: user.id });
        can(Action.Update, 'Album', { creatorId: user.id });
        can(Action.Delete, 'Album', { creatorId: user.id });
    }

    if (user.role === 'listener' || user.role === 'creator') {
        can(Action.Create, 'Playlist');
        can(Action.Read, 'Playlist', { creatorId: user.id });
        can(Action.Update, 'Playlist', { creatorId: user.id });
        can(Action.Delete, 'Playlist', { creatorId: user.id });
    }

    // Public permissions
    can(Action.Read, 'Album', { status: 'APPROVED' });
    can(Action.Read, 'Track'); // Generally accessible if album is approved (handled by service logic usually, but here for completeness)

    return build({
      // Simple detector that relies on the subject helper from @casl/ability passed in services
      detectSubjectType: (item) => item.constructor as ExtractSubjectType<Subjects>,
    });
  }
}