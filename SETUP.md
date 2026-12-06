# Turning on sync (optional)

RaidLog works without this. Progress then stays in each browser. Follow these steps to sync it across devices.

1. Create a free project at supabase.com.
2. In the project, open **SQL Editor**, paste the contents of `supabase.sql`, and click **Run**.
3. Open **Project Settings, then API**. Copy the **Project URL** and the **anon public** key.
4. Edit `config.json` in this repo and fill in both values:
   `{"supabaseUrl":"https://YOURPROJECT.supabase.co","supabaseKey":"YOUR-ANON-KEY"}`
5. In Supabase, open **Authentication, then URL Configuration**. Set **Site URL** to your site address (https://vassyd.github.io/Tarkov/) and add the same address under **Redirect URLs**.
6. Reload the site, enter your email in the sidebar, and click the link in the email.

The anon key is meant to be public. The rules in `supabase.sql` let each signed-in person read and write only their own row. Never put the **service_role** key in this repo.
