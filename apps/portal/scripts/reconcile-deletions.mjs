import {neon} from '@neondatabase/serverless';
import {readFileSync} from 'node:fs';
import process from 'node:process';
import {URL} from 'node:url';
import {log} from 'node:console';
if(!process.env.DATABASE_ADMIN_URL)throw Error('A separate operator DATABASE_ADMIN_URL is required');
const sql=neon(process.env.DATABASE_ADMIN_URL);
const rows=await sql.query(readFileSync(new URL('../queries/reconcile-deletions.sql',import.meta.url),'utf8'));
log({reconciled:Number(rows[0]?.reconciled??0)});
