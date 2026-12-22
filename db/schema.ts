import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const radar=sqliteTable('radar_state',{id:text('id').primaryKey(),value:text('value').notNull(),updated:integer('updated').notNull()})
