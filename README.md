# Site Kit Cloud PoC

Hackathon proof of concept: sign in with Google and see the Site Kit dashboard of every site where your Google account is connected to Site Kit.

- `assistant-plugin/`: a WordPress plugin each site needs next to Site Kit.
  - It registers the site with the cloud and shares a secret with it. The cloud calls the site back to check the secret before it accepts the site.
  - It accepts requests the cloud signs with that secret. Each request carries the signed-in person's Google email, and the site acts as the user who connected that Google account to Site Kit.
  - Its `sk-cloud/v1/bootstrap` endpoint returns the scripts, styles and inline data that boot the Site Kit dashboard.
- `app/`: a Node server with no dependencies.
  - `/` lists the registered sites that accept the signed-in person.
  - `/sites/<id>` renders a site's dashboard.
  - `/proxy/<id>/...` forwards the dashboard's REST requests to the site, signed for the signed-in person. Google tokens stay on the site.
  - `/mcp` is an MCP server for AI apps, with read-only tools for the Site Kit data of every site: Analytics, Search Console, PageSpeed Insights and AdSense. The cloud is its own OAuth server (`/oauth/...`) and signs people in with Google. See `app/mcp.mjs`.
  - `/connect-ai` shows how to add the MCP server to Gemini, Claude, ChatGPT and other apps.

## Run it locally

1. On each site, install and activate Site Kit and the assistant plugin, then set up Site Kit.
2. Run `DEV_LOGIN=1 node app/server.mjs`. Add `GOOGLE_CLIENT_ID=<client ID>` to sign in with Google as well.
3. On each site, set Settings › General › Site Kit Cloud URL to `http://localhost:4100`. The site registers when you save.
4. Open http://localhost:4100 and sign in.

Only sites that can reach your machine can register with a local server.

To try the MCP server with Claude Code, run `claude mcp add --transport http site-kit-cloud http://localhost:4100/mcp`, then authenticate it from `/mcp` in Claude Code. Restarting the local server without `SESSION_SECRET` set invalidates its tokens.

## Deploy to Cloud Run

1. In a Google Cloud project with billing, create an OAuth client of the Web application type under APIs & Services › Credentials. Add `http://localhost:4100` as an authorized JavaScript origin.
2. Create a Cloud Storage bucket for the site list, and give the Cloud Run service account the Storage Object Admin role on it. Then deploy from the repository root:

   ```bash
   gcloud run deploy sk-cloud --source app --region europe-west1 --allow-unauthenticated --min-instances 1 --max-instances 1 --set-env-vars GOOGLE_CLIENT_ID=<client ID>,SESSION_SECRET=$(openssl rand -hex 32),REGISTRY_FILE=/data/registry.json --execution-environment gen2 --add-volume name=registry,type=cloud-storage,bucket=<bucket> --add-volume-mount volume=registry,mount-path=/data
   ```

3. Optional, for a cleaner URL: add Firebase to the project and release its default Hosting site with a single rewrite of `**` to the `sk-cloud` Cloud Run service. The app is then also at `https://<project ID>.web.app`.
4. Add the public URL to the OAuth client's authorized JavaScript origins.
5. Set `PUBLIC_URL` on the service to the public URL, so OAuth and MCP use it.
6. Set `DEFAULT_CLOUD_URL` in the assistant plugin to the public URL, so sites connect without any setup.
7. Optional: set `DEMO_SITES` to the sites that run the Site Kit Tester with random data, as IDs or hosts separated by semicolons. Each of them then shows its own demo numbers. See `app/demo-data.mjs`.

Run a single instance: the site list is one JSON file on the bucket, and only one writer is safe.
