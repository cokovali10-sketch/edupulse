import pg from "pg";
const c = new pg.Client({
  connectionString: "postgresql://postgres.jesutftiiixscjnjmuex:LuHStglJ8OKk8Mg5@aws-0-eu-west-1.pooler.supabase.com:6543/postgres",
  ssl: { rejectUnauthorized: false },
});
await c.connect();
const r = await c.query("SELECT NOW() AS now");
console.log("CONNECTED:", r.rows[0]);
await c.end();
