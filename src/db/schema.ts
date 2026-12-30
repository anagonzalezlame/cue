import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { EpisodeData } from '../types.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trackedShows = pgTable(
  'tracked_shows',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tvmazeId: integer('tvmaze_id').notNull(),
    name: text('name').notNull(),
    posterUrl: text('poster_url'),
    network: text('network'),
    tvmazeStatus: text('tvmaze_status').notNull(),
    userStatus: text('user_status').notNull(),
    watchedEpisodeIds: jsonb('watched_episode_ids').$type<number[]>().notNull().default([]),
    episodes: jsonb('episodes').$type<EpisodeData[]>().notNull().default([]),
    lastSyncedAt: text('last_synced_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [uniqueIndex('tracked_shows_user_tvmaze_idx').on(table.userId, table.tvmazeId)],
);

export const usersRelations = relations(users, ({ many }) => ({
  trackedShows: many(trackedShows),
}));

export const trackedShowsRelations = relations(trackedShows, ({ one }) => ({
  user: one(users, {
    fields: [trackedShows.userId],
    references: [users.id],
  }),
}));
